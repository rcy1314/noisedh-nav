import { randomUUID } from 'node:crypto';
import { mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../../../../', import.meta.url));
const assignment = 'window.__NDH_BILIBILI_FAVORITES__ = ';
const bvidPattern = /^BV[0-9A-Za-z]{10}$/;

function readMediaId(config) {
    let inBilibiliSection = false;
    for (const line of config.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (trimmed.startsWith('[')) {
            inBilibiliSection = /^\[\s*params\.bilibili\s*\]\s*(?:#.*)?$/.test(trimmed);
        } else if (inBilibiliSection && /^mediaId\s*=/.test(trimmed)) {
            const match = trimmed.match(/^mediaId\s*=\s*(?:"([1-9]\d*)"|'([1-9]\d*)'|([1-9]\d*))\s*(?:#.*)?$/);
            if (match) return match[1] || match[2] || match[3];
            throw new Error('Invalid [params.bilibili].mediaId in config.toml');
        }
    }
    throw new Error('Missing [params.bilibili].mediaId in config.toml');
}

function extractBvids(payload) {
    if (!payload || payload.code !== 0 || !Array.isArray(payload.data)) {
        throw new Error(`Invalid Bilibili response (code: ${payload?.code ?? 'missing'})`);
    }
    const bvids = new Set();
    for (const item of payload.data) {
        if (!item || typeof item !== 'object' || !Number.isInteger(item.type)) {
            throw new Error('Invalid Bilibili resource entry');
        }
        if (item.type !== 2) continue;
        const bvid = item.bvid || item.bv_id;
        if (typeof bvid !== 'string' || !bvidPattern.test(bvid)) {
            throw new Error('Invalid Bilibili video ID');
        }
        bvids.add(bvid);
    }
    if (!bvids.size) throw new Error('Bilibili response contains no valid videos');
    return [...bvids];
}

async function requestFavorites(mediaId, fetchImpl, timeoutMs) {
    const controller = new AbortController();
    let timer;
    const timeout = new Promise((resolve, reject) => {
        timer = setTimeout(() => {
            const error = new Error(`Bilibili request timed out after ${timeoutMs}ms`);
            reject(error);
            controller.abort(error);
        }, timeoutMs);
    });
    try {
        return await Promise.race([
            timeout,
            (async () => {
                const response = await fetchImpl(`https://api.bilibili.com/x/v3/fav/resource/ids?media_id=${encodeURIComponent(mediaId)}`, {
                    signal: controller.signal,
                    headers: {
                        Accept: 'application/json',
                        Referer: 'https://www.bilibili.com/',
                        'User-Agent': 'Mozilla/5.0'
                    }
                });
                if (!response.ok) throw new Error(`Bilibili HTTP ${response.status}`);
                return await response.json();
            })()
        ]);
    } finally {
        clearTimeout(timer);
    }
}

async function readExistingSnapshot(snapshotPath, mediaId) {
    try {
        const source = (await readFile(snapshotPath, 'utf8')).trim();
        if (!source.startsWith(assignment) || !source.endsWith(';')) return null;
        const snapshot = JSON.parse(source.slice(assignment.length, -1));
        if (snapshot.mediaId !== mediaId || !Array.isArray(snapshot.bvids) || !snapshot.bvids.length) return null;
        if (!snapshot.bvids.every(bvid => typeof bvid === 'string' && bvidPattern.test(bvid))) return null;
        if (new Set(snapshot.bvids).size !== snapshot.bvids.length) return null;
        if (typeof snapshot.updatedAt !== 'string' || new Date(snapshot.updatedAt).toISOString() !== snapshot.updatedAt) return null;
        return snapshot;
    } catch {
        return null;
    }
}

async function writeSnapshot(snapshotPath, snapshot) {
    await mkdir(path.dirname(snapshotPath), { recursive: true });
    const temporaryPath = `${snapshotPath}.${randomUUID()}.tmp`;
    try {
        await writeFile(temporaryPath, `${assignment}${JSON.stringify(snapshot, null, 2)};\n`, { flag: 'wx' });
        await rename(temporaryPath, snapshotPath);
    } finally {
        await rm(temporaryPath, { force: true });
    }
}

export async function updateBilibiliFavorites({
    configPath = path.join(projectRoot, 'config.toml'),
    snapshotPath = path.join(projectRoot, 'themes/noisedh-nav/static/assets/data/bilibili-favorites.js'),
    fetchImpl = globalThis.fetch,
    timeoutMs = 15000,
    logger = console
} = {}) {
    const mediaId = readMediaId(await readFile(configPath, 'utf8'));
    try {
        const bvids = extractBvids(await requestFavorites(mediaId, fetchImpl, timeoutMs));
        const snapshot = { mediaId, updatedAt: new Date().toISOString(), bvids };
        await writeSnapshot(snapshotPath, snapshot);
        logger.log(`Updated Bilibili snapshot: ${bvids.length} videos for mediaId=${mediaId}`);
        return { updated: true, snapshot };
    } catch (error) {
        const snapshot = await readExistingSnapshot(snapshotPath, mediaId);
        if (!snapshot) throw error;
        logger.warn(`Bilibili snapshot refresh failed: ${error.message}; retaining ${snapshot.bvids.length} videos for mediaId=${mediaId} from ${snapshot.updatedAt}`);
        return { updated: false, snapshot };
    }
}

const invokedPath = process.argv[1] && await realpath(process.argv[1]).catch(() => null);
if (invokedPath === fileURLToPath(import.meta.url)) {
    updateBilibiliFavorites().catch(error => {
        console.error(`Bilibili snapshot update failed: ${error.message}`);
        process.exitCode = 1;
    });
}
