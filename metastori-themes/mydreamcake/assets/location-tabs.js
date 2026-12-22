/**
 * Location tabs for the Featured collection section ("Location tabs" setting).
 * Each product <li> has data-location (set in Liquid from the product title);
 * clicking a tab shows only the products for that location ("all" shows everything).
 */
if (!customElements.get('location-tabs')) {
  class LocationTabs extends HTMLElement {
    connectedCallback() {
      this.grid = document.getElementById(this.dataset.grid);
      this.emptyMessage = document.getElementById(`${this.dataset.grid}-empty`);
      this.buttons = Array.from(this.querySelectorAll('[data-location]'));
      if (!this.grid || !this.buttons.length) return;

      this.addEventListener('click', (evt) => {
        const button = evt.target.closest('[data-location]');
        if (button) this.select(button);
      });
    }

    /**
     * Activates a tab and filters the product grid.
     * @param {HTMLElement} activeButton - Clicked tab button.
     */
    select(activeButton) {
      const { location } = activeButton.dataset;

      this.buttons.forEach((button) => {
        const isActive = button === activeButton;
        button.setAttribute('aria-pressed', String(isActive));
        button.classList.toggle('btn--primary', isActive);
        button.classList.toggle('btn--secondary', !isActive);
      });

      let visibleCount = 0;
      Array.from(this.grid.children).forEach((item) => {
        const show = location === 'all' || item.dataset.location === location;
        item.hidden = !show;
        if (show) visibleCount += 1;
      });

      if (this.emptyMessage) this.emptyMessage.hidden = visibleCount > 0;
    }
  }

  customElements.define('location-tabs', LocationTabs);
}
