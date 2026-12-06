(function () {
    function initClock() {
        var root = document.querySelector('[data-ndh-clock]');
        if (!root) return;

        var hours = root.querySelector('[data-time-value="hours"]');
        var minutes = root.querySelector('[data-time-value="minutes"]');
        var seconds = root.querySelector('[data-time-value="seconds"]');
        var date = root.querySelector('[data-time-date]');
        var weekday = root.querySelector('[data-time-weekday]');
        var timezone = root.querySelector('[data-time-tz]');
        var display = root.querySelector('[data-time-display]');
        var weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

        function pad(value) {
            return String(value).padStart(2, '0');
        }

        function setText(element, value) {
            if (element && element.textContent !== value) element.textContent = value;
        }

        function tick() {
            if (document.hidden) return;
            var now = new Date();
            var hour = pad(now.getHours());
            var minute = pad(now.getMinutes());
            var second = pad(now.getSeconds());
            setText(hours, hour);
            setText(minutes, minute);
            setText(seconds, second);
            setText(date, now.getFullYear() + ' / ' + pad(now.getMonth() + 1) + ' / ' + pad(now.getDate()));
            setText(weekday, weekdays[now.getDay()]);
            if (display) display.setAttribute('aria-label', '本地时间 ' + hour + ':' + minute + ':' + second);
        }

        function refresh() {
            var offset = -new Date().getTimezoneOffset();
            var offsetLabel = 'UTC' + (offset >= 0 ? '+' : '−') + pad(Math.floor(Math.abs(offset) / 60)) + ':' + pad(Math.abs(offset) % 60);
            try {
                setText(timezone, Intl.DateTimeFormat().resolvedOptions().timeZone || offsetLabel);
            } catch (error) {
                setText(timezone, offsetLabel);
            }
            tick();
        }

        refresh();
        window.setInterval(tick, 1000);
        window.addEventListener('focus', refresh);
        window.addEventListener('pageshow', refresh);
        document.addEventListener('visibilitychange', refresh);

        var page = root.closest('.page');
        if (page) {
            new MutationObserver(function () {
                if (page.classList.contains('active')) tick();
            }).observe(page, { attributes: true, attributeFilter: ['class'] });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initClock, { once: true });
    } else {
        initClock();
    }
})();
