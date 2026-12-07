// 网站问候与统计
document.addEventListener("DOMContentLoaded", function () {
    initializeRandomBrowse();
    // 网站问候
    const weekday = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    const today = new Date();
    const hrs = today.getHours();
    const date = `${today.getFullYear()}年${(today.getMonth() + 1).toString().padStart(2, '0')}月${today.getDate().toString().padStart(2, '0')}日`;
    const siteName = window.CONFIG && window.CONFIG.siteName ? window.CONFIG.siteName : "NOISE导航";
    const greet = hrs < 5 ? `凌晨好,欢迎访问 ${siteName}` :
        hrs < 9 ? `早上好,欢迎访问 ${siteName}` :
            hrs < 11 ? `上午好,欢迎访问 ${siteName}` :
                hrs < 13 ? `中午好,欢迎访问 ${siteName}` :
                    hrs < 17 ? `下午好,欢迎访问 ${siteName}` :
                        hrs < 19 ? `傍晚好,欢迎访问 ${siteName}` :
                            hrs < 22 ? `晚上好,欢迎访问 ${siteName}` : `${siteName}提醒您，夜深了，早点休息哦😯`;
    const lbl = document.getElementById('lbl');
    if (lbl) {
        lbl.textContent = '';
        lbl.appendChild(document.createTextNode(greet));
        const dateDiv = document.createElement('div');
        dateDiv.id = 'date';
        dateDiv.textContent = '今天是:' + date;
        lbl.appendChild(dateDiv);
        lbl.setAttribute('aria-busy', 'false');
    }

    const orbit = document.querySelector('.hero-cover-orbit-text');
    if (orbit) {
        let inView = true;
        const updateOrbit = () => orbit.classList.toggle('is-orbit-visible', inView && !document.hidden);
        if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver(entries => {
                inView = entries[0].isIntersecting;
                updateOrbit();
            });
            observer.observe(orbit);
        }
        document.addEventListener('visibilitychange', updateOrbit);
        updateOrbit();
    }

    // 网站统计API软编码
    const statisticsApi = window.CONFIG && window.CONFIG.statisticsApi ? window.CONFIG.statisticsApi : "";
    const statisticsMode = window.CONFIG && window.CONFIG.statisticsMode ? window.CONFIG.statisticsMode : "";
    const localCountRaw = window.CONFIG && window.CONFIG.statisticsLocalUrlCount !== undefined ? window.CONFIG.statisticsLocalUrlCount : null;
    const localCount = typeof localCountRaw === 'number' ? localCountRaw : Number(localCountRaw);
    if (statisticsMode === 'local') {
        const dateDiv = document.getElementById('date');
        if (Number.isFinite(localCount) && localCount > 0) {
            if (dateDiv && !dateDiv.innerHTML.includes('本站已收录')) {
                dateDiv.innerHTML += ` 本站已收录:${localCount}个网站`;
            }
        } else {
            resolveLocalStatisticsCount()
                .then(function (count) {
                    if (dateDiv && Number.isFinite(count) && count > 0 && !dateDiv.innerHTML.includes('本站已收录')) {
                        dateDiv.innerHTML += ` 本站已收录:${count}个网站`;
                    }
                })
                .catch(function () {
                    // Ignore local count fetch errors and keep header usable.
                });
        }
    } else if (statisticsApi) {
        fetch(statisticsApi)
            .then(response => response.json())
            .then(data => {
                const urlCount = data.urlCount;
                const dateDiv = document.getElementById('date');
                if (dateDiv) {
                    if (!dateDiv.innerHTML.includes('本站已收录')) {
                        dateDiv.innerHTML += ` 本站已收录:${urlCount}个网站`;
                    }
                }
            })
            .catch(error => {
                const dateDiv = document.getElementById('date');
                if (dateDiv) dateDiv.innerHTML += ` 无法获取网站数量`;
            });
    }

    // 最近收录网站功能
    fetchRecentSites();

    // 搜索模块事件绑定
    const searchInput = document.getElementById('ndh-header-search-input');
    const searchButton = document.getElementById('ndh-header-search-button');
    const searchResults = document.getElementById('ndh-header-search-results');
    const overlay = document.getElementById('ndh-header-search-overlay');
    let resultsHeader = null;
    if (searchResults) {
        resultsHeader = searchResults.querySelector('.results-header');
    }

    if (searchButton && searchInput) {
        searchButton.addEventListener('click', function (event) {
            event.preventDefault();
            window.ndhHeaderSearch();
        });
        searchInput.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                window.ndhHeaderSearch();
            }
        });
    }
    if (overlay && searchResults) {
        overlay.addEventListener('click', function () {
            searchResults.style.display = 'none';
            overlay.style.display = 'none';
        });
    }

    // 近期收录弹窗
    fetchAndShowLatestNotification();
    setInterval(function () {
        if (document.visibilityState === 'visible') {
            fetchAndShowLatestNotification();
        }
    }, 60000);
});

function initializeRandomBrowse() {
    const button = document.querySelector('[data-random-site]');
    if (!button) return;

    let candidates = null;
    let previousIndex = -1;
    button.disabled = false;
    button.addEventListener('click', function () {
        if (!candidates) {
            const unique = new Map();
            document.querySelectorAll('.category-block .url-card a.togo').forEach(function (link) {
                try {
                    const url = new URL(link.getAttribute('href'));
                    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return;
                    const card = link.closest('.url-card');
                    const redirectLink = card && card.querySelector('a.card[href*="redirect.html?url="]');
                    if (redirectLink) unique.set(url.href, redirectLink);
                } catch (error) {}
            });
            candidates = Array.from(unique.values());
        }

        if (!candidates.length) {
            button.disabled = true;
            button.title = '暂无可浏览的网站';
            return;
        }

        const skipPrevious = candidates.length > 1 && previousIndex >= 0;
        let index = Math.floor(Math.random() * (candidates.length - (skipPrevious ? 1 : 0)));
        if (skipPrevious && index >= previousIndex) index += 1;
        previousIndex = index;
        const link = candidates[index];
        link.relList.add('noopener');
        link.relList.add('noreferrer');
        link.click();
    });
}

// --- 最近收录网站相关 ---
function buildNoCacheUrl(rawUrl) {
    try {
        var url = new URL(rawUrl, window.location.href);
        url.searchParams.set('_t', Date.now().toString());
        return url.toString();
    } catch (e) {
        var sep = rawUrl.indexOf('?') >= 0 ? '&' : '?';
        return rawUrl + sep + '_t=' + Date.now();
    }
}

function escapeHtml(value) {
    const div = document.createElement('div');
    div.textContent = value == null ? '' : String(value);
    return div.innerHTML;
}

function safeExternalHref(rawUrl) {
    const value = String(rawUrl == null ? '' : rawUrl).trim();
    if (!value) return '#';
    if (value.startsWith('#')) return value;
    try {
        const u = new URL(value, window.location.href);
        const protocol = (u.protocol || '').toLowerCase();
        if (protocol === 'http:' || protocol === 'https:') return u.toString();
        return '#';
    } catch (e) {
        if (value.startsWith('/')) return value;
        return '#';
    }
}

async function fetchJsonWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const ms = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 1500;
    let timer;
    const deadline = new Promise((resolve, reject) => {
        timer = setTimeout(function () {
            reject(new Error('请求超时'));
            controller.abort();
        }, ms);
    });
    try {
        const opts = Object.assign({}, options || {}, { signal: controller.signal });
        const request = fetch(url, opts).then(response => {
            if (!response.ok) throw new Error('网络响应不正常: ' + response.status);
            return response.json();
        });
        return await Promise.race([request, deadline]);
    } finally {
        clearTimeout(timer);
    }
}

