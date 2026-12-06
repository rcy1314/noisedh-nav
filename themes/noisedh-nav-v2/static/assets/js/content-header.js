(function () {
    var nav = document.getElementById('content-header-nav');
    if (!nav) return;

    var mobileToggle = document.querySelector('.content-header-mobile-toggle');
    var sidebarToggle = document.getElementById('sidebar-switch');
    var mobile = window.matchMedia('(max-width: 767.98px)');
    var openToggle = null;
    var hoverOpen = false;

    function setSubmenu(toggle, open, byHover) {
        toggle.setAttribute('aria-expanded', String(open));
        document.getElementById(toggle.getAttribute('aria-controls')).hidden = !open;
        openToggle = open ? toggle : null;
        hoverOpen = Boolean(open && byHover);
    }

    function closeSubmenu() {
        if (openToggle) setSubmenu(openToggle, false);
    }

    // The category control still uses the existing Bootstrap sidebar modal.
    if (sidebarToggle && window.jQuery) {
        window.jQuery('#sidebar').on('shown.bs.modal hidden.bs.modal', function (event) {
            sidebarToggle.setAttribute('aria-expanded', String(event.type === 'shown'));
        });
    }

    nav.querySelectorAll('.content-header-toggle').forEach(function (toggle) {
        var item = toggle.parentElement;
        item.addEventListener('pointerenter', function (event) {
            if (mobile.matches || event.pointerType !== 'mouse' || openToggle) return;
            setSubmenu(toggle, true, true);
        });
        item.addEventListener('pointerleave', function () {
            if (openToggle === toggle && hoverOpen && !item.contains(document.activeElement)) closeSubmenu();
        });
    });

    function setMobileMenu(open) {
        mobileToggle.setAttribute('aria-expanded', String(open));
        if (!open) closeSubmenu();
    }

    mobileToggle.addEventListener('click', function () {
        setMobileMenu(mobileToggle.getAttribute('aria-expanded') === 'false');
    });

    document.addEventListener('click', function (event) {
        if (mobileToggle.contains(event.target)) return;
        if (!nav.contains(event.target)) {
            setMobileMenu(false);
            return;
        }

        var toggle = event.target.closest('.content-header-toggle');
        if (toggle) {
            var willOpen = toggle !== openToggle || hoverOpen;
            closeSubmenu();
            if (willOpen) setSubmenu(toggle, true);
            return;
        }

        var link = event.target.closest('a');
        // Links open a new tab; keep focus on a visible control in this one.
        if (link && mobile.matches) {
            mobileToggle.focus();
            setMobileMenu(false);
        } else {
            if (link && openToggle && openToggle.parentElement.contains(link)) openToggle.focus();
            closeSubmenu();
        }
    });

    nav.addEventListener('focusout', function (event) {
        var next = event.relatedTarget;
        if (!next) return;
        if (!nav.contains(next) && next !== mobileToggle) setMobileMenu(false);
        else if (openToggle && !openToggle.parentElement.contains(next)) closeSubmenu();
    });

    function handleEscape(event) {
        if (event.key !== 'Escape') return;
        if (openToggle) {
            event.preventDefault();
            openToggle.focus();
            closeSubmenu();
        } else if (mobileToggle.getAttribute('aria-expanded') === 'true') {
            event.preventDefault();
            mobileToggle.focus();
            setMobileMenu(false);
        }
    }

    nav.addEventListener('keydown', handleEscape);
    mobileToggle.addEventListener('keydown', handleEscape);
    mobile.addEventListener('change', function () {
        if (mobile.matches && nav.contains(document.activeElement)) mobileToggle.focus();
        setMobileMenu(false);
    });
})();
