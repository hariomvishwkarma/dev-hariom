/**
 * My Dream Cake – custom storefront scripts
 */

/**
 * Image SEO attributes for every <img> in the theme:
 * - If title is missing but alt exists → title = alt
 * - If both alt and title are missing → both = image file name (no extension)
 * Also watches for images added later (cart drawer, search, etc.).
 */
(() => {
  function fileNameFromSrc(src) {
    if (!src || src.indexOf('data:') === 0) return '';
    try {
      const path = new URL(src, window.location.origin).pathname;
      let name = path.split('/').pop() || '';
      name = decodeURIComponent(name);
      // Shopify CDN size suffixes: file_800x.jpg, file_800x600@2x.webp
      name = name.replace(/_\d+x\d*(@\d+x)?(?=\.[^.]+$)/, '');
      name = name.replace(/\.[^.]+$/, '');
      return name.trim();
    } catch (e) {
      return '';
    }
  }

  function imageSrc(img) {
    return (
      img.getAttribute('src') ||
      img.getAttribute('data-src') ||
      img.currentSrc ||
      img.src ||
      ''
    );
  }

  function fillImageAttrs(img) {
    if (!img || img.nodeName !== 'IMG') return;

    let alt = (img.getAttribute('alt') || '').trim();
    let title = (img.getAttribute('title') || '').trim();

    if (!alt && !title) {
      const name = fileNameFromSrc(imageSrc(img));
      if (!name) return;
      alt = name;
      title = name;
      img.setAttribute('alt', alt);
      img.setAttribute('title', title);
      return;
    }

    if (!alt && title) {
      img.setAttribute('alt', title);
      return;
    }

    if (alt && !title) {
      img.setAttribute('title', alt);
    }
  }

  function fillAll(root) {
    const scope = root && root.querySelectorAll ? root : document;
    if (scope.nodeName === 'IMG') {
      fillImageAttrs(scope);
      return;
    }
    scope.querySelectorAll('img').forEach(fillImageAttrs);
  }

  function init() {
    fillAll(document);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'attributes' && mutation.target.nodeName === 'IMG') {
          fillImageAttrs(mutation.target);
          continue;
        }
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType !== 1) return;
          if (node.nodeName === 'IMG') fillImageAttrs(node);
          else if (node.querySelectorAll) fillAll(node);
        });
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'data-src', 'alt', 'title']
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();


/**
 * Collection filters open by default, per device.
 *
 * Each filter <details> in snippets/facet-filters.liquid has data-open-desktop / data-open-mobile,
 * set from the collection section settings ("Filters open by default on desktop and tablet",
 * "Filters open by default on mobile", "Open Sort by by default on mobile").
 * The desktop/tablet state is rendered server-side; this script applies the mobile state and
 * re-applies the defaults when the screen crosses the mobile breakpoint.
 * Filters the shopper opened or closed themselves are left alone, and so is the open state
 * the theme restores after filtering (facet-filters.js).
 */