function normalizeSiteUrl(url) {
    return String(url == null ? '' : url)
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/+$/, '');
}

async function resolveLocalStatisticsCount() {
    const items = await ensureLocalSearchIndex();
    if (!Array.isArray(items) || !items.length) {
        return null;
    }

    const uniqueUrls = new Set();
    for (let j = 0; j < items.length; j++) {
        const item = items[j] || {};
        if (String(item.taxonomy || '') === '友情链接') continue;
        const normalizedUrl = normalizeSiteUrl(item.url);
        if (normalizedUrl) uniqueUrls.add(normalizedUrl);
    }

    return uniqueUrls.size || null;
}

async function fetchRecentSites() {
    const siteListElement = document.getElementById('site-list');
    const titleElement = document.getElementById('recent-sites-title');
    const recentSitesElement = document.getElementById('recent-sites');
    if (!siteListElement || !titleElement || !recentSitesElement) return;

    let cachedData = null;
    let hasRenderedCache = false;
    try {
        cachedData = localStorage.getItem('recentSites');
        const cachedTime = localStorage.getItem('recentSitesTimestamp');
        if (cachedData && cachedTime) {
            displaySites(JSON.parse(cachedData));
            hasRenderedCache = true;
        }
    } catch (e) {
        hasRenderedCache = false;
    }

    try {
        const recentSitesApi = window.CONFIG && window.CONFIG.recentSitesApi ? window.CONFIG.recentSitesApi : 'https://extension.noisework.cn/api/notifications';
        const data = await fetchJsonWithTimeout(buildNoCacheUrl(recentSitesApi), { cache: 'no-store' }, 5000);
        const nextCache = JSON.stringify(data);
        if (!hasRenderedCache || cachedData !== nextCache) {
            displaySites(data);
        }
        try {
            localStorage.setItem('recentSites', nextCache);
            localStorage.setItem('recentSitesTimestamp', Date.now());
        } catch (e) {}
    } catch (error) {
        if (!hasRenderedCache) {
            displaySites({ message: '最近收录加载失败，请稍后刷新重试' });
        }
    }
}

function displaySites(data) {
    const siteListElement = document.getElementById('site-list');
    const titleElement = document.getElementById('recent-sites-title');
    const recentSitesElement = document.getElementById('recent-sites');
    if (!siteListElement || !titleElement || !recentSitesElement) return;
    if (!Array.isArray(data) && !(data && typeof data.message === 'string' && data.message)) {
        throw new TypeError('Invalid recent sites response');
    }
    stopScrolling(siteListElement);
    siteListElement.innerHTML = '';
    siteListElement.scrollTop = 0;
    recentSitesElement.setAttribute('aria-busy', 'false');

    if (data.message || !data.length) {
        const messageItem = document.createElement('li');
        messageItem.setAttribute('role', 'status');
        messageItem.textContent = data.message || '暂无最近收录的站点';
        siteListElement.appendChild(messageItem);
        titleElement.style.display = '';
        recentSitesElement.style.display = '';
        return;
    }

    data.forEach(site => {
        const listItem = document.createElement('li');
        const title = document.createElement('strong');
        title.className = 'title';
        title.textContent = String((site && site.title) ? site.title : '') + '：';

        const link = document.createElement('a');
        link.className = 'url';
        link.href = safeExternalHref(site && site.url);
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = String((site && site.url) ? site.url : '');

        const sep = document.createElement('span');
        sep.className = 'recent-site-separator';
        sep.textContent = '：';

        const desc = document.createElement('span');
        desc.className = 'description';
        desc.textContent = String((site && site.description) ? site.description : '无描述');

        listItem.appendChild(title);
        listItem.appendChild(link);
        listItem.appendChild(sep);
        listItem.appendChild(desc);
        siteListElement.appendChild(listItem);
    });

    titleElement.style.display = '';
    recentSitesElement.style.display = '';
    startScrolling(siteListElement);
}

const recentSiteScrollers = new WeakMap();

function stopScrolling(element) {
    const stop = recentSiteScrollers.get(element);
    if (stop) stop();
}

function startScrolling(element) {
    if (!element) return;
    stopScrolling(element);
    const motion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion && motion.matches) return;
    const originals = Array.from(element.children);
    if (!originals.length) return;

    let copies = [];
    let loopHeight = 0;
    let frameId = 0;
    let lastTime = null;
    let position = element.scrollTop;
    let writtenTop = position;
    let pauseUntil = 0;
    let hovered = false;
    let pressed = false;
    let touching = false;
    let focused = false;
    let stopped = false;
    let observer = null;
    const removers = [];

    function listen(target, type, listener) {
        target.addEventListener(type, listener, { passive: true });
        removers.push(() => target.removeEventListener(type, listener));
    }

    function pause() {
        pauseUntil = performance.now() + 3000;
        position = element.scrollTop;
        writtenTop = position;
    }

    function removeCopies() {
        copies.forEach(copy => copy.remove());
        copies = [];
        loopHeight = 0;
    }

    function refresh() {
        if (stopped) return;
        const height = element.clientHeight;
        if (!height) return;
        if (copies.length) {
            loopHeight = copies[0].offsetTop - originals[0].offsetTop;
            if (loopHeight <= height + 4) {
                cancelAnimationFrame(frameId);
                frameId = 0;
                removeCopies();
                element.dataset.scrolling = '';
                return;
            }
        } else {
            if (element.scrollHeight <= height + 4) return;
            copies = originals.map(original => {
                const copy = original.cloneNode(true);
                copy.setAttribute('aria-hidden', 'true');
                copy.setAttribute('data-recent-copy', 'true');
                copy.querySelectorAll('a, button, input, [tabindex]').forEach(node => node.setAttribute('tabindex', '-1'));
                element.appendChild(copy);
                return copy;
            });
            loopHeight = copies[0].offsetTop - originals[0].offsetTop;
        }
        copies.forEach((copy, index) => {
            copy.style.transform = window.getComputedStyle(originals[index]).transform;
        });
        if (loopHeight > 0 && !frameId) {
            element.dataset.scrolling = 'true';
            lastTime = null;
            frameId = requestAnimationFrame(scroll);
        }
    }

    function scroll(now) {
        frameId = 0;
        if (stopped) return;
        if (!element.isConnected) {
            stopScrolling(element);
            return;
        }
        const elapsed = lastTime === null ? 0 : Math.min(100, now - lastTime);
        lastTime = now;
        if (Math.abs(element.scrollTop - writtenTop) > 1) pause();
        if (document.visibilityState === 'visible' && element.clientHeight > 0 &&
            !hovered && !pressed && !touching && !focused && now >= pauseUntil) {
            position = (position + elapsed * 0.018) % loopHeight;
            element.scrollTop = position;
            writtenTop = element.scrollTop;
        } else {
            position = element.scrollTop;
            writtenTop = position;
        }
        frameId = requestAnimationFrame(scroll);
    }

    listen(element, 'wheel', pause);
    listen(element, 'keydown', () => { focused = true; pause(); });
    listen(element, 'scroll', () => {
        if (Math.abs(element.scrollTop - writtenTop) > 1) pause();
    });
    listen(element, 'pointerenter', event => { if (event.pointerType !== 'touch') hovered = true; });
    listen(element, 'pointerleave', () => { hovered = false; pause(); });
    listen(element, 'pointerdown', () => { pressed = true; focused = false; pause(); });
    listen(window, 'pointerup', () => { if (pressed) { pressed = false; pause(); } });
    listen(window, 'pointercancel', () => { pressed = false; pause(); });
    listen(element, 'touchstart', () => { touching = true; pause(); });
    listen(element, 'touchend', () => { touching = false; pause(); });
    listen(element, 'touchcancel', () => { touching = false; pressed = false; pause(); });
    listen(element, 'focusin', event => {
        focused = !event.target || !event.target.matches || event.target.matches(':focus-visible');
        pause();
    });
    listen(element, 'focusout', event => { focused = focused && element.contains(event.relatedTarget); pause(); });
    listen(window, 'resize', refresh);

    recentSiteScrollers.set(element, () => {
        stopped = true;
        cancelAnimationFrame(frameId);
        if (observer) observer.disconnect();
        removers.forEach(remove => remove());
        removeCopies();
        element.dataset.scrolling = '';
        recentSiteScrollers.delete(element);
    });
    if (typeof ResizeObserver === 'function') {
        observer = new ResizeObserver(refresh);
        observer.observe(element);
        originals.forEach(original => observer.observe(original));
    }
    refresh();
}

