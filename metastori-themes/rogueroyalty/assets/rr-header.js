/*
  Rogue Royalty header (stacked layout).

  1. Scroll direction. The theme already makes the header fixed once the page has scrolled past it
     (body.has-scrolled). This adds body.rr-header-up while the page is moving up and removes it while
     it moves down. With "Sticky header shows: Only when scrolling up" (.site-header--hide-on-scroll)
     rr-header.css keeps the fixed header out of view unless that class is there; with "Always" the
     class is simply unused.

  2. Stuck hover state. Opening a drawer (mouse on the menu button) puts the header in the theme's
     hover state (.site-header--hovered: dark text, white bar). The theme clears it on mouse-leave,
     cart close or search close, but not when the menu drawer closes, and never while the page is
     scrolled. Back at the top of the homepage that left the menu text dark on the transparent
     header. So whenever the header is at the top (not sticky), no drawer or search is open and the
     pointer/focus isn't on the header, a mouse-leave is sent to the header and the theme's own
     handler resets it. Checked after every drawer change, scroll and header class change.
*/
(() => {
  const body = document.body;
  const DRAWERS = ['js-drawer-open', 'js-drawer-open-cart', 'js-quick-view-visible', 'js-quick-view-from-cart'];
  const drawerOpen = () => DRAWERS.some((name) => body.classList.contains(name));

  // 2. Stuck hover state (used by 1 and below) ----------------------------------------------------
  const getHeader = () => document.querySelector('header-component.site-header:not(.js__header__clone)');

  const resetHover = () => {
    const header = getHeader();
    if (!header || !header.classList.contains('site-header--hovered')) return;
    if (body.classList.contains('has-scrolled') || body.classList.contains('search-opened') || drawerOpen()) return;
    if (header.matches(':hover') || header.matches(':focus-within')) return;
    const wrapper = header.querySelector('[data-wrapper]');
    if (wrapper) wrapper.dispatchEvent(new Event('mouseleave'));
  };

  // 1. Scroll direction ---------------------------------------------------------------------------
  const MIN_TRAVEL = 8; // px the page must move before the direction counts (ignores jitter)
  let lastY = window.scrollY;
  let ticking = false;

  const update = () => {
    ticking = false;
    resetHover();
    const y = Math.max(window.scrollY, 0);
    const travel = y - lastY;

    // While a drawer or the search is open the header stays as it is.
    if (Math.abs(travel) < MIN_TRAVEL || drawerOpen() || body.classList.contains('search-opened')) return;

    body.classList.toggle('rr-header-up', travel < 0);
    lastY = y;
  };

  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    },
    {passive: true}
  );

  // 2. ...after a drawer closes, the page returns to the top, or the header turns transparent again.
  const scheduleReset = () => requestAnimationFrame(resetHover);
  new MutationObserver(scheduleReset).observe(body, {attributes: true, attributeFilter: ['class']});

  const header = getHeader();
  if (header) new MutationObserver(scheduleReset).observe(header, {attributes: true, attributeFilter: ['class']});
})();
