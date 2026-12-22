/* sections/google-reviews-strip.liquid */
(() => {
  if (customElements.get('google-reviews-strip')) return;

  let mapsApiPromise = null;

  function loadMapsApi(apiKey) {
    if (window.google && window.google.maps && typeof window.google.maps.importLibrary === 'function') {
      return window.google.maps.importLibrary('places').then(() => undefined);
    }

    if (mapsApiPromise) return mapsApiPromise;

    mapsApiPromise = new Promise((resolve, reject) => {
      (g => {
        var h;
        var a;
        var k;
        var p = 'The Google Maps JavaScript API';
        var c = 'google';
        var l = 'importLibrary';
        var q = '__ib__';
        var m = document;
        var b = window;
        b = b[c] || (b[c] = {});
        var d = b.maps || (b.maps = {});
        var r = new Set();
        var e = new URLSearchParams();
        var u = () => h || (h = new Promise(async (f, n) => {
          a = m.createElement('script');
          e.set('libraries', [...r] + '');
          for (k in g) e.set(k.replace(/[A-Z]+/g, t => '_' + t[0].toLowerCase()), g[k]);
          e.set('callback', c + '.maps.' + q);
          a.src = 'https://maps.' + c + 'apis.com/maps/api/js?' + e;
          d[q] = f;
          a.onerror = () => n(Error(p + ' could not load.'));
          m.head.append(a);
        }));
        d[l] ? console.warn(p + ' only loads once. Ignoring:', g) : d[l] = (f, ...n) => r.add(f) && u().then(() => d[l](f, ...n));
      })({ key: apiKey, v: 'weekly' });

      const previousAuthFailure = window.gm_authFailure;
      window.gm_authFailure = () => {
        if (typeof previousAuthFailure === 'function') previousAuthFailure();
        mapsApiPromise = null;
        document.dispatchEvent(new CustomEvent('google-reviews-strip:auth-failure'));
        reject(new Error('Google Maps authentication failed'));
      };

      window.google.maps.importLibrary('places')
        .then(() => resolve())
        .catch((error) => {
          mapsApiPromise = null;
          reject(error);
        });
    });

    return mapsApiPromise;
  }

  function createElement(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function reviewText(value) {
    if (typeof value === 'string') return value;
    if (value && typeof value.text === 'string') return value.text;
    return '';
  }

  async function fetchPlace(placeId) {
    const { Place } = await window.google.maps.importLibrary('places');
    const placeObj = new Place({ id: placeId });
    const response = await placeObj.fetchFields({
      fields: ['rating', 'userRatingCount', 'reviews']
    });
    const data = (response && response.place) ? response.place : placeObj;

    return {
      rating: data.rating,
      total: data.userRatingCount,
      reviews: (data.reviews || []).map((review) => ({
        author: (review.authorAttribution && review.authorAttribution.displayName) || '',
        rating: review.rating || 0,
        text: reviewText(review.text),
        time: review.relativePublishTimeDescription || ''
      }))
    };
  }

  class GoogleReviewsStrip extends HTMLElement {
    constructor() {
      super();
      this.index = 0;
      this.autoplayTimer = null;
      this.requestId = 0;
      this.cache = new Map();
      this.resizeFrame = null;
      this.handleResize = this.handleResize.bind(this);
      this.handleAuthFailure = () => this.showMessage(true);
    }

    connectedCallback() {
      this.apiKey = (this.dataset.apiKey || '').trim();
      this.maxReviews = Number(this.dataset.maxReviews) || 5;
      this.autoplaySpeed = (Number(this.dataset.autoplaySpeed) || 5) * 1000;
      this.autoplayEnabled = this.dataset.autoplay === 'true'
        && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      this.select = this.querySelector('.js-reviews-location');
      this.summary = this.querySelector('.js-reviews-summary');
      this.link = this.querySelector('.js-reviews-link');
      this.slider = this.querySelector('.js-reviews-slider');
      this.list = this.querySelector('.js-reviews-list');
      this.prevBtn = this.querySelector('.js-reviews-prev');
      this.nextBtn = this.querySelector('.js-reviews-next');

      if (!this.summary || !this.list || !this.slider) return;

      if (this.select) this.select.addEventListener('change', () => this.load(this.select.value));
      if (this.prevBtn) this.prevBtn.addEventListener('click', () => this.goTo(this.index - 1, true));
      if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.goTo(this.index + 1, true));
      this.list.addEventListener('mouseenter', () => this.stopAutoplay());
      this.list.addEventListener('mouseleave', () => this.startAutoplay());
      this.list.addEventListener('focusin', () => this.stopAutoplay());
      this.list.addEventListener('focusout', () => this.startAutoplay());
      window.addEventListener('resize', this.handleResize);
      document.addEventListener('google-reviews-strip:auth-failure', this.handleAuthFailure);

      if (!this.apiKey || !this.getPlaceId()) {
        this.showMessage(true);
        return;
      }

      if ('IntersectionObserver' in window) {
        this.observer = new IntersectionObserver((entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          this.observer.disconnect();
          this.load(this.getPlaceId());
        }, { rootMargin: '400px 0px' });
        this.observer.observe(this);
      } else {
        this.load(this.getPlaceId());
      }
    }

    disconnectedCallback() {
      this.stopAutoplay();
      window.removeEventListener('resize', this.handleResize);
      document.removeEventListener('google-reviews-strip:auth-failure', this.handleAuthFailure);
      if (this.observer) this.observer.disconnect();
    }

    getPlaceId() {
      return this.select ? this.select.value : (this.dataset.placeId || '');
    }

    async load(placeId) {
      if (!placeId) return;

      this.requestId += 1;
      const { requestId } = this;

      this.updateLink(placeId);
      this.stopAutoplay();
      this.summary.textContent = this.dataset.textLoading;

      try {
        let place = this.cache.get(placeId);

        if (!place) {
          await loadMapsApi(this.apiKey);
          place = await fetchPlace(placeId);
          this.cache.set(placeId, place);
        }

        if (requestId !== this.requestId) return;
        this.render(place);
      } catch (error) {
        if (requestId !== this.requestId) return;
        console.warn('[google-reviews-strip] Reviews could not be loaded:', error);
        this.showMessage(true);
      }
    }

    updateLink(placeId) {
      if (this.link) {
        this.link.href = `https://search.google.com/local/reviews?placeid=${encodeURIComponent(placeId)}`;
      }
    }

    render(place) {
      this.summary.replaceChildren();

      if (place.rating) {
        const rating = Math.round(place.rating * 10) / 10;
        this.summary.append(
          createElement('span', 'rating-num', rating.toFixed(1)),
          this.createStars(rating),
          createElement('span', 'rating-count', `(${place.total || 0} ${this.dataset.textReviews})`)
        );
      }

      const reviews = place.reviews.slice(0, this.maxReviews);
      if (!reviews.length) {
        this.showMessage(false, this.dataset.textEmpty);
        return;
      }

      this.list.replaceChildren(...reviews.map((review) => this.createCard(review)));
      this.index = 0;
      this.update();
      this.startAutoplay();
    }

    createStars(rating) {
      const wrapper = createElement('span', 'rating inline-block align-middle');
      wrapper.setAttribute('role', 'img');
      wrapper.setAttribute('aria-label', this.dataset.textRated.replace('[rating]', rating));

      const stars = createElement('span', 'rating__stars', '★★★★★');
      stars.setAttribute('aria-hidden', 'true');
      stars.style.setProperty('--rating', rating);
      stars.style.setProperty('--rating-max', 5);
      wrapper.append(stars);
      return wrapper;
    }

    createCard(review) {
      const card = createElement('div', 'review-card');
      card.setAttribute('role', 'listitem');

      const header = createElement('div', 'review-card__header');
      header.append(createElement('span', 'reviewer-name', review.author));
      if (review.time) header.append(createElement('span', 'review-time', review.time));

      card.append(header, this.createStars(review.rating));
      if (review.text) card.append(createElement('p', 'review-text', review.text));
      return card;
    }

    showMessage(isError, text) {
      this.stopAutoplay();
      if (isError) this.summary.replaceChildren();

      let message = text || this.dataset.textError;
      if (isError && window.Shopify && window.Shopify.designMode) {
        message = this.dataset.textEditorError;
      }

      this.list.replaceChildren(createElement('p', 'reviews-message mb-0', message));
      this.index = 0;
      this.update();
    }

    getCards() {
      return Array.from(this.list.querySelectorAll('.review-card'));
    }

    getPerView() {
      const card = this.list.querySelector('.review-card');
      if (!card) return 1;

      const gap = parseFloat(getComputedStyle(this.list).columnGap) || 0;
      const cardWidth = card.getBoundingClientRect().width;
      return Math.max(1, Math.round((this.list.clientWidth + gap) / (cardWidth + gap)));
    }

    getMaxIndex() {
      return Math.max(0, this.getCards().length - this.getPerView());
    }

    goTo(index, userAction) {
      const max = this.getMaxIndex();
      if (max === 0) return;

      if (index > max) this.index = 0;
      else if (index < 0) this.index = max;
      else this.index = index;

      this.update();
      if (userAction) this.startAutoplay();
    }

    update() {
      const cards = this.getCards();
      const perView = this.getPerView();
      const max = this.getMaxIndex();
      if (this.index > max) this.index = max;

      let offset = 0;
      if (cards.length) {
        const gap = parseFloat(getComputedStyle(this.list).columnGap) || 0;
        offset = this.index * (cards[0].getBoundingClientRect().width + gap);
      }

      const direction = document.documentElement.dir === 'rtl' ? 1 : -1;
      this.list.style.transform = offset ? `translateX(${direction * offset}px)` : '';

      const scrollable = max > 0;
      if (this.prevBtn) this.prevBtn.hidden = !scrollable;
      if (this.nextBtn) this.nextBtn.hidden = !scrollable;
      this.slider.classList.toggle('reviews-slider--scrollable', scrollable);

      cards.forEach((card, i) => {
        const visible = i >= this.index && i < this.index + perView;
        card.setAttribute('aria-hidden', String(!visible));
      });
    }

    startAutoplay() {
      this.stopAutoplay();
      if (!this.autoplayEnabled || this.getMaxIndex() === 0) return;
      this.autoplayTimer = setInterval(() => this.goTo(this.index + 1), this.autoplaySpeed);
    }

    stopAutoplay() {
      if (!this.autoplayTimer) return;
      clearInterval(this.autoplayTimer);
      this.autoplayTimer = null;
    }

    handleResize() {
      if (this.resizeFrame) cancelAnimationFrame(this.resizeFrame);
      this.resizeFrame = requestAnimationFrame(() => {
        this.update();
        this.startAutoplay();
      });
    }
  }

  customElements.define('google-reviews-strip', GoogleReviewsStrip);
})();
