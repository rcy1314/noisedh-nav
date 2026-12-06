(function () {
    var root = document.documentElement;
    var names = { graphite: '石墨彩贴', mint: '墨黑薄荷', violet: '黑曜柔紫' };
    var key = 'ndh_palette';
    var current = 'graphite';
    function valid(value) {
        return Object.prototype.hasOwnProperty.call(names, value);
    }
    try {
        var stored = localStorage.getItem(key);
        if (valid(stored)) current = stored;
        if (window.parent && window.parent !== window) {
            var inherited = window.parent.document.documentElement.getAttribute('data-ndh-palette');
            if (valid(inherited)) current = inherited;
        }
    } catch (error) {}
    root.setAttribute('data-ndh-palette', current);

    function broadcast() {
        if (!document.body) return;
        var night = document.body.classList.contains('io-black-mode');
        document.querySelectorAll('iframe.embedded-page-frame, iframe.bilibili-frame').forEach(function (frame) {
            if (frame.contentWindow) frame.contentWindow.postMessage({ type: 'ndh:theme', night: night ? '1' : '0', palette: current }, window.location.origin === 'null' ? '*' : window.location.origin);
        });
    }
    function updateControls() {
        document.querySelectorAll('[data-ndh-palette-choice]').forEach(function (button) {
            button.setAttribute('aria-pressed', String(button.getAttribute('data-ndh-palette-choice') === current));
        });
        var label = document.getElementById('ndh-palette-current');
        if (label) label.textContent = names[current];
    }
    function setPalette(value, persist) {
        if (!valid(value)) return;
        current = value;
        root.setAttribute('data-ndh-palette', value);
        if (persist !== false) {
            try { localStorage.setItem(key, value); } catch (error) {}
        }
        updateControls();
        broadcast();
    }
    function restore() {
        if (!document.body) return;
        var night;
        try { night = localStorage.getItem('night'); } catch (error) {}
        if (night !== '0' && night !== '1') {
            try {
                var cookie = document.cookie.match(/(?:^|;\s*)night=([01])(?:;|$)/);
                if (cookie) night = cookie[1];
            } catch (error) {}
        }
        if (night !== '0' && night !== '1') {
            try { if (localStorage.getItem('darkMode') === 'true') night = '1'; } catch (error) {}
        }
        if (night === '0' || night === '1') {
            document.body.classList.toggle('io-black-mode', night === '1');
            document.body.classList.toggle('io-grey-mode', night !== '1');
        }
    }
    function init() {
        var trigger = document.getElementById('ndh-palette-toggle');
        var panel = document.getElementById('ndh-palette-panel');
        updateControls();
        if (!trigger || !panel) return;
        function close(restoreFocus) {
            panel.hidden = true;
            trigger.setAttribute('aria-expanded', 'false');
            if (restoreFocus) trigger.focus();
        }
        trigger.addEventListener('click', function () {
            panel.hidden = !panel.hidden;
            trigger.setAttribute('aria-expanded', String(!panel.hidden));
            if (!panel.hidden) panel.querySelector('[aria-pressed="true"]').focus();
        });
        panel.addEventListener('click', function (event) {
            var choice = event.target.closest('[data-ndh-palette-choice]');
            if (choice) {
                setPalette(choice.getAttribute('data-ndh-palette-choice'));
                if (!document.body.classList.contains('io-black-mode') && typeof window.setNightMode === 'function') window.setNightMode('1');
            }
            if (event.target.closest('[data-ndh-palette-close]')) close(true);
        });
        document.addEventListener('pointerdown', function (event) {
            if (!panel.hidden && !panel.contains(event.target) && !trigger.contains(event.target)) close(false);
        });
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && !panel.hidden) { event.preventDefault(); close(true); }
        });
        var toolsToggle = document.getElementById('toggleButton');
        if (toolsToggle) toolsToggle.addEventListener('click', function () { close(false); });
        document.addEventListener('focusin', function (event) {
            if (!panel.hidden && !panel.contains(event.target) && event.target !== trigger) close(false);
        });
    }
    window.ndhAppearance = { setPalette: setPalette, broadcast: broadcast, restore: restore };
    window.addEventListener('storage', function (event) {
        if (event.key === key || event.key === null) setPalette(valid(event.newValue) ? event.newValue : 'graphite', false);
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
})();
