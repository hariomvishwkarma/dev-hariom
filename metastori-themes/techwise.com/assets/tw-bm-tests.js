/* Techweise Black Month: de winnende A/B-tests (okt 2026), native.
   Laadt alleen met de thema-schakelaar "Winnende tests actief"; welke tests
   aan staan leest het uit data-tw-bm op <html> (gezet door tw-tokens).
   - #59: de dialogen van de modelkiezer (doosinhoud, vergelijken) en de
          scrollpositie bij het wisselen van model op een lander.
   - #11: onderhoudsset-pop-up na "In winkelwagen" (niet op de TS Compact),
          borstel-upsell in de drawer, de Captain-verzekering uit de drawer.
          De server-kant (setkorting, verzending vanaf € 200, verzekering in
          de checkout) zit in de app techweise-apps en geldt voor iedereen;
          deze JS zet dus geen cart-attribuut meer.
   - #26: sluitknop van de drawer op de hoogte van de titel.
   Bron: de variant-JS van de Intelligems-tests; de drawer rendert hier
   server-side (snippets/tw-bm-borstels.liquid, line-item.liquid), dus de
   MutationObserver-opbouw van de varianten is niet meer nodig. */
(function () {
  'use strict';
  var html = document.documentElement;
  var FLAGS = (html.getAttribute('data-tw-bm') || '').split(/\s+/);
  function aan(t) { return FLAGS.indexOf(t) > -1; }
  var root = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
  var MODELS = {
    ts1: { handle: 'ts1-stoomreiniger-met-21-accessoires', product: '8436429455709', variant: '49282737733981', naam: 'TS1' },
    ts2: { handle: 'ts2-performance-stoomreiniger', product: '9858472051037', variant: '64256148930909', naam: 'TS2 Performance' },
    ts3: { handle: 'ts3-edge-stoomreiniger', product: '16167521157469', variant: '64566872310109', naam: 'TS3 Edge' },
    compact: { handle: 'ts-compact-handstoomreiniger', product: '15856252223837', variant: '63078290555229', naam: 'TS Compact' }
  };
  // Herkenning op product-id (window.__twProductId uit tw-tokens): de handle in de url is per
  // taal vertaald, waardoor de pop-up buiten het Nederlands nooit opende (11-11-2026).
  function modelKey() { var id = String(window.__twProductId || ''), p = location.pathname; for (var k in MODELS) if ((id && MODELS[k].product === id) || p.indexOf('/products/' + MODELS[k].handle) > -1) return k; return null; }
  var TAAL = (html.getAttribute('lang') || 'nl').toLowerCase().split('-')[0];
  var VALUTA = (window.Shopify && window.Shopify.currency && window.Shopify.currency.active) || 'EUR';
  function money(n) {
    n = Number(n) || 0;
    // Euro in het Nederlands blijft de vaste notatie van de test; elders de notatie van taal en valuta.
    if (VALUTA === 'EUR' && TAAL === 'nl') return '€ ' + n.toFixed(2).replace('.', ',');
    try { return new Intl.NumberFormat(html.getAttribute('lang') || 'nl', { style: 'currency', currency: VALUTA }).format(n); } catch (e) { return n.toFixed(2) + ' ' + VALUTA; }
  }
  function el(tag, cls, inner) { var e = document.createElement(tag); if (cls) e.className = cls; if (inner != null) e.innerHTML = inner; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function img(url, w) { if (!url) return ''; return url.replace(/(\?.*)?$/, '') + '?width=' + (w || 300); }
  function track(name) { try { window.igEvents = window.igEvents || []; window.igEvents.push({ event: name }); } catch (e) {} try { window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); }; window.clarity('event', name); } catch (e) {} }
  // De setproducten (prijs in de valuta van de bezoeker, beeld, voorraad) komen uit
  // sections/tw-bmo-set.liquid; /products/<handle>.js kent buiten het Nederlands alleen
  // de vertaalde handle.
  var setCache = null;
  function setData() {
    if (setCache) return setCache;
    setCache = fetch(root + '?section_id=tw-bmo-set').then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.text(); })
      .then(function (t) { var d = new DOMParser().parseFromString(t, 'text/html').querySelector('[data-tw-bmo-set]'); return JSON.parse(d.textContent); })
      .catch(function () { setCache = null; return null; });
    return setCache;
  }
  function variantOf(p, id) { if (!p || !p.varianten) return null; if (p.varianten[String(id)]) return p.varianten[String(id)]; for (var k in p.varianten) return p.varianten[k]; return null; }
  function drawerStand() { var tv = window.themeVariables && window.themeVariables.settings; return !!tv && tv.cartType === 'drawer'; }
  function bundleSections() { var set = new Set(); html.dispatchEvent(new CustomEvent('cart:prepare-bundled-sections', { bubbles: true, detail: { sections: set } })); return Array.from(set).join(','); }
  function cartMetSections(sections) { return fetch(root + 'cart.js').then(function (r) { return r.json(); }).then(function (cart) { cart.sections = sections || {}; return cart; }); }
  function afronden(cart, items, form) {
    if (drawerStand() && cart && cart.sections) {
      if (form) form.dispatchEvent(new CustomEvent('variant:add', { bubbles: true, detail: { items: items || [], cart: cart } }));
      html.dispatchEvent(new CustomEvent('cart:change', { bubbles: true, detail: { baseEvent: 'variant:add', cart: cart } }));
    } else { window.location.href = root + 'cart'; }
  }

  /* ---------- #59 modelkiezer ---------- */
  if (aan('t59')) {
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target : null; if (!t) return;
      var open = t.closest('[data-tw-bmk-open]');
      if (open) {
        e.preventDefault(); e.stopPropagation();
        var welke = open.getAttribute('data-tw-bmk-open');
        var dlg = document.querySelector('dialog[data-tw-bmk-dlg="' + welke + '"]');
        if (dlg && !dlg.open) { track(welke === 'doos' ? 'model_accessoires' : 'model_vergelijk'); dlg.showModal(); }
        return;
      }
      var sluit = t.closest('[data-tw-bmk-close]');
      if (sluit) { var d = sluit.closest('dialog'); if (d) d.close(); return; }
      var atc = t.closest('[data-tw-bmk-atc]');
      if (atc) {
        var d2 = atc.closest('dialog'); if (d2) d2.close();
        track('model_doos_atc');
        var f = document.querySelector('[data-block-id="buy_buttons"] form.shopify-product-form');
        if (f) { f.requestSubmit ? f.requestSubmit() : f.submit(); }
        return;
      }
      var dlgKlik = t.closest('dialog[data-tw-bmk-dlg]');
      if (dlgKlik && e.target === dlgKlik) dlgKlik.close();
      var rij = t.closest('.tw-bmk__rij');
      if (rij) {
        if (rij.classList.contains('tw-bmk__rij--on')) { e.preventDefault(); return; }
        track('model_rij_' + rij.getAttribute('data-tw-bmk-model'));
        if (/[?&]view=lander-/.test(location.search)) { try { sessionStorage.setItem('tw-model-pos', String(rij.closest('.tw-bmk').getBoundingClientRect().top)); } catch (x) {} }
      }
    }, true);
    // Lander: na de wissel staat de kiezer op dezelfde hoogte als ervoor.
    function herstelPositie() {
      try {
        var pos = sessionStorage.getItem('tw-model-pos'); var wrap = document.querySelector('.tw-bmk');
        if (pos === null || !wrap || !/[?&]view=lander-/.test(location.search)) return;
        sessionStorage.removeItem('tw-model-pos');
        if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
        var zet = function () { window.scrollTo(0, wrap.getBoundingClientRect().top + window.scrollY - parseFloat(pos)); };
        zet(); setTimeout(zet, 300); setTimeout(zet, 900);
      } catch (x) {}
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', herstelPositie); else herstelPositie();
  }

  /* ---------- #11 offer ---------- */
  if (aan('t11')) {
    var ONDERHOUD = {
      ontkalk: { handle: 'ontkalkingsmiddel-stoomreiniger', variant: '51715238953309' },
      droogdoek: { handle: 'witte-microvezeldoek-voor-techweise-stoomreinigers', variant: '63494691586397' },
      dweildoek: { per_model: {
        ts1: { handle: 'microvezeldoek-voor-techweise-nv286-stoomreiniger', variant: '63845226447197' },
        ts2: { handle: 'microvezeldoek-voor-techweise-nv286-stoomreiniger', variant: '63845226447197' },
        ts3: { handle: '2x-dweildoek-voor-ts3-stoomreiniger', variant: '64594770428253' },
        compact: { handle: '2x-dweildoek-voor-ts-compact-stoomreiniger', variant: '63494472728925' } } },
      // De setprijs per land komt uit sections/tw-bmo-set.liquid (gelijk aan SET.prijzen in de function
      // offer-korting); 0 = geen setprijs bekend, dan toont de pop-up de losse prijzen.
      setprijs: 0
    };
    // Teksten per taal (lang op <html>); onbekende taal = Engels. Het Nederlands is de tekst van de test.
    var TEKSTEN = {
      "nl": {
        "popup_toegevoegd": "{naam} zit in je winkelwagen",
        "popup_kop": "Vergeet het onderhoud niet",
        "popup_tekst": "Een stoomreiniger moet <strong>elke maand ontkalkt</strong> worden, en dweildoeken en de droogdoek zijn na een paar weken <strong>toe aan een wissel</strong>.<br><br>Met deze set heb je het onderhoud voor de <strong>eerste 6 maanden</strong> in huis.",
        "popup_bespaart": "Je bespaart {bedrag}",
        "popup_nee": "Nee, verder zonder",
        "popup_ja": "Voeg de 6-maanden-set toe",
        "drawer_toegevoegd": "Toegevoegd",
        "ontkalk": "Ontkalkingsmiddel",
        "dweildoek": "2 extra dweildoeken",
        "droogdoek": "Extra witte droogdoek"
      },
      "en": {
        "popup_toegevoegd": "{naam} is in your cart",
        "popup_kop": "Don't forget the maintenance",
        "popup_tekst": "A steam cleaner needs to be <strong>descaled every month</strong>, and the mop pads and drying cloth are <strong>due for replacement</strong> after a few weeks.<br><br>With this set you have the maintenance for the <strong>first 6 months</strong> covered.",
        "popup_bespaart": "You save {bedrag}",
        "popup_nee": "No thanks, continue without",
        "popup_ja": "Add the 6-month set",
        "drawer_toegevoegd": "Added",
        "ontkalk": "Descaler",
        "dweildoek": "2 extra mop pads",
        "droogdoek": "Extra white drying cloth"
      },
      "de": {
        "popup_toegevoegd": "{naam} liegt in deinem Warenkorb",
        "popup_kop": "Vergiss die Pflege nicht",
        "popup_tekst": "Ein Dampfreiniger muss <strong>jeden Monat entkalkt</strong> werden, und Wischtücher und das Trockentuch sind nach ein paar Wochen <strong>reif für einen Wechsel</strong>.<br><br>Mit diesem Set hast du die Pflege für die <strong>ersten 6 Monate</strong> im Haus.",
        "popup_bespaart": "Du sparst {bedrag}",
        "popup_nee": "Nein, weiter ohne",
        "popup_ja": "6-Monats-Set hinzufügen",
        "drawer_toegevoegd": "Hinzugefügt",
        "ontkalk": "Entkalker",
        "dweildoek": "2 zusätzliche Wischtücher",
        "droogdoek": "Zusätzliches weißes Trockentuch"
      },
      "fr": {
        "popup_toegevoegd": "{naam} est dans votre panier",
        "popup_kop": "N'oubliez pas l'entretien",
        "popup_tekst": "Un nettoyeur vapeur doit être <strong>détartré chaque mois</strong>, et les lingettes et le chiffon de séchage sont <strong>à remplacer</strong> après quelques semaines.<br><br>Avec ce kit, vous avez l'entretien des <strong>6 premiers mois</strong> à la maison.",
        "popup_bespaart": "Vous économisez {bedrag}",
        "popup_nee": "Non, continuer sans",
        "popup_ja": "Ajouter le kit 6 mois",
        "drawer_toegevoegd": "Ajouté",
        "ontkalk": "Détartrant",
        "dweildoek": "2 lingettes supplémentaires",
        "droogdoek": "Chiffon de séchage blanc supplémentaire"
      },
      "it": {
        "popup_toegevoegd": "{naam} è nel tuo carrello",
        "popup_kop": "Non dimenticare la manutenzione",
        "popup_tekst": "Un pulitore a vapore va <strong>decalcificato ogni mese</strong>, e i panni per pavimenti e il panno asciutto sono <strong>da sostituire</strong> dopo qualche settimana.<br><br>Con questo set hai in casa la manutenzione per i <strong>primi 6 mesi</strong>.",
        "popup_bespaart": "Risparmi {bedrag}",
        "popup_nee": "No, continua senza",
        "popup_ja": "Aggiungi il set da 6 mesi",
        "drawer_toegevoegd": "Aggiunto",
        "ontkalk": "Decalcificante",
        "dweildoek": "2 panni extra per pavimenti",
        "droogdoek": "Panno asciutto bianco extra"
      },
      "da": {
        "popup_toegevoegd": "{naam} ligger i din kurv",
        "popup_kop": "Glem ikke vedligeholdelsen",
        "popup_tekst": "En damprenser skal <strong>afkalkes hver måned</strong>, og moppeklude og tørrekluden skal <strong>udskiftes</strong> efter et par uger.<br><br>Med dette sæt har du vedligeholdelsen til de <strong>første 6 måneder</strong> derhjemme.",
        "popup_bespaart": "Du sparer {bedrag}",
        "popup_nee": "Nej tak, fortsæt uden",
        "popup_ja": "Tilføj 6-måneders-sættet",
        "drawer_toegevoegd": "Tilføjet",
        "ontkalk": "Afkalkningsmiddel",
        "dweildoek": "2 ekstra moppeklude",
        "droogdoek": "Ekstra hvid tørreklud"
      },
      "sv": {
        "popup_toegevoegd": "{naam} ligger i din varukorg",
        "popup_kop": "Glöm inte underhållet",
        "popup_tekst": "En ångtvätt behöver <strong>avkalkas varje månad</strong>, och moppdukarna och torkduken behöver <strong>bytas</strong> efter några veckor.<br><br>Med det här setet har du underhållet för de <strong>första 6 månaderna</strong> hemma.",
        "popup_bespaart": "Du sparar {bedrag}",
        "popup_nee": "Nej tack, fortsätt utan",
        "popup_ja": "Lägg till 6-månaderssetet",
        "drawer_toegevoegd": "Tillagd",
        "ontkalk": "Avkalkningsmedel",
        "dweildoek": "2 extra moppdukar",
        "droogdoek": "Extra vit torkduk"
      },
      "es": {
        "popup_toegevoegd": "{naam} está en tu carrito",
        "popup_kop": "No olvides el mantenimiento",
        "popup_tekst": "Una vaporeta debe <strong>descalcificarse cada mes</strong>, y las mopas y el paño de secado hay que <strong>cambiarlos</strong> al cabo de unas semanas.<br><br>Con este set tienes en casa el mantenimiento de los <strong>primeros 6 meses</strong>.",
        "popup_bespaart": "Ahorras {bedrag}",
        "popup_nee": "No, seguir sin él",
        "popup_ja": "Añadir el set de 6 meses",
        "drawer_toegevoegd": "Añadido",
        "ontkalk": "Descalcificador",
        "dweildoek": "2 mopas extra",
        "droogdoek": "Paño de secado blanco extra"
      },
      "fi": {
        "popup_toegevoegd": "{naam} on ostoskorissasi",
        "popup_kop": "Älä unohda huoltoa",
        "popup_tekst": "Höyrypesurista on <strong>poistettava kalkki kuukausittain</strong>, ja moppiliinat ja kuivausliina on <strong>vaihdettava</strong> muutaman viikon välein.<br><br>Tällä setillä sinulla on <strong>ensimmäisen 6 kuukauden</strong> huoltotarvikkeet kotona.",
        "popup_bespaart": "Säästät {bedrag}",
        "popup_nee": "Ei kiitos, jatka ilman",
        "popup_ja": "Lisää 6 kuukauden setti",
        "drawer_toegevoegd": "Lisätty",
        "ontkalk": "Kalkinpoistoaine",
        "dweildoek": "2 ylimääräistä moppiliinaa",
        "droogdoek": "Ylimääräinen valkoinen kuivausliina"
      }
    };
    var COPY = TEKSTEN[TAAL] || TEKSTEN.en;
    try { sessionStorage.setItem('tw-ab1-shown', '1'); } catch (e) {}
    function ouderKey(cart, voorkeur) { var items = (cart && cart.items) || [], vs = (voorkeur ? [voorkeur] : []).concat([MODELS.ts3.variant, MODELS.ts2.variant, MODELS.ts1.variant, MODELS.compact.variant]); for (var n = 0; n < vs.length; n++) for (var i = 0; i < items.length; i++) if (String(items[i].variant_id) === vs[n] && !items[i].parent_relationship) return items[i].key; return null; }
    function genest(item, key) { if (key) item.parent_line_key = key; return item; }
    function setVoor(key) {
      var d = ONDERHOUD.dweildoek.per_model[key] || ONDERHOUD.dweildoek.per_model.ts2;
      return [{ handle: ONDERHOUD.ontkalk.handle, variant: ONDERHOUD.ontkalk.variant, titel: COPY.ontkalk },
              { handle: d.handle, variant: d.variant, titel: COPY.dweildoek },
              { handle: ONDERHOUD.droogdoek.handle, variant: ONDERHOUD.droogdoek.variant, titel: COPY.droogdoek }];
    }
    var dlg = null, laatsteForm = null, busy = false, cartNa = null;
    function maakDialoog(key, cart) {
      if (dlg) dlg.remove();
      dlg = el('dialog', 'tw-bmo__dlg'); dlg.setAttribute('aria-labelledby', 'tw-bmo-dlgkop');
      var set = setVoor(key), m = MODELS[key];
      var h = '<p class="tw-bmo__toegevoegd">✓ ' + esc(COPY.popup_toegevoegd.replace('{naam}', m.naam)) + '</p>';
      h += '<h2 class="tw-bmo__dlgkop" id="tw-bmo-dlgkop">' + esc(COPY.popup_kop) + '</h2><p class="tw-bmo__dlgtekst">' + COPY.popup_tekst + '</p>';
      h += '<div class="tw-bmo__tiles">' + set.map(function (s) { return '<div class="tw-bmo__tile" data-handle="' + esc(s.handle) + '"><img alt=""><div><strong>' + esc(s.titel) + '</strong></div><em data-tw-tileprijs></em></div>'; }).join('') + '</div>';
      h += '<div class="tw-bmo__prijsrij"><span class="tw-bmo__setprijs" data-tw-setprijs></span><span class="tw-bmo__bespaart" data-tw-bespaart></span></div>';
      h += '<div class="tw-bmo__ctas"><button type="button" class="tw-bmo__cta tw-bmo__cta--nee" data-tw-nee>' + esc(COPY.popup_nee) + '</button><button type="button" class="tw-bmo__cta tw-bmo__cta--ja" data-tw-ja>' + esc(COPY.popup_ja) + '</button></div>';
      dlg.innerHTML = h; document.body.appendChild(dlg);
      var afgerond = false;
      function sluitVerder() { if (afgerond) return; afgerond = true; try { dlg.close(); } catch (e) {} afronden(cartNa, [], laatsteForm); }
      setData().then(function (data) {
        var los = 0, tiles = dlg.querySelectorAll('.tw-bmo__tile');
        if (data && data.valuta) VALUTA = data.valuta;
        var setprijs = data && data.setprijs > 0 ? data.setprijs / 100 : ONDERHOUD.setprijs;
        var ps = set.map(function (s) { return data && data.producten ? data.producten[s.handle] : null; });
        ps.forEach(function (p, i) { var v = variantOf(p, set[i].variant);
          if (!p || !v || !v.beschikbaar) { set[i].weg = true; tiles[i].style.display = 'none'; return; }
          los += v.prijs / 100; var t = tiles[i].querySelector('img'); if (t && p.beeld) t.src = p.beeld; var pe = tiles[i].querySelector('[data-tw-tileprijs]'); if (pe) pe.textContent = money(v.prijs / 100); });
        set = set.filter(function (x) { return !x.weg; });
        if (!set.length) { sluitVerder(); return; }
        var pr = dlg.querySelector('[data-tw-setprijs]'), bs = dlg.querySelector('[data-tw-bespaart]');
        // Set niet compleet (bv. dweildoeken uitverkocht): de server geeft dan ook geen setprijs.
        // Geen setprijs voor dit land: losse prijzen zonder besparing (de server geeft dan ook geen korting).
        if (set.length === 3 && setprijs > 0 && los > setprijs) { pr.innerHTML = money(setprijs) + '<s>' + money(los) + '</s>'; bs.textContent = COPY.popup_bespaart.replace('{bedrag}', money(los - setprijs)); }
        else { pr.textContent = money(los); bs.textContent = ''; }
      });
      dlg.querySelector('[data-tw-nee]').addEventListener('click', function () { track('offer_popup_nee'); sluitVerder(); });
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); sluitVerder(); });
      dlg.addEventListener('click', function (e) { if (e.target === dlg) sluitVerder(); });
      dlg.querySelector('[data-tw-ja]').addEventListener('click', function () {
        if (busy) return; busy = true; var knop = this; knop.setAttribute('aria-busy', 'true'); track('offer_set_toegevoegd');
        var ok = ouderKey(cartNa, MODELS[key].variant);
        var fd = { items: set.map(function (s) { return genest({ id: Number(s.variant), quantity: 1 }, ok); }), sections: bundleSections() };
        fetch(root + 'cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: JSON.stringify(fd) })
          .then(function (r) { if (!r.ok) throw new Error('add'); return r.json(); })
          .then(function (json) { return cartMetSections(json.sections || null); })
          .then(function (cart) { busy = false; cartNa = cart; afgerond = true; try { dlg.close(); } catch (e) {} afronden(cart, cart.items ? cart.items.slice(0, 3) : [], laatsteForm); })
          .catch(function () { busy = false; knop.removeAttribute('aria-busy'); sluitVerder(); });
      });
      return dlg;
    }
    function onSubmit(e) {
      var form = e.target; if (!form || form.tagName !== 'FORM') return;
      if (!/\/cart\/add/.test(form.getAttribute('action') || '')) return;
      if (!form.closest('product-form') || form.closest('#cart-drawer')) return;
      var key = modelKey(); if (!key || key === 'compact') return; // Compact: PDP ongewijzigd, geen pop-up
      var fd = new FormData(form); if (String(fd.get('id') || '') !== MODELS[key].variant) return;
      if (busy) { e.preventDefault(); return; }
      e.preventDefault(); e.stopPropagation(); busy = true; laatsteForm = form;
      var knoppen = form.querySelectorAll('[type="submit"]'); knoppen.forEach(function (b) { b.setAttribute('aria-busy', 'true'); });
      fd.set('sections', bundleSections());
      html.dispatchEvent(new CustomEvent('theme:loading:start', { bubbles: true }));
      fetch(root + 'cart/add.js', { method: 'POST', body: fd, headers: { 'X-Requested-With': 'XMLHttpRequest' } })
        .then(function (r) { if (!r.ok) throw new Error('add'); return r.json(); })
        .then(function (json) { return cartMetSections(json.sections || null); })
        .then(function (cart) {
          html.dispatchEvent(new CustomEvent('theme:loading:end', { bubbles: true }));
          knoppen.forEach(function (b) { b.removeAttribute('aria-busy'); }); busy = false; cartNa = cart;
          var set = setVoor(key); var alles = set.every(function (s) { return (cart.items || []).some(function (i) { return String(i.variant_id) === s.variant; }); });
          if (alles) { afronden(cart, [], form); return; }
          track('offer_popup_getoond'); maakDialoog(key, cart).showModal();
        })
        .catch(function () {
          html.dispatchEvent(new CustomEvent('theme:loading:end', { bubbles: true }));
          knoppen.forEach(function (b) { b.removeAttribute('aria-busy'); }); busy = false;
          document.removeEventListener('submit', onSubmit, true); form.requestSubmit ? form.requestSubmit() : form.submit();
        });
    }
    document.addEventListener('submit', onSubmit, true);
    // Ook vanaf een productkaart (collectie, zoeken; assets/tw-kaart-toevoegen.js): is het
    // toegevoegde product een apparaat (niet de Compact), dan dezelfde pop-up als op de PDP.
    html.addEventListener('tw:kaart-toegevoegd', function (e) {
      var d = e.detail || {}; var key = null;
      for (var k in MODELS) if (MODELS[k].variant === String(d.variant)) key = k;
      if (!key || key === 'compact' || busy) return;
      var set = setVoor(key); var alles = set.every(function (s) { return (d.cart.items || []).some(function (i) { return String(i.variant_id) === s.variant; }); });
      if (alles) return;
      e.preventDefault(); cartNa = d.cart; laatsteForm = d.form || null;
      track('offer_popup_getoond'); maakDialoog(key, d.cart).showModal();
    });

    // Borstel-upsell in de drawer: stepper en "Toevoegen" (markup uit tw-bm-borstels.liquid).
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target : null; if (!t) return;
      var rij = t.closest('[data-tw-bmo-rij]'); if (!rij) return;
      var teller = rij.querySelector('[data-tw-bmo-aantal]');
      if (t.closest('[data-tw-bmo-plus]')) { teller.textContent = Math.min((parseInt(teller.textContent, 10) || 1) + 1, 9); return; }
      if (t.closest('[data-tw-bmo-min]')) { teller.textContent = Math.max((parseInt(teller.textContent, 10) || 1) - 1, 1); return; }
      var knop = t.closest('[data-tw-bmo-toevoegen]'); if (!knop || knop.disabled) return;
      knop.disabled = true; track('offer_borstel_toevoegen');
      fetch(root + 'cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: JSON.stringify({ items: [{ id: Number(rij.getAttribute('data-variant')), quantity: parseInt(teller.textContent, 10) || 1 }], sections: bundleSections() }) })
        .then(function (r) { if (!r.ok) throw new Error('add'); return r.json(); }).then(function (json) { return cartMetSections(json.sections || null); })
        .then(function (cart) { knop.textContent = '✓ ' + COPY.drawer_toegevoegd; knop.classList.add('tw-bmo__rijknop--klaar'); html.dispatchEvent(new CustomEvent('cart:change', { bubbles: true, detail: { baseEvent: 'line-item:change', cart: cart } })); })
        .catch(function () { knop.disabled = false; });
    });

    // S&D-aanraders in de drawer (snippets/product-cross-sell.liquid met stepper: true): aantal-stepper
    // voor de hidden input quantity; de native product-form stuurt de form zelf naar add.js.
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target : null; if (!t) return;
      var st = t.closest('[data-tw-xs-stepper]'); if (!st) return;
      var form = st.closest('form'), input = form && form.querySelector('[data-tw-xs-quantity]'), teller = st.querySelector('[data-tw-xs-aantal]');
      if (!input || !teller) return;
      var n = parseInt(teller.textContent, 10) || 1;
      if (t.closest('[data-tw-xs-plus]')) n = Math.min(n + 1, 9);
      else if (t.closest('[data-tw-xs-min]')) n = Math.max(n - 1, 1);
      teller.textContent = n; input.value = n;
    });

    // Captain-verzekering in de drawer: de app injecteert zijn widget zelf; markeer het blok, de CSS verbergt het.
    function verzekeringWeg(d) {
      var leafs = Array.prototype.filter.call(d.querySelectorAll('*'), function (x) { return x.children.length === 0 && /Verzeker je bestelling/.test(x.textContent || ''); });
      leafs.forEach(function (leaf) {
        var heeftKnop = function (x) { return !!(x && x.querySelector('button[name="checkout"],[href*="checkout"],[class*="checkout"]')); };
        var kand = leaf;
        while (kand.parentElement && kand.parentElement !== d && !heeftKnop(kand.parentElement)) kand = kand.parentElement;
        if (kand === d || heeftKnop(kand)) kand = leaf.parentElement;
        kand.setAttribute('data-tw-bmo-verzekering', '1');
      });
    }
    function drawer() {
      var d = document.querySelector('#cart-drawer'); if (!d) return false;
      if (!d.getAttribute('data-tw-bmo-obs')) { d.setAttribute('data-tw-bmo-obs', '1'); new MutationObserver(function () { verzekeringWeg(d); }).observe(d, { childList: true, subtree: true }); }
      verzekeringWeg(d); return true;
    }
    var pogingen = 0; function nogEens() { if (drawer() || ++pogingen > 60) return; setTimeout(nogEens, 250); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', nogEens); else nogEens();
  }

  /* ---------- #26 compacte drawer: sluitknop op de hoogte van de titel ---------- */
  if (aan('t26')) {
    function sluitknop(d) {
      try {
        var t = d.querySelector('.cart-drawer__title'); var sr = d.shadowRoot; var cb = sr && sr.querySelector('[part=close-button]');
        if (!t || !cb || !d.hasAttribute('open')) return;
        var tr = t.getBoundingClientRect(), c = cb.getBoundingClientRect(); if (!tr.height || !c.height) return;
        var cur = parseFloat(getComputedStyle(cb).top) || 0;
        var nieuw = Math.round(cur + (tr.top + tr.height / 2) - (c.top + c.height / 2));
        if (Math.abs(nieuw - cur) > 1 || !d.hasAttribute('data-tw-bmc-close')) { d.style.setProperty('--mk-close-top', nieuw + 'px'); d.setAttribute('data-tw-bmc-close', '1'); }
      } catch (e) {}
    }
    function koppel() {
      var d = document.querySelector('cart-drawer#cart-drawer'); if (!d) return false;
      if (d.hasAttribute('data-tw-bmc-v')) return true;
      d.setAttribute('data-tw-bmc-v', '1');
      new MutationObserver(function () { setTimeout(function () { sluitknop(d); }, 80); setTimeout(function () { sluitknop(d); }, 450); }).observe(d, { attributes: true, attributeFilter: ['open'] });
      window.addEventListener('resize', function () { sluitknop(d); });
      sluitknop(d); return true;
    }
    var p26 = 0; function nogEens26() { if (koppel() || ++p26 > 60) return; setTimeout(nogEens26, 250); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', nogEens26); else nogEens26();
  }
})();