(() => {
  const mobileQuery = window.matchMedia('(max-width: 768px)');
  const FILTER_SELECTOR = '#facets details.disclosure[data-open-mobile]';

  // Filters that already got their default state, and filters the shopper toggled.
  const defaultApplied = new Set();
  const toggledByShopper = new Set();

  /**
   * Opens or closes filters according to the current device.
   * @param {boolean} [reapply] - Re-apply to all filters the shopper hasn't toggled (breakpoint change).
   */
  function applyDefaults(reapply) {
    const key = mobileQuery.matches ? 'openMobile' : 'openDesktop';

    document.querySelectorAll(FILTER_SELECTOR).forEach((details) => {
      if (!details.id || toggledByShopper.has(details.id)) return;

      if (reapply || !defaultApplied.has(details.id)) {
        details.open = details.dataset[key] === 'true';
        defaultApplied.add(details.id);
      }
    });
  }

  function init() {
    applyDefaults();

    // Remember filters the shopper opens/closes so their choice is kept.
    document.addEventListener('click', (evt) => {
      const summary = evt.target.closest(`${FILTER_SELECTOR} > summary`);
      if (summary && summary.parentElement.id) toggledByShopper.add(summary.parentElement.id);
    });

    // After filtering, the theme restores open states; only new filters need their default.
    document.addEventListener('on:facet-filters:updated', () => applyDefaults());

    mobileQuery.addEventListener('change', () => applyDefaults(true));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/**
 * Click & Collect – place "Use my location" below the postcode input, black text (3rd screenshot).
 * If the app already renders its own link, restyle/move that; otherwise inject one.
 */
(() => {
  const BTN_CLASS = 'mdc-cnc-use-location';
  const DONE = 'data-mdc-cnc-location-done';

  function cncRoots() {
    const roots = new Set();
    document
      .querySelectorAll(
        '.product-info__block, .shopify-block, .js-product [id*="saas" i], .js-product [class*="cnc" i]'
      )
      .forEach((el) => {
        const t = (el.textContent || '').toLowerCase();
        if (t.includes('click & collect') || t.includes('click and collect') || t.includes('postcode') || t.includes('zip')) {
          roots.add(el);
        }
      });
    return [...roots];
  }

  function findPostcodeInput(root) {
    return (
      root.querySelector('.cnc-embedded-input') ||
      root.querySelector('input[placeholder*="postcode" i], input[placeholder*="zip" i], input[placeholder*="town" i]')
    );
  }

  function findSearchRow(input) {
    if (!input) return null;
    return (
      input.closest('form') ||
      input.closest('[class*="search" i]') ||
      input.closest('[class*="input" i]') ||
      input.parentElement
    );
  }

  function findAppLocationLink(root) {
    const appLink = root.querySelector('.cnc-use-my-location-pdp');
    if (appLink) return appLink;

    const nodes = root.querySelectorAll('a, button, [role="button"], span, div, p');
    for (const el of nodes) {
      // Skip our own control and its wrapper (the wrapper's only text is "Use my location" too)
      if (el.classList.contains(BTN_CLASS) || el.classList.contains('mdc-cnc-use-location-wrap')) continue;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (t === 'use my location' || t === 'use location') return el;
    }
    return null;
  }

  // The app renders a ✕ Clear button before its Search button in the same row. Clear wipes the postcode
  // and the selected store, so it must never be pressed here.
  function isClearControl(btn) {
    const t = [btn.className, btn.getAttribute('aria-label'), btn.getAttribute('title'), btn.textContent]
      .join(' ')
      .toLowerCase();
    return /clear|close|remove|reset|cancel|✕|×/.test(t);
  }

  function findSearchButton(root, input) {
    const appSearch = root.querySelector('.cnc-embedded-search-btn');
    if (appSearch) return appSearch;

    const row = findSearchRow(input);
    for (const scope of row ? [row, root] : [root]) {
      for (const btn of scope.querySelectorAll('button, [type="submit"]')) {
        if (btn.classList.contains(BTN_CLASS) || isClearControl(btn)) continue;
        const t = [btn.textContent, btn.value, btn.getAttribute('aria-label'), btn.className].join(' ').toLowerCase();
        if (t.includes('search') || t.includes('find') || t.includes('check')) return btn;
      }
    }
    return null;
  }

  // Run the app's postcode search: its Search button, or Enter in the field (the app listens for both).
  function submitSearch(root, field) {
    const searchBtn = findSearchButton(root, field);
    if (searchBtn) {
      searchBtn.click();
      return;
    }
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true })
    );
  }

  // The app's own "Use my location" link (IP lookup through the app) is hidden by the app's CSS and only
  // switched on (inline display) when the app's location lookup is set up. Then the app handles the click.
  function appLocationEnabled(el) {
    return el.classList.contains('mdc-cnc-use-location--native') && !!el.style.display && el.style.display !== 'none';
  }

  function setInputValue(input, value) {
    const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
    if (proto && proto.set) proto.set.call(input, value);
    else input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function reverseGeocode(lat, lng) {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('geocode failed');
    const data = await res.json();
    return data.postcode || data.city || data.locality || data.principalSubdivision || '';
  }

  function placeBelowInput(el, input) {
    const row = findSearchRow(input);
    const anchor = row || input;
    if (!anchor || !el) return;

    let wrap = el.closest('.mdc-cnc-use-location-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'mdc-cnc-use-location-wrap';
      el.parentNode.insertBefore(wrap, el);
      wrap.appendChild(el);
    }

    if (wrap.previousElementSibling !== anchor) {
      anchor.insertAdjacentElement('afterend', wrap);
    }
  }

  function bindGeolocation(btn, root, input) {
    if (btn.dataset.mdcBound) return;
    btn.dataset.mdcBound = '1';
    btn.addEventListener('click', (evt) => {
      if (!btn.classList.contains(BTN_CLASS)) return;
      // The app's own link with its location lookup switched on: let the app do it
      if (appLocationEnabled(btn)) return;

      // Otherwise use the browser location, put the postcode in the field and run the app's search
      evt.preventDefault();
      if (!navigator.geolocation) {
        btn.classList.add('is-error');
        return;
      }
      btn.disabled = true;
      btn.classList.remove('is-error');
      const label = btn.querySelector('.mdc-cnc-use-location__label') || btn;
      const prev = label.textContent;
      label.textContent = 'Finding…';

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const place = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
            const field = input || findPostcodeInput(root);
            if (field && place) {
              setInputValue(field, place);
              submitSearch(root, field);
            }
          } catch (e) {
            btn.classList.add('is-error');
          } finally {
            btn.disabled = false;
            label.textContent = prev || 'Use my location';
          }
        },
        () => {
          btn.disabled = false;
          btn.classList.add('is-error');
          label.textContent = 'Location denied';
          setTimeout(() => {
            btn.classList.remove('is-error');
            label.textContent = prev || 'Use my location';
          }, 2500);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
      );
    });
  }

  function ensureLocationControl(root) {
    if (!root || root.getAttribute(DONE) === '1') return true;

    // Block set to fixed stores: the app hides the postcode search and its location link – add nothing
    if (root.querySelector('.cnc-embedded-lookup[data-has-location-ids="true"]')) {
      root.setAttribute(DONE, '1');
      return true;
    }

    const input = findPostcodeInput(root);
    if (!input) return false;

    // Remove our older pink inject if it was placed above the input
    root.querySelectorAll(`.${BTN_CLASS}`).forEach((old) => {
      const wrap = old.closest('.mdc-cnc-use-location-wrap') || old;
      const row = findSearchRow(input);
      if (row && wrap.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) {
        wrap.remove();
      }
    });

    let link = findAppLocationLink(root);
    if (link) {
      link.classList.add('mdc-cnc-use-location', 'mdc-cnc-use-location--native');
      placeBelowInput(link, input);
      bindGeolocation(link, root, input);
      root.setAttribute(DONE, '1');
      return true;
    }

    if (root.querySelector(`.${BTN_CLASS}`)) {
      const existing = root.querySelector(`.${BTN_CLASS}`);
      placeBelowInput(existing.closest('.mdc-cnc-use-location-wrap') || existing, input);
      root.setAttribute(DONE, '1');
      return true;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BTN_CLASS;
    btn.textContent = 'Use my location';

    const wrap = document.createElement('div');
    wrap.className = 'mdc-cnc-use-location-wrap';
    wrap.appendChild(btn);

    const row = findSearchRow(input);
    (row || input).insertAdjacentElement('afterend', wrap);
    bindGeolocation(btn, root, input);
    root.setAttribute(DONE, '1');
    return true;
  }

  function init() {
    if (!document.querySelector('.product, .js-product, .cc-main-product')) return;

    const run = () => {
      let done = false;
      cncRoots().forEach((root) => {
        if (ensureLocationControl(root)) done = true;
      });
      return done;
    };

    if (run()) return;

    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      if (run() || attempts >= 20) clearInterval(timer);
    }, 500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/**
 * Same-page anchor links written as full paths (e.g. "/pages/classes#demos" from a button setting).
 * Without this the browser may reload the page (e.g. when the URL has ?preview_theme_id) and jump to the
 * target before the images above it have loaded, so it ends up in the wrong place.
 * - Clicks scroll on the current page instead of reloading.
 * - After a page load with a #hash, scroll to the target again once everything has loaded.
 * The sticky header offset comes from CSS scroll-margin-top.
 */
(() => {
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function getTarget(hash) {
    if (!hash || hash.length < 2) return null;
    try {
      return document.getElementById(decodeURIComponent(hash.slice(1)));
    } catch (e) {
      return null;
    }
  }

  document.addEventListener('click', (evt) => {
    if (evt.defaultPrevented || evt.button !== 0 || evt.metaKey || evt.ctrlKey || evt.shiftKey || evt.altKey) return;

    const link = evt.target.closest('a[href*="#"]');
    if (!link || link.target === '_blank' || (link.getAttribute('href') || '').startsWith('#')) return;

    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || url.pathname !== window.location.pathname) return;

    const target = getTarget(url.hash);
    if (!target) return;

    evt.preventDefault();
    window.history.pushState(null, '', url.hash);
    target.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  });

  window.addEventListener('load', () => {
    const target = getTarget(window.location.hash);
    if (target) target.scrollIntoView({ block: 'start' });
  });
})();

/* ---------- Chatty AI chat: keep the cart drawer and header cart count in sync ----------
   When the Chatty widget changes the cart (e.g. "Add to cart" inside the chat), refresh Canopy's cart drawer.
   Same job as the live theme's snippets/avada-customize.liquid (added by Chatty on 26 Nov 2026 for Dawn). */
window.addEventListener('chatty:cart:changed', (event) => {
  const action = event.detail && event.detail.action;
  // the theme itself changed the cart, or the shopper is leaving for checkout: nothing to refresh
  if (action === 'theme_cart_changed' || action === 'checkout') return;
  document.dispatchEvent(new CustomEvent('dispatch:cart-drawer:refresh'));
});
