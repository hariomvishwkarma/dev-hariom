/**
 * Rex CNC layer – ported from the live theme's sections/main-cart-footer.liquid (migration checklist #29).
 * Loaded on the cart page only (sections/main-cart.liquid). Styles: assets/custom.css ("Rex CNC").
 *
 * 1. Loading state while the Rex Click & Collect app updates its results: dims the cart summary,
 *    shows a spinner and an "Updating…" label (min 0.5s, fail-safe 8s).
 * 2. Store results: the whole store card selects its radio; the selected card gets .is-selected.
 *
 * It only acts when the app renders #rex-cnc-container / #rex-cnc-results; otherwise it does nothing.
 * Canopy change: the loading overlay sits on .cart__summary (Dawn used .cart__blocks).
 */
(function () {
  var observer = null;
  var pollTimer = null;
  var failSafeTimer = null;
  var minVisibleTimer = null;
  var loadingStartedAt = 0;
  var lastResultsHTML = '';

  function getAppContainer() {
    return document.querySelector('#rex-cnc-container');
  }

  function getResults() {
    return document.querySelector('#rex-cnc-results');
  }

  function getVisualHost() {
    var app = getAppContainer();
    if (!app) return null;
    return app.closest('.cart__summary, .cart__blocks') || app.parentElement;
  }

  function getActionButton(target) {
    return target.closest('#rex-cnc-delivery, #rex-cnc-pickup, #rex-cnc-searchbutton');
  }

  function ensureLoadingLabel() {
    var host = getVisualHost();
    if (!host) return;

    var label = host.querySelector('.rex-cnc-loading-label');
    if (!label) {
      label = document.createElement('div');
      label.className = 'rex-cnc-loading-label';
      label.textContent = 'Updating…';
      host.appendChild(label);
    }
  }

  function removeLoadingLabel() {
    var host = getVisualHost();
    if (!host) return;

    var label = host.querySelector('.rex-cnc-loading-label');
    if (label) label.remove();
  }

  function showLoading() {
    var host = getVisualHost();
    if (!host) return;

    loadingStartedAt = Date.now();
    host.classList.add('rex-cnc-loading');
    ensureLoadingLabel();

    clearTimeout(failSafeTimer);
    failSafeTimer = setTimeout(function () {
      hideLoading(true);
    }, 8000);
  }

  function hideLoading(force) {
    var host = getVisualHost();
    if (!host) return;

    clearTimeout(failSafeTimer);
    clearTimeout(minVisibleTimer);

    var elapsed = Date.now() - loadingStartedAt;
    var minVisible = 500;

    if (!force && elapsed < minVisible) {
      minVisibleTimer = setTimeout(function () {
        hideLoading(true);
      }, minVisible - elapsed);
      return;
    }

    host.classList.remove('rex-cnc-loading');
    removeLoadingLabel();

    var results = getResults();
    if (results) {
      lastResultsHTML = results.innerHTML;
    }
  }

  function startLoading() {
    var results = getResults();
    if (results) {
      lastResultsHTML = results.innerHTML;
    } else {
      lastResultsHTML = '';
    }

    showLoading();
  }

  function hasMeaningfulResultsContent(results) {
    if (!results) return false;

    var html = results.innerHTML.replace(/\s+/g, '').trim();
    var text = (results.textContent || '').replace(/\s+/g, ' ').trim();

    if (!html) return false;

    /* common successful render indicators */
    if (results.querySelector('.rex-cnc-outlet')) return true;
    if (results.querySelector('[class*="outlet"]')) return true;
    if (results.querySelector('input[type="radio"]')) return true;
    if (results.children.length > 0 && text.length > 0) return true;

    return false;
  }

  function handleResultsChange() {
    var results = getResults();
    if (!results) return;

    var currentHTML = results.innerHTML;

    /* only react if something actually changed */
    if (currentHTML === lastResultsHTML) return;

    lastResultsHTML = currentHTML;

    if (hasMeaningfulResultsContent(results)) {
      /* small settle delay so user sees content before loader disappears */
      setTimeout(function () {
        if (hasMeaningfulResultsContent(getResults())) {
          hideLoading(false);
        }
      }, 250);
    }
  }

  function bindObserver() {
    var app = getAppContainer();
    if (!app) return;

    if (observer) observer.disconnect();

    observer = new MutationObserver(function () {
      handleResultsChange();
    });

    observer.observe(app, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    });
  }

  function bindEvents() {
    document.addEventListener('pointerdown', function (e) {
      if (getActionButton(e.target)) {
        startLoading();
      }
    }, true);

    document.addEventListener('click', function (e) {
      if (getActionButton(e.target)) {
        startLoading();
      }
    }, true);
  }

  function startPollingFallback() {
    clearInterval(pollTimer);
    pollTimer = setInterval(function () {
      handleResultsChange();
    }, 200);
  }

  function init() {
    bindObserver();
    bindEvents();
    startPollingFallback();

    var results = getResults();
    if (results) {
      lastResultsHTML = results.innerHTML;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

(function () {
  function syncSelectedState(scope) {
    var root = scope || document;

    root.querySelectorAll('#rex-cnc-results .rex-cnc-outlet').forEach(function (outlet) {
      var radio = outlet.querySelector('.rex-cnc-outlet-radio');
      outlet.classList.toggle('is-selected', !!(radio && radio.checked));
    });
  }

  function selectOutlet(outlet) {
    if (!outlet) return;

    var radio = outlet.querySelector('.rex-cnc-outlet-radio');
    if (!radio || radio.disabled) return;

    if (!radio.checked) {
      radio.checked = true;
      radio.dispatchEvent(new Event('input', { bubbles: true }));
      radio.dispatchEvent(new Event('change', { bubbles: true }));
      radio.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }

    syncSelectedState(document);
  }

  document.addEventListener('click', function (e) {
    var outlet = e.target.closest('#rex-cnc-results .rex-cnc-outlet');
    if (!outlet) return;

    var clickedInteractive = e.target.closest('input, button, a, label, select, textarea');

    /* let native radio clicks behave normally */
    if (e.target.matches('#rex-cnc-results .rex-cnc-outlet-radio')) {
      setTimeout(function () {
        syncSelectedState(document);
      }, 0);
      return;
    }

    /* if another interactive control appears in the card later, don't hijack it */
    if (clickedInteractive) return;

    e.preventDefault();
    selectOutlet(outlet);
  }, true);

  document.addEventListener('change', function (e) {
    if (e.target.matches('#rex-cnc-results .rex-cnc-outlet-radio')) {
      syncSelectedState(document);
    }
  }, true);

  var observer = new MutationObserver(function () {
    syncSelectedState(document);
  });

  function init() {
    syncSelectedState(document);

    var app = document.querySelector('#rex-cnc-container');
    if (app) {
      observer.observe(app, {
        childList: true,
        subtree: true
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
