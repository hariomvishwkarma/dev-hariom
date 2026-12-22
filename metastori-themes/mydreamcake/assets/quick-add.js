/* global SideDrawer */

if (!customElements.get('quick-add-drawer')) {
  class QuickAddDrawer extends SideDrawer {
    constructor() {
      super();
      this.content = this.querySelector('.js-product-details');
      this.footer = this.querySelector('.drawer__footer');
      this.footerContent = this.querySelector('.js-footer-content');
      this.notification = this.querySelector('.js-added-to-cart');
      this.backBtn = this.querySelector('.drawer__back-btn');
      this.openCartDrawerLinks = this.querySelectorAll('.js-open-cart-drawer');
      this.cartDrawer = document.querySelector('cart-drawer');
      this.fetch = null;
      this.fetchedUrls = [];
      this.quickAddButtonMouseEnterHandler = this.handleQuickAddButtonMouseEnter.bind(this);
      this.documentClickHandler = this.handleDocumentClick.bind(this);

      this.installUploaderyXhrFix();
      document.addEventListener('click', this.documentClickHandler);
      this.addEventListener('on:variant:change', this.handleVariantChange.bind(this));

      this.openCartDrawerLinks.forEach((link) => {
        link.addEventListener('click', this.handleOpenCartClick.bind(this));
      });

      if (theme.device.hasHover && theme.mediaMatches.md) {
        document.querySelectorAll('.js-quick-add').forEach((button) => {
          this.bindQuickAddButtonMouseEnter(button);
        });

        if ('MutationObserver' in window) {
          this.observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
              // Add event listener to new buttons
              mutation.addedNodes.forEach((node) => {
                if (node.nodeType === Node.ELEMENT_NODE) {
                  node.querySelectorAll('.js-quick-add').forEach((button) => {
                    this.bindQuickAddButtonMouseEnter(button);
                  });
                }
              });

              // Remove event listener from removed buttons
              mutation.removedNodes.forEach((node) => {
                if (node.nodeType === Node.ELEMENT_NODE) {
                  node.querySelectorAll('.js-quick-add').forEach((button) => {
                    button.removeEventListener('mouseenter', this.quickAddButtonMouseEnterHandler);
                  });
                }
              });
            });
          });

          // Start observing changes to the DOM
          this.observer.observe(document.body, { childList: true, subtree: true });
        }
      }
    }

    disconnectedCallback() {
      document.removeEventListener('click', this.documentClickHandler);
      document.querySelectorAll('.js-quick-add').forEach((button) => {
        button.removeEventListener('mouseenter', this.quickAddButtonMouseEnterHandler);
      });
      if (this.observer) this.observer.disconnect();
    }

    /**
     * Bind a mouseenter event to a given quick add button if it's not already bound
     * @param {Element} button - The button element to bind the mouseenter event to.
     */
    bindQuickAddButtonMouseEnter(button) {
      if (!button.dataset.quickAddListenerAdded) {
        button.dataset.quickAddListenerAdded = 'true';
        button.addEventListener('mouseenter', this.quickAddButtonMouseEnterHandler);
      }
    }

    /**
     * Start the fetch on hover of a quick add button for perceived performance gains
     * @param {object} evt - Event object.
     */
    handleQuickAddButtonMouseEnter(evt) {
      if (!this.fetchedUrls.includes(evt.target.dataset.productUrl)) {
        this.fetch = {
          url: evt.target.dataset.productUrl,
          promise: fetch(evt.target.dataset.productUrl)
        };
        this.fetchedUrls.push(evt.target.dataset.productUrl);
      }
    }

    /**
     * Handles 'click' events on success notification's 'View cart' link
     * @param {object} evt - Event object.
     */
    handleOpenCartClick(evt) {
      // Open the cart drawer if available on the page
      if (this.cartDrawer) {
        evt.preventDefault();
        this.cartDrawer.open();
      } else if (window.location.pathname === theme.routes.cart) {
        evt.preventDefault();
        this.close();
      }
    }

    /**
     * Handles 'click' events on the document.
     * @param {object} evt - Event object.
     */
    handleDocumentClick(evt) {
      if (!evt.target.matches('.js-quick-add')) return;

      // Close the cart drawer if it's open
      if (this.cartDrawer && this.cartDrawer.ariaHidden === 'false') {
        const overlay = document.querySelector('.js-overlay.is-visible');
        if (overlay) overlay.style.transitionDelay = '200ms';

        this.cartDrawer.close();

        // Wait a few ms for a more optimal ux/animation
        setTimeout(() => {
          this.backBtn.hidden = false;
          this.open(evt.target);
          if (overlay) overlay.style.transitionDelay = '';
        }, 200);
      } else {
        this.open(evt.target);
      }
    }

    /**
     * Handles 'on:variant:change' events on the Quick Add drawer.
     * @param {object} evt - Event object.
     */
    handleVariantChange(evt) {
      let url = this.productUrl;

      if (evt.detail.variant) {
        const separator = this.productUrl.split('?').length > 1 ? '&' : '?';
        url += `${separator}variant=${evt.detail.variant.id}`;
      }

      this.querySelectorAll('.js-prod-link').forEach((link) => {
        link.href = url;
      });

      if (evt.detail.variant && evt.detail.variant.featured_media) {
        this.updateMedia(evt.detail.variant.featured_media);
      }
    }

    /**
     * Opens the drawer and fetches the product details.
     * @param {Element} opener - Element that triggered opening of the drawer.
     */
    async open(opener) {
      opener.setAttribute('aria-disabled', 'true');
      this.uploaderyDrawerOpen = true;

      if (this.notification) this.notification.hidden = true;

      // If it's the same product as previously shown, there's no need to re-fetch the details.
      if (this.productUrl && this.productUrl === opener.dataset.productUrl) {
        super.open(opener);
        if (opener.dataset.selectedColor) this.setActiveVariant(opener);
        this.mountUploadery();
        opener.removeAttribute('aria-disabled');
        return;
      }

      this.productUrl = opener.dataset.productUrl;
      this.content.innerHTML = '';
      this.classList.add('is-loading');
      this.content.classList.add('drawer__content--out');
      this.footer.classList.add('drawer__footer--out');

      super.open(opener);

      if (!this.fetch || this.fetch.url !== opener.dataset.productUrl) {
        this.fetch = {
          url: opener.dataset.productUrl,
          promise: fetch(opener.dataset.productUrl)
        };
      }

      const response = await this.fetch.promise;
      if (response.ok) {
        const tmpl = document.createElement('template');
        tmpl.innerHTML = await response.text();
        this.productEl = tmpl.content.getElementById('quick-buy-template').content.querySelector('.js-product');
        this.renderProduct(opener);
      }

      this.fetch = null;

      opener.removeAttribute('aria-disabled');
    }

    /**
     * Closes the cart drawer.
     */
    close() {
      this.uploaderyDrawerOpen = false;
      if (!this.uploaderyMountPending) this.parkUploaderyContainer();
      super.close(() => {
        this.backBtn.hidden = true;
      });
    }

    /**
     * Renders the product details.
     * @param {Element} opener - Element that triggered opening of the drawer.
     */
    renderProduct(opener) {
      QuickAddDrawer.convertToQuickBuyContent(this.productEl, this.productUrl);

      this.updateFooter();
      this.updateContent();

      if (opener.dataset.selectedColor) {
        // Timeout to allow the VariantPicker to initialize
        setTimeout(this.setActiveVariant.bind(this, opener), 10);
      }
      window.initLazyImages();
      this.mountUploadery(true);
    }

    /**
     * Set color variant to match the one selected in the card.
     * @param {Element} opener - Element that triggered opening of the drawer.
     */
    setActiveVariant(opener) {
      const colorOptionBox = this.querySelector(`.opt-btn[value="${opener.dataset.selectedColor}"]`);
      if (colorOptionBox) {
        this.querySelector(`.opt-btn[value="${opener.dataset.selectedColor}"]`)
          .click();
      } else {
        const colorOptionDropdown = this.querySelector(
          `.custom-select__option[data-value="${opener.dataset.selectedColor}"]`
        );
        if (colorOptionDropdown) {
          const customSelect = colorOptionDropdown.closest('custom-select');
          customSelect.selectOption(colorOptionDropdown);
        }
      }
    }

    /**
     * Updates the product media.
     * @param {string} media - Variant featured media object.
     */
    updateMedia(media) {
      if (!media) return;

      const { src } = media.preview_image;
      const container = this.querySelector('.quick-add-info__media');
      const width = container.offsetWidth;
      const aspectRatio = media.preview_image.aspect_ratio;

      const existingId = container.dataset.mediaId;
      const existingImg = container.querySelector('img');

      if (!existingImg || existingId !== `${media.id}`) {
        container.innerHTML = `
          <img src="${src}&width=${width}" srcset="${src}&width=${width}, ${src}&width=${width * 2} 2x" width="${width * 2}" height="${(width * 2) / aspectRatio}" alt="${media.alt || ''}">
        `;
        container.dataset.mediaId = media.id;
      }
    }

    /**
     * Renders the markup for the drawer content element.
     */
    updateContent() {
      const productContent = this.productEl.querySelector('.js-product-details');
      if (productContent) {
        this.content.innerHTML = productContent.innerHTML;
      }

      this.classList.remove('is-loading');
      this.content.classList.remove('drawer__content--out');
    }

    /**
     * Renders the markup for the drawer footer element.
     */
    updateFooter() {
      const footerContent = this.productEl.querySelector('.js-footer-content');
      this.footer.classList.remove('quick-add__footer-message');

      if (footerContent && footerContent.hasChildNodes()) {
        this.footerContent.innerHTML = footerContent.innerHTML;
      } else {
        this.footer.classList.add('quick-add__footer-message');
        this.footerContent.innerHTML = `
          <div class="alert quick-add__alert bg-info-bg text-info-text">
            <div class="flex">
              <div>
                <svg class="icon icon--price_tag" width="32" height="32" viewBox="0 0 16 16" aria-hidden="true" focusable="false" role="presentation">
                  <path fill="currentColor" d="M7.59 1.34a1 1 0 01.7-.29h5.66a1 1 0 011 1v5.66a1 1 0 01-.3.7L7.6 15.5a1 1 0 01-1.42 0L.52 9.83a1 1 0 010-1.42l7.07-7.07zm6.36 6.37l-7.07 7.07-5.66-5.66L8.3 2.05h5.66v5.66z" fill-rule="evenodd"/>
                  <path fill="currentColor" d="M9.7 6.3a1 1 0 101.42-1.42 1 1 0 00-1.41 1.41zM9 7a2 2 0 102.83-2.83A2 2 0 009 7z" fill-rule="evenodd"/>
                </svg>
              </div>
              <div>
                <p class="text-h6 font-bold mb-2">${theme.strings.awaitingSale}</p>
                <a class="link js-prod-link" href="${this.productUrl}">${theme.strings.viewDetails}</a>
              </div>
            </div>
          </div>`;
      }

      this.footer.classList.remove('drawer__footer--out');
    }

    /**
     * Shows an "Added to cart" message in the drawer.
     */
    addedToCart() {
      if (this.notification) {
        setTimeout(() => {
          this.notification.hidden = false;
        }, 300);

        setTimeout(() => {
          this.notification.hidden = true;
        }, this.notification.dataset.visibleFor);
      }
    }

    /**
     * Product handle from a product or collection product URL.
     * @param {string} url - Product URL.
     * @returns {string}
     */
    static productHandleFromUrl(url) {
      if (!url) return '';
      try {
        const path = new URL(url, window.location.origin).pathname.replace(/\/$/, '');
        const parts = path.split('/');
        const index = parts.lastIndexOf('products');
        if (index === -1 || !parts[index + 1]) return '';
        return decodeURIComponent(parts[index + 1]);
      } catch (error) {
        return '';
      }
    }

    /**
     * Give the drawer Uploadery container the live id, and park any other one.
     */
    revealUploaderyContainer() {
      const parked = this.querySelector('#uploadery-container-drawer');
      if (parked) parked.id = 'uploadery-container';

      document.querySelectorAll('#uploadery-container').forEach((el) => {
        if (!this.contains(el)) el.id = 'uploadery-container-page';
      });
    }

    /**
     * Restore the product-page Uploadery container after the drawer closes.
     */
    parkUploaderyContainer() {
      const active = this.querySelector('#uploadery-container');
      if (active) active.id = 'uploadery-container-drawer';

      document.querySelectorAll('#uploadery-container-page').forEach((el) => {
        el.id = 'uploadery-container';
      });

      const app = window.Shoppad && window.Shoppad.apps && window.Shoppad.apps.uploadery;
      if (app && this.uploaderyPageFormId) {
        app.themeAppExtensionId = this.uploaderyPageFormId;
        app.themeAppExtensionCheckRan = true;
      }
    }

    /**
     * Render Uploadery fields into the open drawer for the current product.
     * @param {boolean} [force] - Rebuild fields even if this product is already mounted.
     */
    mountUploadery(force) {
      const handle = QuickAddDrawer.productHandleFromUrl(this.productUrl);
      if (!handle) return;

      this.revealUploaderyContainer();
      const container = this.querySelector('#uploadery-container');
      if (!container) return;

      if (!force && container.dataset.uploaderyHandle === handle && container.querySelector('.spb-fileupload')) {
        return;
      }

      this.uploaderyMountPending = true;
      this.uploaderyGeneration = (this.uploaderyGeneration || 0) + 1;
      const generation = this.uploaderyGeneration;

      const run = (tries) => {
        if (this.uploaderyGeneration !== generation) return;

        const app = window.Shoppad && window.Shoppad.apps && window.Shoppad.apps.uploadery;
        if (!app || typeof app.init !== 'function') {
          if (tries < 25) {
            this.uploaderyTimer = setTimeout(() => run(tries + 1), 200);
          } else {
            this.uploaderyMountPending = false;
            if (!this.uploaderyDrawerOpen) this.parkUploaderyContainer();
          }
          return;
        }

        this.revealUploaderyContainer();
        const activeContainer = this.querySelector('#uploadery-container');
        if (!activeContainer) return;

        if (!this.uploaderyPageFormId && app.themeAppExtensionId && app.themeAppExtensionId !== 'product-form-quickadd') {
          this.uploaderyPageFormId = app.themeAppExtensionId;
        }

        app.themeAppExtensionCheckRan = false;
        app.themeAppExtensionId = null;
        app.themeAppExtensionActive = true;
        this.installUploaderyXhrFix();

        const footerForm = this.querySelector('.js-footer-content form[action*="/cart/add"]');
        if (footerForm) {
          if (!footerForm.getAttribute('id')) footerForm.setAttribute('id', 'product-form-quickadd');
          activeContainer.setAttribute('form', footerForm.getAttribute('id'));
        }

        this.querySelectorAll('.js-footer-content input[name^="properties["]').forEach((input) => {
          input.remove();
        });
        activeContainer.replaceChildren();

        const previousShoppadProduct = window.shoppadProductJSON;
        const previousProductJSON = window.productJSON;
        window.shoppadProductJSON = undefined;
        window.productJSON = undefined;
        document.dispatchEvent(new CustomEvent('shoppad:productViewLoaded', {
          bubbles: true,
          detail: { handle }
        }));
        window.shoppadProductJSON = previousShoppadProduct;
        window.productJSON = previousProductJSON;

        activeContainer.dataset.uploaderyHandle = handle;
        this.finishUploaderyMount(generation, 0);
      };

      run(0);
    }

    /**
     * Park the product-page container only after drawer fields have rendered,
     * so a slow Uploadery lookup cannot write into the product page.
     * @param {number} generation - Mount generation that started this lookup.
     * @param {number} attempt - Poll count.
     */
    finishUploaderyMount(generation, attempt) {
      if (this.uploaderyGeneration !== generation) return;

      const container = this.querySelector('#uploadery-container');
      const filled = container && container.querySelector('.spb-fileupload');
      if (!filled && attempt < 80) {
        setTimeout(() => this.finishUploaderyMount(generation, attempt + 1), 100);
        return;
      }

      if (filled) this.bindDrawerUploaderyForm();

      this.uploaderyMountPending = false;
      if (!this.uploaderyDrawerOpen) this.parkUploaderyContainer();
    }

    /**
     * Point Uploadery at the drawer add-to-cart form.
     * A section id with "--" makes Uploadery's jQuery selector throw after upload,
     * which leaves the field stuck on "Uploading".
     */
    bindDrawerUploaderyForm() {
      const form = this.querySelector('.js-footer-content form[action*="/cart/add"]');
      const app = window.Shoppad && window.Shoppad.apps && window.Shoppad.apps.uploadery;
      if (!form || !app) return;
      if (!form.getAttribute('id')) form.setAttribute('id', 'product-form-quickadd');
      const formId = form.getAttribute('id');
      app.themeAppExtensionId = formId;
      const container = this.querySelector('#uploadery-container');
      if (container) container.setAttribute('form', formId);
      this.installUploaderyXhrFix();
    }

    /**
     * Uploadery posts the file with its own jQuery and never clears the progress
     * bar when that callback throws. Watch the request directly.
     */
    installUploaderyXhrFix() {
      const proto = XMLHttpRequest.prototype;
      if (proto.send.__uploaderyDrawer) return;

      if (!proto.open.__uploaderyDrawer) {
        const originalOpen = proto.open;
        function uploaderyOpen(method, url) {
          this.__uploaderyUrl = typeof url === 'string' ? url : '';
          return originalOpen.apply(this, arguments);
        }
        uploaderyOpen.__uploaderyDrawer = true;
        proto.open = uploaderyOpen;
      }

      const originalSend = proto.send;
      function uploaderySend(body) {
        const requestUrl = this.__uploaderyUrl || '';
        if (requestUrl.indexOf('uploadery.s3.amazonaws.com') === -1) {
          return originalSend.apply(this, arguments);
        }

        let fileKey = '';
        try {
          if (body && typeof body.get === 'function') fileKey = body.get('key') || '';
        } catch (error) {
          fileKey = '';
        }

        const fileUrl = fileKey ? `https://uploadery.s3.theshoppad.net/${fileKey}` : '';
        const isPreview = fileKey.indexOf('preview_') !== -1;

        this.addEventListener('loadend', () => {
          if (isPreview) return;
          window.setTimeout(() => {
            const drawer = document.querySelector('quick-add-drawer');
            if (!drawer || typeof drawer.finalizeDrawerUploadery !== 'function') return;
            if (!drawer.querySelector('.uploadery-temporary, .uploaderyIsUploading')) return;

            const status = this.status;
            if (status === 0 || (status >= 200 && status < 300)) {
              drawer.finalizeDrawerUploadery(fileUrl);
              return;
            }

            drawer.querySelectorAll('.uploadery-temporary').forEach((el) => el.remove());
            drawer.querySelectorAll('.uploaderyIsUploading').forEach((el) => {
              el.classList.remove('uploaderyIsUploading');
            });
          }, 50);
        });

        return originalSend.apply(this, arguments);
      }
      uploaderySend.__uploaderyDrawer = true;
      proto.send = uploaderySend;
    }

    /**
     * Mark the drawer upload finished and store the file on the add-to-cart form.
     * @param {string} fileUrl - Public URL of the uploaded file.
     */
    finalizeDrawerUploadery(fileUrl) {
      const form = this.querySelector('.js-footer-content form[action*="/cart/add"]');
      if (form && fileUrl) {
        let input = form.querySelector('input[name="properties[uploadery_1]"]');
        if (!input) {
          input = document.createElement('input');
          input.type = 'hidden';
          input.name = 'properties[uploadery_1]';
          input.id = 'uploadery_1';
          form.prepend(input);
        }
        input.value = fileUrl;
        this.querySelectorAll('[data-uploadery-valid="false"]').forEach((el) => {
          el.setAttribute('data-uploadery-valid', 'true');
        });
      }

      this.querySelectorAll('.uploadery-temporary').forEach((el) => el.remove());
      this.querySelectorAll('.uploaderyIsUploading').forEach((el) => {
        el.classList.remove('uploaderyIsUploading');
      });
    }

    /**
     * Convert product template content to quick buy content.
     * @param {Element} container - Container element containing new content to use.
     */
    static convertToQuickBuyContent(container) {
      // Prevent variant picker from updating the URL on change.
      const variantPicker = container.querySelector('variant-picker');
      if (variantPicker) {
        variantPicker.dataset.updateUrl = 'false';
      }

      // Remove size chart modal and link (if they exist).
      const sizeChartModal = container.querySelector('[data-modal="size-chart"]');
      if (sizeChartModal) {
        sizeChartModal.remove();
      }
    }
  }

  customElements.define('quick-add-drawer', QuickAddDrawer);

  window.theme = window.theme || {};
  window.theme.quickBuy = window.theme.quickBuy || {};
  window.theme.quickBuy.convertToQuickBuyContent = QuickAddDrawer.convertToQuickBuyContent;
  window.theme.quickBuy.mountUploadery = (productUrl) => {
    const drawer = document.querySelector('quick-add-drawer');
    if (!drawer || typeof drawer.mountUploadery !== 'function') return;
    if (productUrl) drawer.productUrl = productUrl;
    drawer.mountUploadery(true);
  };
}