// --- 本地搜索相关 ---
let _localSearchIndex = null;
let _localSearchIndexLoaded = false;
let _localSearchIndexLoadPromise = null;
let _localSearchIndexScriptPromise = null;

function coerceSearchIndexPayload(payload) {
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload.results)) return payload.results;
    if (payload && Array.isArray(payload.data)) return payload.data;
    if (typeof payload === 'string') {
        try {
            return coerceSearchIndexPayload(JSON.parse(payload));
        } catch (e) {
            return null;
        }
    }
    return null;
}

function readLocalSearchIndexFromDom() {
    if (typeof window !== 'undefined' && window.__HEADER_SEARCH_INDEX__) {
        const fromWindow = coerceSearchIndexPayload(window.__HEADER_SEARCH_INDEX__);
        if (Array.isArray(fromWindow)) return fromWindow;
    }
    try {
        var el = document.getElementById('header-search-index');
        var raw = el ? (el.textContent || el.innerText || '') : '';
        return coerceSearchIndexPayload(raw ? JSON.parse(raw) : []);
    } catch (e) {
        return null;
    }
}

async function fetchLocalSearchIndexFromFiles() {
    if (window.location.protocol === 'file:') {
        return [];
    }
    const configSearchIndexUrl = window.CONFIG && window.CONFIG.searchIndexUrl ? String(window.CONFIG.searchIndexUrl) : '';
    const origin = window.location.origin || '';
    const pathname = window.location.pathname || '/';
    const baseDir = pathname.replace(/\/[^/]*$/, '/') || '/';
    const candidates = [
        configSearchIndexUrl,
        origin + '/search-index.json',
        origin + '/index.searchindex.json',
        '/search-index.json',
        '/index.searchindex.json',
        'search-index.json',
        '../search-index.json',
        '../../search-index.json',
        baseDir + 'search-index.json',
        baseDir + 'index.searchindex.json'
    ];
    const seen = new Set();

    for (let i = 0; i < candidates.length; i++) {
        const url = candidates[i];
        if (!url || seen.has(url)) continue;
        seen.add(url);
        try {
            const parsed = coerceSearchIndexPayload(await fetchJsonWithTimeout(url, { cache: 'no-store' }, 5000));
            if (Array.isArray(parsed) && parsed.length) {
                return parsed;
            }
        } catch (e) {
            // Try the next generated Hugo index path.
        }
    }

    return [];
}

function ensureLocalSearchIndexScript() {
    const existingIndex = readLocalSearchIndexFromDom();
    if (Array.isArray(existingIndex) && existingIndex.length) {
        return Promise.resolve(existingIndex);
    }

    if (_localSearchIndexScriptPromise) {
        return _localSearchIndexScriptPromise;
    }

    _localSearchIndexScriptPromise = new Promise(function (resolve) {
        const scriptUrl = window.CONFIG && window.CONFIG.searchIndexScriptUrl ? String(window.CONFIG.searchIndexScriptUrl) : 'search-index.js';
        const existingScript = document.getElementById('header-search-index-js');
        if (existingScript) existingScript.remove();

        const script = document.createElement('script');
        let settled = false;
        const timeout = setTimeout(finish, 5000);

        function finish() {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            script.onload = null;
            script.onerror = null;
            const loadedIndex = readLocalSearchIndexFromDom();
            if (!Array.isArray(loadedIndex) || !loadedIndex.length) {
                script.remove();
            }
            resolve(Array.isArray(loadedIndex) ? loadedIndex : []);
        }

        script.id = 'header-search-index-js';
        script.src = scriptUrl;
        script.async = false;
        script.onload = finish;
        script.onerror = finish;
        document.head.appendChild(script);
    }).finally(function () {
        _localSearchIndexScriptPromise = null;
    });

    return _localSearchIndexScriptPromise;
}

async function ensureLocalSearchIndex() {
    if (_localSearchIndexLoaded) return _localSearchIndex || [];
    if (_localSearchIndexLoadPromise) return _localSearchIndexLoadPromise;
    _localSearchIndexLoadPromise = (async function () {
        var index = readLocalSearchIndexFromDom();
        if (!Array.isArray(index) || !index.length) {
            index = await ensureLocalSearchIndexScript();
        }
        if (!Array.isArray(index) || !index.length) {
            index = await fetchLocalSearchIndexFromFiles();
        }

        _localSearchIndex = Array.isArray(index) ? index : [];
        // 空索引可能只是一次网络/脚本加载失败，不要把失败结果缓存成“已加载”，
        // 否则后续输入任何关键词都会直接返回空结果且永远不再重试。
        _localSearchIndexLoaded = _localSearchIndex.length > 0;
        return _localSearchIndex;
    })().finally(function () {
        _localSearchIndexLoadPromise = null;
    });
    return _localSearchIndexLoadPromise;
}

function escapeHeaderHtml(value) {
    const div = document.createElement('div');
    div.textContent = value == null ? '' : String(value);
    return div.innerHTML;
}

function normalizeSearchField(value) {
    return value == null ? '' : String(value);
}

function compactSearchText(value) {
    return normalizeSearchField(value)
        .toLowerCase()
        .replace(/[\s\-_./\\,，。！？!？:：;；、/|()[\]{}<>《》“”‘’]+/g, '');
}

function normalizeSearchQuery(keyword) {
    let query = normalizeSearchField(keyword)
        .toLowerCase()
        .replace(/[，,。；、/|]+/g, ' ')
        .replace(/[.!?！？，,;；:：]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    if (!query) return '';
    query = query
        .replace(/^(有没有|有什么|有哪些|请|帮我|推荐|搜索|搜一下|找一下|找找|我想|请问|能不能|可以|怎么样|如何|怎么)\s*/g, '')
        .replace(/\s*(呢|吗|吧|啊|呀|嘛|么)$/g, '')
        .trim();
    return query;
}

function extractSearchTerms(keyword) {
    const normalized = normalizeSearchQuery(keyword);
    if (!normalized) return [];

    const terms = new Set();
    normalized.split(/\s+/).filter(Boolean).forEach(function (part) {
        terms.add(part);

        const cjkSegments = part.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]+/g) || [];
        cjkSegments.forEach(function (seg) {
            if (seg.length === 1) {
                terms.add(seg);
                return;
            }
            if (seg.length <= 4) terms.add(seg);
            for (let i = 0; i < seg.length - 1; i++) {
                terms.add(seg.slice(i, i + 2));
            }
        });

        const latinWords = part.match(/[a-z0-9]+/g) || [];
        latinWords.forEach(function (word) {
            if (word) terms.add(word);
        });
    });

    return Array.from(terms).filter(Boolean);
}

