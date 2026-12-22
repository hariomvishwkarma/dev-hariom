/* Choose text columns by height; each row shares all available width. */
if (!customElements.get('rr-collar-story')) {
  customElements.define('rr-collar-story', class extends HTMLElement {
    connectedCallback() {
      this.lastWidth = -1;
      this.queueLayout = () => {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => this.layoutText());
      };
      this.resizeObserver = new ResizeObserver(([entry]) => {
        if (entry.contentRect.width !== this.lastWidth) {
          this.lastWidth = entry.contentRect.width;
          this.queueLayout();
        }
      });
      this.resizeObserver.observe(this);
      this.contentObserver = new MutationObserver(this.queueLayout);
      this.contentObserver.observe(this, { childList: true, characterData: true, subtree: true });
      document.fonts.ready.then(this.queueLayout);
      document.fonts.addEventListener('loadingdone', this.queueLayout);
      this.queueLayout();
    }

    layoutText() {
      if (!this.isConnected || this.clientWidth === 0) return;
      const targetHeight = Math.max(240, Math.min(800, Number(this.dataset.columnHeight) || 420));
      const grids = this.querySelectorAll('.rr-collar-story__content-grid, .rr-collar-story__features');

      // Process outer rows first so nested rows are measured at their final width.
      grids.forEach((grid) => {
        const cards = grid.querySelectorAll(':scope > .rr-collar-story__feature');
        const style = getComputedStyle(grid);
        const maxColumns = Math.max(1, Math.min(3, Number(style.getPropertyValue('--rr-layout-columns')) || 1));
        cards.forEach((card) => {
          card.style.setProperty('--rr-flow-columns', 1);
          card.classList.remove('rr-collar-story__feature--flow');
        });
        grid.classList.add('rr-collar-story__flow-measuring');
        try {
          cards.forEach((card) => {
            const body = card.querySelector(':scope > .rr-collar-story__richtext');
            if (!body || card.querySelector('.rr-collar-story__media') || card.classList.contains('rr-collar-story__feature--image')) return;
            card.classList.add('rr-collar-story__feature--flow');
            card.style.setProperty('--rr-flow-gap', style.columnGap);

            // Include the heading in the target height. At three columns,
            // exceptionally long copy can grow taller without hiding any text.
            for (let columns = 1; columns <= maxColumns; columns += 1) {
              card.style.setProperty('--rr-flow-columns', columns);
              if (card.getBoundingClientRect().height <= targetHeight) break;
            }
          });
        } finally {
          // A lone card fills the row; two short cards become equal halves.
          grid.classList.remove('rr-collar-story__flow-measuring');
        }
      });
    }

    disconnectedCallback() {
      this.resizeObserver?.disconnect();
      this.contentObserver?.disconnect();
      document.fonts.removeEventListener('loadingdone', this.queueLayout);
      cancelAnimationFrame(this.frame);
    }
  });
}
