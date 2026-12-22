/* Productkaart (snippets/tw-product-card.liquid): "In winkelwagen" via /cart/add.js
   in plaats van een kale formulier-POST, zodat de drawer opengaat zoals op de
   productpagina (Jeroen, 31 okt 2026: vanaf een collectiepagina belandde je op /cart).
   Het kaartformulier staat niet in <product-form>, dus theme.js onderschept hem niet.
   Na het toevoegen vuurt 'tw:kaart-toegevoegd' (cancelable) op <html>; een ander
   script (tw-bm-tests.js, offer-pop-up #11) kan de afronding overnemen met
   preventDefault. Anders: drawer-stand → cart:change (theme.js opent de drawer),
   pagina-stand → /cart, precies als theme.js zelf doet. */
(function () {
  'use strict';
  var html = document.documentElement;
  var root = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
  var busy = false;
  function drawerStand() { var tv = window.themeVariables && window.themeVariables.settings; return !!tv && tv.cartType === 'drawer'; }
  function bundleSections() { var set = new Set(); html.dispatchEvent(new CustomEvent('cart:prepare-bundled-sections', { bubbles: true, detail: { sections: set } })); return Array.from(set).join(','); }
  document.addEventListener('submit', function (e) {
    var form = e.target; if (!form || form.tagName !== 'FORM' || !form.classList.contains('tw-pcard__form')) return;
    e.preventDefault(); e.stopPropagation();
    if (busy) return; busy = true;
    var knop = form.querySelector('[type="submit"]'); if (knop) knop.setAttribute('aria-busy', 'true');
    var fd = new FormData(form); fd.set('sections', bundleSections());
    html.dispatchEvent(new CustomEvent('theme:loading:start', { bubbles: true }));
    function klaar() { html.dispatchEvent(new CustomEvent('theme:loading:end', { bubbles: true })); if (knop) knop.removeAttribute('aria-busy'); busy = false; }
    fetch(root + 'cart/add.js', { method: 'POST', body: fd, headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then(function (r) { if (!r.ok) throw new Error('add'); return r.json(); })
      .then(function (json) {
        return fetch(root + 'cart.js').then(function (r) { return r.json(); }).then(function (cart) {
          cart.sections = json.sections || {};
          var items = json.items ? json.items : [json];
          klaar();
          var ev = new CustomEvent('tw:kaart-toegevoegd', { bubbles: true, cancelable: true, detail: { variant: String(fd.get('id') || ''), items: items, cart: cart, form: form } });
          if (!html.dispatchEvent(ev)) return; // een ander script rondt af (bijv. offer-pop-up)
          if (drawerStand()) {
            form.dispatchEvent(new CustomEvent('variant:add', { bubbles: true, detail: { items: items, cart: cart } }));
            html.dispatchEvent(new CustomEvent('cart:change', { bubbles: true, detail: { baseEvent: 'variant:add', cart: cart } }));
          } else { window.location.href = root + 'cart'; }
        });
      })
      .catch(function () { klaar(); window.location.href = root + 'cart'; });
  }, true);
})();