function doLocalSearch(keyword) {
    if (!_localSearchIndex || !_localSearchIndex.length) return [];

    var normalized = normalizeSearchQuery(keyword);
    var queryParts = normalized.split(/\s+/).filter(Boolean);
    if (!queryParts.length) return [];

    var allMatches = [];
    var anyMatches = [];

    for (var i = 0; i < _localSearchIndex.length; i++) {
        var item = _localSearchIndex[i] || {};
        var titleValue = normalizeSearchField(item.title);
        var descValue = normalizeSearchField(item.description);
        var taxonomyValue = normalizeSearchField(item.taxonomy);
        var termValue = normalizeSearchField(item.term);
        var urlValue = normalizeSearchField(item.url);
        var fields = [titleValue, taxonomyValue, termValue, descValue, urlValue];
        var lowerFields = fields.map(function (value) { return value.toLowerCase(); });
        var compactFields = fields.map(compactSearchText);
        var score = 0;
        var matchedCount = 0;

        queryParts.forEach(function (part) {
            var q = part.toLowerCase();
            var compactQ = compactSearchText(part);
            if (!compactQ) return;

            var matched = false;
            if (lowerFields[0].includes(q)) {
                score += lowerFields[0] === q ? 40 : 24;
                matched = true;
            }
            if (lowerFields[1].includes(q)) {
                score += 16;
                matched = true;
            }
            if (lowerFields[2].includes(q)) {
                score += 18;
                matched = true;
            }
            if (lowerFields[3].includes(q)) {
                score += 8;
                matched = true;
            }
            if (lowerFields[4].includes(q)) {
                score += 5;
                matched = true;
            }

            // 对 URL、中文标点、带空格的中英文混排再做一次紧凑字段匹配。
            if (!matched && compactQ.length > 0) {
                for (var f = 0; f < compactFields.length; f++) {
                    if (compactFields[f].includes(compactQ)) {
                        score += f === 0 ? 20 : f === 4 ? 5 : 8;
                        matched = true;
                        break;
                    }
                }
            }
            if (matched) matchedCount += 1;
        });

        if (!matchedCount) continue;
        var result = {
            _score: score + (matchedCount === queryParts.length ? 20 : 0),
            _matchedCount: matchedCount,
            title: titleValue,
            url: urlValue,
            description: descValue,
            taxonomy: taxonomyValue,
            term: termValue
        };
        anyMatches.push(result);
        if (matchedCount === queryParts.length) allMatches.push(result);
    }

    var results = allMatches.length ? allMatches : anyMatches;
    results.sort(function (a, b) {
        return b._matchedCount - a._matchedCount || b._score - a._score;
    });
    return results;
}

// --- 顶部搜索相关 ---
async function performSearch() {
    const searchInput = document.getElementById('ndh-header-search-input');
    const searchResults = document.getElementById('ndh-header-search-results');
    const overlay = document.getElementById('ndh-header-search-overlay');
    const resultsHeader = searchResults ? searchResults.querySelector('.results-header') : null;
    if (!searchInput || !searchResults) return;
    
    await ensureLocalSearchIndex();
    
    const keyword = searchInput.value.trim();
    if (keyword) {
        // 使用本地搜索
        const results = doLocalSearch(keyword);
        displaySearchResults(results, searchResults, overlay, resultsHeader);
    } else {
        displaySearchResults([], searchResults, overlay, resultsHeader);
    }
}

if (typeof window !== 'undefined') {
    // 顶部搜索使用独立入口，避免被页面其他搜索脚本覆盖；保留 performSearch 兼容旧调用。
    window.ndhHeaderSearch = performSearch;
    window.performSearch = performSearch;
    window.syncHeaderColumnHeights = syncHeaderColumnHeights;
}

var searchResultsState = {
    results: [],
    page: 1,
    pageSize: 8
};

function renderSearchResultsPage(searchResults, resultsHeader) {
    if (!searchResults) return;
    var list = searchResults.querySelector('.ndh-results-list');
    var pages = searchResults.querySelector('.results-pages');
    if (!list || !pages) return;

    var results = Array.isArray(searchResultsState.results) ? searchResultsState.results : [];
    var totalPages = Math.max(1, Math.ceil(results.length / searchResultsState.pageSize));
    searchResultsState.page = Math.min(Math.max(1, searchResultsState.page), totalPages);

    if (resultsHeader) {
        resultsHeader.textContent = results.length
            ? ('当前搜索结果如下（' + results.length + '）')
            : '当前搜索结果如下：';
        resultsHeader.style.display = 'block';
    }

    list.innerHTML = '';
    list.scrollTop = 0;
    pages.innerHTML = '';

    if (!results.length) {
        var empty = document.createElement('div');
        empty.className = 'results-empty';
        empty.textContent = '未找到相关结果';
        list.appendChild(empty);
        return;
    }

    var start = (searchResultsState.page - 1) * searchResultsState.pageSize;
    results.slice(start, start + searchResultsState.pageSize).forEach(function (result) {
        var div = document.createElement('div');
        div.classList.add('result-item');
        var meta = [result.taxonomy, result.term].filter(Boolean).join(' / ');
        div.innerHTML = `
            <div class="result-title">${escapeHeaderHtml(result.title || '未命名')}${meta ? `<span class="result-meta">${escapeHeaderHtml(meta)}</span>` : ''}</div>
            <div class="result-url"><a href="${escapeHeaderHtml(safeExternalHref(result.url || '#'))}" target="_blank" rel="noopener noreferrer">${escapeHeaderHtml(result.url || '#')}</a></div>
            <div class="result-description">${escapeHeaderHtml(result.description || '无描述')}</div>
        `;
        list.appendChild(div);
    });

    if (totalPages > 1) {
        var previous = document.createElement('button');
        previous.type = 'button';
        previous.className = 'results-page-button';
        previous.textContent = '上一页';
        previous.disabled = searchResultsState.page === 1;
        previous.addEventListener('click', function () {
            searchResultsState.page -= 1;
            renderSearchResultsPage(searchResults, resultsHeader);
        });
        pages.appendChild(previous);

        var next = document.createElement('button');
        next.type = 'button';
        next.className = 'results-page-button';
        next.textContent = '下一页';
        next.disabled = searchResultsState.page === totalPages;
        next.addEventListener('click', function () {
            searchResultsState.page += 1;
            renderSearchResultsPage(searchResults, resultsHeader);
        });
        pages.appendChild(next);
    }
}

function displaySearchResults(results, searchResults, overlay, resultsHeader) {
    if (!searchResults) return;
    searchResultsState.results = Array.isArray(results) ? results : [];
    searchResultsState.page = 1;
    renderSearchResultsPage(searchResults, resultsHeader);
    searchResults.style.display = 'flex';
    if (overlay) overlay.style.display = 'block';
}

// --- 近期收录弹窗（只保留右上角iziToast）---
let shownNotifications = [];
try {
    shownNotifications = JSON.parse(localStorage.getItem('shownNotifications')) || [];
} catch (e) {
    shownNotifications = [];
}

