/*
  Rogue Royalty footer menus (sections/rr-footer.liquid).
  Each menu column is a <details>. Desktop (>=768px): always open and the summary can't toggle it,
  so the columns read as plain lists. Mobile: closed by default and works as a +/- accordion.
*/
(() => {
  if (customElements.get('rr-footer-menus')) return;

  const mobileQuery = window.matchMedia('(max-width: 767px)');

  class RRFooterMenus extends HTMLElement {
    constructor() {
      super();
      this.sync = this.sync.bind(this);
      this.onClick = this.onClick.bind(this);
    }

    connectedCallback() {
      this.addEventListener('click', this.onClick);
      mobileQuery.addEventListener('change', this.sync);
      this.sync();
    }

    disconnectedCallback() {
      this.removeEventListener('click', this.onClick);
      mobileQuery.removeEventListener('change', this.sync);
    }

    sync() {
      const isMobile = mobileQuery.matches;
      this.querySelectorAll('details').forEach((details) => {
        details.open = !isMobile;
        const summary = details.querySelector('summary');
        if (!summary) return;
        // On desktop the title is a heading, not a control: take it out of the tab order.
        if (isMobile) {
          summary.removeAttribute('tabindex');
        } else {
          summary.setAttribute('tabindex', '-1');
        }
      });
    }

    onClick(event) {
      if (mobileQuery.matches) return;
      if (event.target.closest('summary')) event.preventDefault();
    }
  }

  customElements.define('rr-footer-menus', RRFooterMenus);
})();
