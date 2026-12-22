/* Progressively fit optional desktop headings; all content works without JS. */
if (!customElements.get('rr-collection-bottom')) {
  customElements.define('rr-collection-bottom', class extends HTMLElement {
    connectedCallback() {
      this.lastWidth = -1;
      this.fitHeadings = () => {
        if (!this.isConnected) return;
        const desktop = window.matchMedia('(min-width: 990px)').matches;
        this.querySelectorAll('[data-rr-single-line]').forEach((heading) => {
          heading.style.removeProperty('font-size');
          heading.style.removeProperty('white-space');
          if (!desktop || heading.clientWidth === 0) return;
          const size = parseFloat(getComputedStyle(heading).fontSize);
          heading.style.whiteSpace = 'nowrap';
          if (heading.scrollWidth > heading.clientWidth) {
            const fitted = Math.max(16, Math.floor(size * heading.clientWidth / heading.scrollWidth));
            heading.style.fontSize = `${fitted}px`;
            // Preserve the complete heading if a single line would be unreadably small.
            if (heading.scrollWidth > heading.clientWidth) heading.style.whiteSpace = 'normal';
          }
        });
      };
      this.queueFit = () => {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(this.fitHeadings);
      };
      this.observer = new ResizeObserver((entries) => {
        const width = entries[0].contentRect.width;
        if (width !== this.lastWidth) {
          this.lastWidth = width;
          this.queueFit();
        }
      });
      this.observer.observe(this);
      document.fonts.ready.then(this.queueFit);
      this.queueFit();
    }
    disconnectedCallback() {
      this.observer?.disconnect();
      cancelAnimationFrame(this.frame);
    }
  });
}