async function fetchAndShowLatestNotification() {
    try {
        const recentSitesApi = window.CONFIG && window.CONFIG.recentSitesApi ? window.CONFIG.recentSitesApi : 'https://extension.noisework.cn/api/notifications';
        const notifications = await fetchJsonWithTimeout(buildNoCacheUrl(recentSitesApi), { cache: 'no-store' }, 1500);

        const bellIcon = document.getElementById('noisenotification-icon');
        let hasNewNotification = false;

        if (Array.isArray(notifications) && notifications.length > 0) {
            const latestNotification = notifications.reduce((latest, current) => {
                const currentTime = new Date(current.timestamp || current.date || 0);
                const latestTime = new Date(latest.timestamp || latest.date || 0);
                return currentTime > latestTime ? current : latest;
            });

            const safeTitle = escapeHtml(latestNotification && latestNotification.title);
            const safeDesc = escapeHtml((latestNotification && latestNotification.description) ? latestNotification.description : (latestNotification && latestNotification.url));
            const safeHref = safeExternalHref(latestNotification && latestNotification.url);
            const notificationContent = '🎉站点收录更新通知：<strong>' + safeTitle + '</strong><br><a href="' + escapeHtml(safeHref) + '" target="_blank" rel="noopener noreferrer" style="color:#ff9800;text-decoration:underline;">' + safeDesc + '</a>';

            // 首次访问 shownNotifications 为空，必弹
            if (!shownNotifications.includes(notificationContent)) {
                shownNotifications.push(notificationContent);
                // 限制缓存长度，防止无限增长
                if (shownNotifications.length > 20) shownNotifications.shift();
                localStorage.setItem('shownNotifications', JSON.stringify(shownNotifications));
                if (window.iziToast) {
                    iziToast.show({
                        title: false,
                        message: notificationContent,
                        position: 'topRight',
                        timeout: 5000,
                        messageColor: '#222',
                        backgroundColor: '#fff',
                        icon: 'icon-star'
                    });
                }
                hasNewNotification = true;
            }
        }
        // 控制铃铛图标颜色
        if (bellIcon) {
            if (hasNewNotification) {
                bellIcon.classList.add('active');
                // 标记有新通知
                localStorage.setItem('hasNewNotification', '1');
            } else if (localStorage.getItem('hasNewNotification') === '1') {
                // 只要本地有未读通知，也保持变色
                bellIcon.classList.add('active');
            } else {
                bellIcon.classList.remove('active');
            }
        }
        // 可选：监听用户点击铃铛，清除未读标记
        if (bellIcon) {
            bellIcon.onclick = function() {
                bellIcon.classList.remove('active');
                localStorage.removeItem('hasNewNotification');
            };
        }
    } catch (error) {
        console.error('获取通知失败:', error);
    }
}

function syncHeaderPageMode(activeKey) {
    var headerTop = document.querySelector('.header-top');
    if (!headerTop) return;
    var isDefault = !activeKey || activeKey === 'default';
    headerTop.classList.toggle('is-default-page', isDefault);
    headerTop.classList.toggle('is-page-active', !isDefault);
    queueSyncHeaderColumnHeights();
}

var headerHeightResizeObserver = null;
var headerHeightMutationObserver = null;
var cachedDefaultSideHeight = 0;
var cachedDefaultHeaderTopHeight = 0;
var headerHeightSyncRafId = 0;
var archiveScrollLockUntil = 0;
var archiveScrollProgrammaticUntil = 0;
var headerHeightMode = '';

// 头部布局断点，与 component_header/index.html 里的样式保持一致：
// ≥1360px 桌面三栏；600–1359px 且高度 480px 以上为两栏（七寸到十二寸平板、窄窗口）；
// 其余是手机端的一栏（脚本不介入）。横屏手机宽度有 640–932px，但高度不到 480px，按高度归到手机端。
function headerLayoutMode() {
    var width = window.innerWidth;
    if (width >= 1360) return 'desktop';
    if (width < 600 || window.innerHeight < 480) return 'mobile';
    return 'two-column';
}

function clearHeaderPageHeightStyles(side) {
    if (!side) return;
    var region = side.querySelector('.header-page-region');
    if (region) {
        region.style.height = '';
        region.style.maxHeight = '';
    }
    side.querySelectorAll('.page, .page-shell, .archive-scroll, .hot-page-shell, .hot-page-panels, .hot-page-panel, .hot-page-panel-body').forEach(function (node) {
        node.style.height = '';
        node.style.maxHeight = '';
    });
}

function clearHeaderAlignStyles(main, side) {
    var recent = side ? side.querySelector('.header-recent') : null;
    var tvPanel = side ? side.querySelector('.header-bilibili-panel') : null;
    if (recent) recent.style.height = '';
    if (tvPanel) tvPanel.style.marginBottom = '';
}

function syncHeaderAlignLines(main, side, isPageActive) {
    if (isPageActive) return;
    var heroMain = main.querySelector('.hero-board-main');
    var boardAside = main.querySelector('.hero-board-aside');
    if (!heroMain || !boardAside) return;
    var heroMainBottom = heroMain.getBoundingClientRect().bottom;
    var asideBottom = boardAside.getBoundingClientRect().bottom;

    var recent = side.querySelector('.header-recent');
    var search = side.querySelector('.header-search-panel');
    var tvPanel = side.querySelector('.header-bilibili-panel');
    var ad = main.querySelector('.top-default-media-ad') || main.querySelector('.top-default-media');
    var rowBottom = Math.max(heroMainBottom, asideBottom);
    var sideRect = side.getBoundingClientRect();
    var adBottom = tvPanel && ad ? ad.getBoundingClientRect().bottom : null;

    if (recent && search) {
        var searchRect = search.getBoundingClientRect();
        // 搜索框与“最近收录”之间的间距（搜索面板的外边距）
        var searchGap = searchRect.top - recent.getBoundingClientRect().bottom;
        recent.style.height = Math.max(0, rowBottom - sideRect.top - searchRect.height - searchGap) + 'px';
    }

    if (tvPanel && ad) {
        // 广告位底部比右栏底边低多少，电视机就向下伸出多少（为负时向上收）
        tvPanel.style.marginBottom = (sideRect.bottom - adBottom) + 'px';
    }
}

