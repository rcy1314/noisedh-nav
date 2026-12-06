'use strict';

const express = require('express');
const axios = require('axios');

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 256;
const MAX_IN_FLIGHT = 16;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const BVID_PATTERN = /^BV[0-9A-Za-z]{10}$/;
const MEDIA_ID_PATTERN = /^[1-9][0-9]{0,19}$/;

function validId(value, pattern) {
    return typeof value === 'string' && value === value.trim() && pattern.test(value);
}

function validFavorites(data) {
    return Array.isArray(data) && data.every(function (item) {
        return item && Number.isInteger(item.type) && (item.type !== 2 ||
            validId(item.bvid, BVID_PATTERN) || validId(item.bv_id, BVID_PATTERN));
    });
}

function createBilibiliRouter(options) {
    const opts = options && typeof options === 'object' ? options : {};
    const request = opts.request || axios.get.bind(axios);
    const now = opts.now || Date.now;
    const cache = new Map();
    const inFlight = new Map();
    const router = express.Router();

    function register(route, parameter, pattern, upstreamPath, validateData) {
        router.get(route, async function (req, res) {
            res.set('Cache-Control', 'no-store');
            const value = req.query[parameter];
            if (Object.keys(req.query).length !== 1 || !validId(value, pattern)) {
                return res.status(400).json({ error: 'invalid_' + parameter });
            }

            const key = route + ':' + value;
            const cached = cache.get(key);
            if (cached) {
                cache.delete(key);
                if (cached.expiresAt > now()) {
                    cache.set(key, cached);
                    return res.json(cached.payload);
                }
            }

            let pending = inFlight.get(key);
            if (!pending) {
                if (inFlight.size >= MAX_IN_FLIGHT) {
                    res.set('Retry-After', '1');
                    return res.status(503).json({ error: 'bilibili_upstream_busy' });
                }

                pending = Promise.resolve().then(async function () {
                    const response = await request('https://api.bilibili.com' + upstreamPath, {
                        params: { [parameter]: value },
                        timeout: REQUEST_TIMEOUT_MS,
                        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
                        maxRedirects: 0,
                        maxContentLength: MAX_RESPONSE_BYTES,
                        responseType: 'json',
                        headers: {
                            Accept: 'application/json',
                            'User-Agent': 'Mozilla/5.0',
                            Referer: 'https://www.bilibili.com/'
                        }
                    });
                    const payload = response && response.data;
                    if (!response || response.status !== 200 || !payload || payload.code !== 0 || !validateData(payload.data)) {
                        throw new Error('Invalid Bilibili upstream response');
                    }

                    const timestamp = now();
                    cache.forEach(function (entry, entryKey) {
                        if (entry.expiresAt <= timestamp) cache.delete(entryKey);
                    });
                    while (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
                    cache.set(key, { expiresAt: timestamp + CACHE_TTL_MS, payload });
                    return payload;
                }).finally(function () {
                    inFlight.delete(key);
                });
                inFlight.set(key, pending);
            }

            try {
                res.json(await pending);
            } catch (error) {
                res.status(502).json({
                    error: 'bilibili_upstream_error',
                    message: 'Bilibili API request failed or returned invalid data'
                });
            }
        });
    }

    register('/fav', 'media_id', MEDIA_ID_PATTERN, '/x/v3/fav/resource/ids', validFavorites);
    register('/view', 'bvid', BVID_PATTERN, '/x/web-interface/view', function (data) {
        return data && Number.isFinite(data.duration) && data.duration > 0;
    });

    return router;
}

const router = createBilibiliRouter();
router.createBilibiliRouter = createBilibiliRouter;

module.exports = router;