function syncHeaderColumnHeights() {
    var headerTop = document.querySelector('.header-top');
    if (!headerTop) return;
    var main = headerTop.querySelector('.header-top-main');
    var side = headerTop.querySelector('.header-top-side');
    if (!main || !side) return;

    var layoutMode = headerLayoutMode();
    if (layoutMode !== 'desktop') {
        headerHeightMode = layoutMode;
        headerTop.style.height = '';
        headerTop.style.minHeight = '';
        headerTop.style.maxHeight = '';
        main.style.minHeight = '';
        side.style.minHeight = '';
        main.style.height = '';
        side.style.height = '';
        clearHeaderPageHeightStyles(side);
        clearHeaderAlignStyles(main, side);
        cachedDefaultSideHeight = 0;
        cachedDefaultHeaderTopHeight = 0;
        return;
    }

    headerHeightMode = layoutMode;

    var activePageBefore = side.querySelector('.page.active');
    var activePageIdBefore = activePageBefore && activePageBefore.id ? activePageBefore.id : '';
    var archiveScrollBefore = null;
    var archiveScrollTopBefore = 0;
    if (activePageIdBefore === 'guidang' && activePageBefore) {
        archiveScrollBefore = activePageBefore.querySelector('.archive-scroll');
        if (archiveScrollBefore) {
            archiveScrollTopBefore = archiveScrollBefore.scrollTop || 0;
        }
    }

    if (Date.now() < archiveScrollLockUntil) {
        if (activePageIdBefore === 'guidang') {
            return;
        }
    }

    // 重置所有内联样式以获取自然高度
    headerTop.style.height = '';
    headerTop.style.minHeight = '';
    headerTop.style.maxHeight = '';
    main.style.minHeight = '';
    side.style.minHeight = '';
    main.style.height = '';
    side.style.height = '';
    clearHeaderPageHeightStyles(side);
    clearHeaderAlignStyles(main, side);

    // 获取当前状态
    var isPageActive = headerTop.classList.contains('is-page-active');
    
    // 获取左侧栏的自然高度（作为基准）
    var mainRect = main.getBoundingClientRect();
    var mainHeight = mainRect.height;

    // 获取/更新默认右侧内容的自然高度
    var defaultSide = side.querySelector('.header-side-default');
    if (defaultSide) {
        if (!isPageActive) {
            cachedDefaultSideHeight = defaultSide.getBoundingClientRect().height;
            cachedDefaultHeaderTopHeight = headerTop.getBoundingClientRect().height;
        } else if (cachedDefaultSideHeight === 0) {
            // 如果初始加载就是分页状态，尝试获取一次
            var originalDisplay = defaultSide.style.display;
            defaultSide.style.display = 'flex';
            cachedDefaultSideHeight = defaultSide.getBoundingClientRect().height;
            defaultSide.style.display = originalDisplay;
        }
    }

    var headerStyles = window.getComputedStyle(headerTop);
    var headerPaddingTop = parseFloat(headerStyles.paddingTop || '0') || 0;
    var headerPaddingBottom = parseFloat(headerStyles.paddingBottom || '0') || 0;
    var headerBorderTop = parseFloat(headerStyles.borderTopWidth || '0') || 0;
    var headerBorderBottom = parseFloat(headerStyles.borderBottomWidth || '0') || 0;

    // 计算目标高度
    // 分页激活时，锁定为默认状态下的整体高度，避免热榜/iframe 内容变化导致整体高度被“撑爆”
    // 默认状态时，以头部自身的外框高度为准（左栏自然高度 + 内边距 + 边框）：
    // 右栏内容不再把头部撑高，媒体行也不会溢出头部底边，并且与分页状态同一高度
    var targetHeight = isPageActive && cachedDefaultHeaderTopHeight > 0
        ? cachedDefaultHeaderTopHeight
        : mainHeight + headerPaddingTop + headerPaddingBottom + headerBorderTop + headerBorderBottom;

    if (targetHeight > 0) {
        var innerColumnHeight = Math.max(0, targetHeight - headerPaddingTop - headerPaddingBottom);

        // 应用高度锁定，确保左右栏等高且不因内容加载而闪烁
        headerTop.style.height = targetHeight + 'px';
        headerTop.style.minHeight = targetHeight + 'px';
        headerTop.style.maxHeight = targetHeight + 'px';
        main.style.height = innerColumnHeight + 'px';
        side.style.height = innerColumnHeight + 'px';
        // 同时设置 min-height 增强稳定性
        main.style.minHeight = innerColumnHeight + 'px';
        side.style.minHeight = innerColumnHeight + 'px';

        // 如果分页处于激活状态，需要精确计算内部滚动区域的高度
        if (isPageActive) {
            var region = side.querySelector('.header-page-region');
            var activePageNode = side.querySelector('.page.active');
            
            if (region && activePageNode) {
                // 计算分页区域在右侧栏中的可用空间
                var sideRect = side.getBoundingClientRect();
                var regionRect = region.getBoundingClientRect();
                var regionTopOffset = regionRect.top - sideRect.top;
                var availableHeight = Math.max(0, innerColumnHeight - regionTopOffset);

                region.style.height = availableHeight + 'px';
                region.style.maxHeight = availableHeight + 'px';
                var regionStyles = window.getComputedStyle(region);
                var regionPaddingTop = parseFloat(regionStyles.paddingTop || '0') || 0;
                var regionPaddingBottom = parseFloat(regionStyles.paddingBottom || '0') || 0;
                var regionBorderTop = parseFloat(regionStyles.borderTopWidth || '0') || 0;
                var regionBorderBottom = parseFloat(regionStyles.borderBottomWidth || '0') || 0;
                var innerAvailableHeight = Math.max(0, availableHeight - regionPaddingTop - regionPaddingBottom - regionBorderTop - regionBorderBottom);

                activePageNode.style.height = innerAvailableHeight + 'px';
                activePageNode.style.maxHeight = innerAvailableHeight + 'px';

                var shell = activePageNode.querySelector('.page-shell');
                if (shell) {
                    shell.style.height = innerAvailableHeight + 'px';
                    shell.style.maxHeight = innerAvailableHeight + 'px';
                }

                if (activePageNode.id === 'guidang' && shell) {
                    var archiveShell = shell.classList && shell.classList.contains('archive-page-shell') ? shell : shell.querySelector('.archive-page-shell');
                    if (archiveShell) {
                        var archiveHeader = archiveShell.querySelector('.archive-header');
                        var archiveScroll = archiveShell.querySelector('.archive-scroll');
                        if (archiveHeader && archiveScroll) {
                            var headerHeight = archiveHeader.getBoundingClientRect().height;
                            var scrollHeight = Math.max(0, archiveShell.clientHeight - headerHeight);
                            archiveScroll.style.height = scrollHeight + 'px';
                            archiveScroll.style.maxHeight = scrollHeight + 'px';
                        }
                    }
                }

                // 针对热榜页面的特殊精确计算
                var hotShell = activePageNode.querySelector('.hot-page-shell');
                if (hotShell) {
                    hotShell.style.height = innerAvailableHeight + 'px';
                    hotShell.style.maxHeight = innerAvailableHeight + 'px';
                    
                    var intro = hotShell.querySelector('.hot-page-intro');
                    var tabs = hotShell.querySelector('.hot-page-tabs');
                    var panels = hotShell.querySelector('.hot-page-panels');
                    
                    if (panels) {
                        var introHeight = intro ? intro.getBoundingClientRect().height : 0;
                        var tabsHeight = tabs ? tabs.getBoundingClientRect().height : 0;
                        var hotShellStyles = window.getComputedStyle(hotShell);
                        var rowGap = parseFloat(hotShellStyles.rowGap || hotShellStyles.gap || '0') || 0;
                        
                        // 计算面板容器高度：总高度 - 说明区 - 切换标签 - 间距
                        var panelsHeight = Math.max(0, innerAvailableHeight - introHeight - tabsHeight - (rowGap * 2));
                        panels.style.height = panelsHeight + 'px';
                        panels.style.maxHeight = panelsHeight + 'px';
                        
                        panels.querySelectorAll('.hot-page-panel').forEach(function (panel) {
                            panel.style.height = panelsHeight + 'px';
                            panel.style.maxHeight = panelsHeight + 'px';
                            
                            var head = panel.querySelector('.hot-page-panel-head');
                            var updateTime = panel.querySelector('.update-time');
                            var body = panel.querySelector('.hot-page-panel-body');
                            
                            if (body) {
                                var panelStyles = window.getComputedStyle(panel);
                                var panelGap = parseFloat(panelStyles.rowGap || panelStyles.gap || '0') || 0;
                                var panelPadding = parseFloat(panelStyles.paddingTop || '0') + parseFloat(panelStyles.paddingBottom || '0');
                                
                                var headHeight = head ? head.getBoundingClientRect().height : 0;
                                var timeHeight = updateTime ? updateTime.getBoundingClientRect().height : 0;
                                
                                // 计算列表主体高度
                                var bodyHeight = Math.max(0, panelsHeight - headHeight - timeHeight - (panelGap * 2) - panelPadding);
                                body.style.height = bodyHeight + 'px';
                                body.style.maxHeight = bodyHeight + 'px';
                                var list = body.querySelector('ol');
                                if (list) {
                                    list.style.height = bodyHeight + 'px';
                                    list.style.maxHeight = bodyHeight + 'px';
                                    list.style.overflowY = 'auto';
                                    list.style.overflowX = 'hidden';
                                }
                            }
                        });
                    }
                }
            }
        }

        syncHeaderAlignLines(main, side, isPageActive);
    }

    if (archiveScrollBefore && archiveScrollTopBefore > 0) {
        requestAnimationFrame(function () {
            try {
                var nowTop = archiveScrollBefore.scrollTop || 0;
                if (Math.abs(nowTop - archiveScrollTopBefore) <= 1) return;
                archiveScrollProgrammaticUntil = Date.now() + 220;
                archiveScrollBefore.scrollTop = archiveScrollTopBefore;
                requestAnimationFrame(function () {
                    var afterTop = archiveScrollBefore.scrollTop || 0;
                    if (Math.abs(afterTop - archiveScrollTopBefore) <= 1) return;
                    archiveScrollProgrammaticUntil = Date.now() + 220;
                    archiveScrollBefore.scrollTop = archiveScrollTopBefore;
                });
            } catch (e) {
            }
        });
    }
}

function queueSyncHeaderColumnHeights() {
    if (Date.now() < archiveScrollLockUntil) {
        var headerTop = document.querySelector('.header-top');
        if (headerTop && headerTop.classList.contains('is-page-active')) {
            var activePage = headerTop.querySelector('.header-top-side .page.active');
            if (activePage && activePage.id === 'guidang') {
                return;
            }
        }
    }
    if (!headerHeightSyncRafId) {
        headerHeightSyncRafId = requestAnimationFrame(function () {
            headerHeightSyncRafId = 0;
            syncHeaderColumnHeights();
        });
    }
}

function observeHeaderColumnChanges() {
    var headerTop = document.querySelector('.header-top');
    if (headerHeightResizeObserver) {
        headerHeightResizeObserver.disconnect();
        headerHeightResizeObserver = null;
    }
    if (headerHeightMutationObserver) {
        headerHeightMutationObserver.disconnect();
        headerHeightMutationObserver = null;
    }
    if (!headerTop || headerLayoutMode() !== 'desktop') return;
    var main = headerTop.querySelector('.header-top-main');
    var side = headerTop.querySelector('.header-top-side');
    if (!main || !side) return;
    var defaultSide = side.querySelector('.header-side-default');

    if ('ResizeObserver' in window) {
        headerHeightResizeObserver = new ResizeObserver(function () {
            try {
                if (headerTop && headerTop.classList && headerTop.classList.contains('is-page-active')) return;
            } catch (e) {
            }
            queueSyncHeaderColumnHeights();
        });
        headerHeightResizeObserver.observe(main);
        headerHeightResizeObserver.observe(side);
        main.querySelectorAll('.hero-board-main, .hero-board-aside, .top-default-media').forEach(function (element) {
            headerHeightResizeObserver.observe(element);
        });
        var activePage = side.querySelector('.page.active');
        if (activePage) {
            headerHeightResizeObserver.observe(activePage);
        }
        if (defaultSide) {
            headerHeightResizeObserver.observe(defaultSide);
        }
    }

    headerHeightMutationObserver = new MutationObserver(function () {
        try {
            if (headerTop && headerTop.classList && headerTop.classList.contains('is-page-active')) return;
        } catch (e) {
        }
        queueSyncHeaderColumnHeights();
    });
    if (defaultSide) {
        headerHeightMutationObserver.observe(defaultSide, {
            childList: true,
            subtree: true
        });
    }
}

function switchHotPanel(target) {
    var hotShell = document.querySelector('.hot-page-shell');
    if (!hotShell) return;

    hotShell.querySelectorAll('.hot-page-tab').forEach(function (tab) {
        var isActive = tab.getAttribute('data-hot-target') === target;
        tab.classList.toggle('active', isActive);
        tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    hotShell.querySelectorAll('.hot-page-panel').forEach(function (panel) {
        var isActive = panel.getAttribute('data-hot-panel') === target;
        panel.classList.toggle('active', isActive);
    });

    queueSyncHeaderColumnHeights();
}

function ensureHotPanelSelection() {
    var hotShell = document.querySelector('.hot-page-shell');
    if (!hotShell) return;
    var activeTab = hotShell.querySelector('.hot-page-tab.active');
    if (activeTab) {
        switchHotPanel(activeTab.getAttribute('data-hot-target'));
        return;
    }
    var firstTab = hotShell.querySelector('.hot-page-tab');
    if (firstTab) {
        switchHotPanel(firstTab.getAttribute('data-hot-target'));
    }
}

function enhanceArchiveArticleRoot(root) {
    if (!root) return;
    try {
        root.querySelectorAll('a[href]').forEach(function (a) {
            var href = a.getAttribute('href') || '';
            if (!href || href.startsWith('#')) return;
            a.setAttribute('target', '_blank');
            var rel = (a.getAttribute('rel') || '').toLowerCase();
            var relParts = rel.split(/\s+/).filter(Boolean);
            if (relParts.indexOf('noopener') === -1) relParts.push('noopener');
            if (relParts.indexOf('noreferrer') === -1) relParts.push('noreferrer');
            a.setAttribute('rel', relParts.join(' '));
        });
    } catch (e) {
    }

    try {
        root.querySelectorAll('pre > code').forEach(function (code) {
            var pre = code && code.parentElement ? code.parentElement : null;
            if (!pre) return;
            if (pre.getAttribute('data-ndh-copy-ready') === '1') return;
            pre.setAttribute('data-ndh-copy-ready', '1');
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ndh-code-copy';
            btn.setAttribute('aria-label', '复制代码');
            btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M16 1H6a2 2 0 0 0-2 2v12h2V3h10V1zm3 4H10a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16h-9V7h9v14z"></path></svg>';
            btn.addEventListener('click', function (ev) {
                try {
                    ev.preventDefault();
                    ev.stopPropagation();
                } catch (err) {
                }
                var text = '';
                try {
                    text = code.textContent || '';
                } catch (err) {
                    text = '';
                }
                function markCopied(ok) {
                    try {
                        btn.classList.toggle('copied', !!ok);
                        clearTimeout(btn._ndhCopyTimer);
                        btn._ndhCopyTimer = setTimeout(function () {
                            try { btn.classList.remove('copied'); } catch (e2) {}
                        }, 1100);
                    } catch (e2) {
                    }
                }
                try {
                    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && window.isSecureContext) {
                        navigator.clipboard.writeText(text).then(function () {
                            markCopied(true);
                        }).catch(function () {
                            markCopied(false);
                        });
                        return;
                    }
                } catch (err) {
                }
                try {
                    var ta = document.createElement('textarea');
                    ta.value = text;
                    ta.setAttribute('readonly', 'readonly');
                    ta.style.position = 'fixed';
                    ta.style.opacity = '0';
                    ta.style.left = '-9999px';
                    document.body.appendChild(ta);
                    ta.select();
                    var ok = false;
                    try {
                        ok = document.execCommand('copy');
                    } catch (err) {
                        ok = false;
                    }
                    document.body.removeChild(ta);
                    markCopied(ok);
                } catch (err) {
                    markCopied(false);
                }
            }, { passive: false });
            pre.appendChild(btn);
        });
    } catch (e) {
    }
}

function initArchivePanel() {
    var page = document.getElementById('guidang');
    if (!page) return;
    var shell = page.querySelector('.archive-page-shell');
    if (!shell) return;
    var indexEl = page.querySelector('[data-archive-index]');
    var articleView = page.querySelector('[data-archive-article-view]');
    var titleEl = page.querySelector('[data-archive-article-title]');
    var backBtn = page.querySelector('.archive-back');
    var scrollEl = page.querySelector('.archive-scroll');
    if (!indexEl || !articleView || !scrollEl) return;
    var suppressClickUntil = 0;

    function markArchiveScrollActive() {
        archiveScrollLockUntil = Date.now() + 1400;
    }

    var touchStartX = 0;
    var touchStartY = 0;
    var touchTracking = false;
    function onTouchStart(e) {
        try {
            if (!e || !e.touches || e.touches.length !== 1) return;
            var t = e.touches[0];
            touchStartX = t.clientX;
            touchStartY = t.clientY;
            touchTracking = true;
        } catch (err) {
        }
    }
    function onTouchEnd() {
        touchTracking = false;
    }
    function onTouchMove(e) {
        try {
            if (!touchTracking || !e || !e.touches || e.touches.length !== 1) return;
            var t = e.touches[0];
            var dx = t.clientX - touchStartX;
            var dy = t.clientY - touchStartY;
            if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
            if (Math.abs(dy) >= Math.abs(dx) + 3) {
                markArchiveScrollActive();
            }
        } catch (err) {
        }
    }

    scrollEl.addEventListener('touchstart', onTouchStart, { passive: true });
    scrollEl.addEventListener('touchmove', onTouchMove, { passive: true });
    scrollEl.addEventListener('touchend', onTouchEnd, { passive: true });
    scrollEl.addEventListener('touchcancel', onTouchEnd, { passive: true });
    scrollEl.addEventListener('wheel', markArchiveScrollActive, { passive: true });

    scrollEl.addEventListener('scroll', function () {
        if (Date.now() < archiveScrollProgrammaticUntil) return;
        suppressClickUntil = Date.now() + 260;
        markArchiveScrollActive();
    }, { passive: true });

    function setView(mode) {
        shell.setAttribute('data-archive-view', mode);
    }

    function clearArticle() {
        while (articleView.firstChild) {
            articleView.removeChild(articleView.firstChild);
        }
        if (titleEl) titleEl.textContent = '';
    }

    function normalizeRel(href) {
        try {
            return new URL(href, window.location.href).pathname.replace(/\/+$/, '/') || '/';
        } catch (e) {
            return '';
        }
    }

    var templateById = new Map();
    var templateByPath = new Map();
    page.querySelectorAll('template[data-archive-id]').forEach(function (tpl) {
        var id = tpl.getAttribute('data-archive-id') || '';
        if (id) templateById.set(id, tpl);
        var url = tpl.getAttribute('data-archive-url') || '';
        if (url) {
            var path = normalizeRel(url);
            if (path) templateByPath.set(path, tpl);
        }
    });

    function renderTemplate(tpl) {
        if (!tpl) return false;
        clearArticle();
        try {
            var frag = tpl.content ? tpl.content.cloneNode(true) : null;
            if (!frag) return false;
            articleView.appendChild(frag);
            enhanceArchiveArticleRoot(articleView);
            var articleTitle = articleView.querySelector('.archive-article-title');
            if (titleEl && articleTitle) {
                titleEl.textContent = articleTitle.textContent || '';
            }
            setView('article');
            scrollEl.scrollTop = 0;
            return true;
        } catch (e) {
            return false;
        }
    }

    function openById(id) {
        return renderTemplate(templateById.get(id));
    }

    function openByHref(href) {
        var path = normalizeRel(href);
        if (!path) return false;
        return renderTemplate(templateByPath.get(path));
    }

    page.addEventListener('click', function (e) {
        if (Date.now() < suppressClickUntil) {
            e.preventDefault();
            return;
        }
        var link = e.target && e.target.closest ? e.target.closest('a.archive-item[data-archive-id]') : null;
        if (!link || !page.contains(link)) return;
        var id = link.getAttribute('data-archive-id') || '';
        var href = link.getAttribute('href') || '';
        e.preventDefault();
        if (id && openById(id)) return;
        if (href) openByHref(href);
    });

    if (backBtn) {
        backBtn.addEventListener('click', function () {
            clearArticle();
            setView('index');
            scrollEl.scrollTop = 0;
        });
    }

    articleView.addEventListener('click', function (e) {
        var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!a || !articleView.contains(a)) return;
        var href = a.getAttribute('href') || '';
        if (!href || href.startsWith('#')) return;
        var target = (a.getAttribute('target') || '').toLowerCase();
        if (target === '_blank') return;
        a.setAttribute('target', '_blank');
    });
}

document.addEventListener("DOMContentLoaded", function () {
    var currentPage = document.querySelector('.page.active');
    loadEmbeddedPage(currentPage);
    syncHeaderPageMode(currentPage ? currentPage.id : 'default');
    ensureHotPanelSelection();
    initArchivePanel();
    window.requestAnimationFrame(function () {
        syncHeaderColumnHeights();
        if (typeof window.ndhCloseLoading === 'function') {
            window.ndhCloseLoading();
        }
    });
    window.addEventListener('resize', queueSyncHeaderColumnHeights);
    window.addEventListener('load', queueSyncHeaderColumnHeights);
    // 字体就绪可能改变左栏换行，需要按最终排版重新对齐
    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
        document.fonts.ready.then(queueSyncHeaderColumnHeights);
    }
    window.addEventListener('resize', observeHeaderColumnChanges);
    document.addEventListener('hotlist:updated', function () {
        queueSyncHeaderColumnHeights();
        observeHeaderColumnChanges();
    });
    observeHeaderColumnChanges();
});

function loadEmbeddedPage(page) {
    if (!page) return;
    page.querySelectorAll('iframe.embedded-page-frame[data-src]').forEach(function (frame) {
        frame.addEventListener('load', broadcastEmbeddedTheme, { once: true });
        frame.src = frame.getAttribute('data-src');
        frame.removeAttribute('data-src');
    });
}

function broadcastEmbeddedTheme() {
    try {
        var isNight = document.body && document.body.classList && document.body.classList.contains('io-black-mode');
        document.querySelectorAll('iframe.embedded-page-frame, iframe.bilibili-frame').forEach(function (frame) {
            if (!frame || !frame.contentWindow) return;
            frame.contentWindow.postMessage({ type: 'ndh:theme', night: isNight ? '1' : '0', palette: document.documentElement.getAttribute('data-ndh-palette') || 'graphite' }, window.location.origin === 'null' ? '*' : window.location.origin);
        });
    } catch (e) {
    }
}

// Tab 切换功能
function showPage(key) {
    // 隐藏所有页面
    document.querySelectorAll('.page').forEach(function(page) {
        page.classList.remove('active');
    });
    // 显示当前页面
    var current = document.getElementById(key);
    if (current) {
        current.classList.add('active');
        loadEmbeddedPage(current);
    }
    // 切换按钮高亮
    document.querySelectorAll('.nav-button').forEach(function(btn) {
        btn.classList.remove('active');
    });
    // 高亮当前按钮
    var btns = document.querySelectorAll('.nav-button');
    btns.forEach(function(btn) {
        if (btn.getAttribute('onclick') && btn.getAttribute('onclick').includes(key)) {
            btn.classList.add('active');
        }
    });
    syncHeaderPageMode(key);
    if (key === 'waline') {
        ensureHotPanelSelection();
    }
    broadcastEmbeddedTheme();
    observeHeaderColumnChanges();
}
