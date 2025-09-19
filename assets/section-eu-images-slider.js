class EUImagesSlider extends HTMLElement {
  constructor() {
    super();
    this.itemsPerSlide = parseInt(this.dataset.itemsPerSlide) || 3;
    this.scrollContainer = this.querySelector('.eu-images-slider__items');
    this.scrollbar = this.closest('.eu-images-slider').querySelector('.scrollbar');
    
    this.init();
  }

  init() {
    if (!this.scrollContainer) return;
    
    this.setupScrollbar();
    this.setupTouchEvents();
    this.setupKeyboardNavigation();
    this.updateScrollbar();
    
    // Listen for scroll events
    this.scrollContainer.addEventListener('scroll', this.debounce(() => {
      this.updateScrollbar();
    }, 10));
    
    // Listen for resize events
    window.addEventListener('resize', this.debounce(() => {
      this.updateScrollbar();
    }, 100));

    // Auto-snap after scroll ends
    let scrollTimeout;
    this.scrollContainer.addEventListener('scroll', () => {
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        this.snapToNearest();
      }, 150);
    });
  }

  setupScrollbar() {
    if (!this.scrollbar) return;
    
    const prevButton = this.scrollbar.querySelector('button[is="prev-button"]');
    const nextButton = this.scrollbar.querySelector('button[is="next-button"]');
    const progressBar = this.scrollbar.querySelector('.scrollbar__progress');
    
    if (prevButton) {
      prevButton.addEventListener('click', () => this.scrollToPrevious());
    }
    
    if (nextButton) {
      nextButton.addEventListener('click', () => this.scrollToNext());
    }
    
    if (progressBar) {
      progressBar.addEventListener('click', (e) => this.scrollToPosition(e));
    }
  }

  setupTouchEvents() {
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;
    const threshold = 10; // min px to treat as drag

    // Snap to nearest item after user finishes scrolling
    let snapTimeout;
    const scheduleSnap = () => {
      clearTimeout(snapTimeout);
      snapTimeout = setTimeout(this.snapToNearest.bind(this), 120);
    };

    const onPointerDown = (e) => {
      isDragging = true;
      startX = (e.touches ? e.touches[0].clientX : e.clientX);
      startY = (e.touches ? e.touches[0].clientY : e.clientY);
      startLeft = this.scrollContainer.scrollLeft;
      startTop = this.scrollContainer.scrollTop;
    };

    const onPointerMove = (e) => {
      if (!isDragging) return;
      const x = (e.touches ? e.touches[0].clientX : e.clientX);
      const y = (e.touches ? e.touches[0].clientY : e.clientY);
      const dx = x - startX;
      const dy = y - startY;
      
      if (Math.abs(dx) > threshold) {
        e.preventDefault();
        this.scrollContainer.scrollLeft = startLeft - dx;
      }
      this.updateScrollbar();
    };

    const onPointerUp = () => {
      if (!isDragging) return;
      isDragging = false;
      scheduleSnap();
    };

    // Touch events
    this.scrollContainer.addEventListener('touchstart', onPointerDown, { passive: true });
    this.scrollContainer.addEventListener('touchmove', onPointerMove, { passive: false });
    this.scrollContainer.addEventListener('touchend', onPointerUp);
    this.scrollContainer.addEventListener('touchcancel', onPointerUp);

    // Mouse drag support for desktop
    this.scrollContainer.addEventListener('mousedown', onPointerDown);
    document.addEventListener('mousemove', onPointerMove);
    document.addEventListener('mouseup', onPointerUp);
  }

  snapToNearest() {
    const firstItem = this.scrollContainer.querySelector(':scope > *');
    if (!firstItem) return;
    
    const itemRect = firstItem.getBoundingClientRect();
    const itemWidth = itemRect.width;
    const current = this.scrollContainer.scrollLeft;
    const index = Math.round(current / itemWidth);
    const dest = index * itemWidth;
    
    this.scrollContainer.scrollTo({ left: dest, behavior: 'smooth' });
    this.updateScrollbar();
  }

  setupKeyboardNavigation() {
    this.scrollContainer.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.scrollToPrevious();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.scrollToNext();
      }
    });
    
    // Make scrollable for keyboard navigation
    this.scrollContainer.setAttribute('tabindex', '0');
  }

  scrollToPrevious() {
    const firstItem = this.scrollContainer.querySelector(':scope > *');
    if (!firstItem) return;
    
    const itemRect = firstItem.getBoundingClientRect();
    const step = Math.round(itemRect.width * 0.98);
    this.scrollContainer.scrollBy({ left: -step, behavior: 'smooth' });
  }

  scrollToNext() {
    const firstItem = this.scrollContainer.querySelector(':scope > *');
    if (!firstItem) return;
    
    const itemRect = firstItem.getBoundingClientRect();
    const step = Math.round(itemRect.width * 0.98);
    this.scrollContainer.scrollBy({ left: step, behavior: 'smooth' });
  }

  scrollToPosition(e) {
    if (!this.scrollbar) return;
    
    const progressBar = this.scrollbar.querySelector('[data-scroll-progress]');
    if (!progressBar) return;
    
    const rect = progressBar.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = clickX / rect.width;
    const maxScroll = this.scrollContainer.scrollWidth - this.scrollContainer.clientWidth;
    const targetScroll = percentage * maxScroll;
    
    this.scrollContainer.scrollTo({
      left: targetScroll,
      behavior: 'smooth'
    });
  }

  updateScrollbar() {
    if (!this.scrollbar) return;
    
    const progressBar = this.scrollbar.querySelector('.scrollbar__progress');
    const prevButton = this.scrollbar.querySelector('button[is="prev-button"]');
    const nextButton = this.scrollbar.querySelector('button[is="next-button"]');
    
    if (!progressBar) return;
    
    const scrollLeft = this.scrollContainer.scrollLeft;
    const scrollWidth = this.scrollContainer.scrollWidth;
    const clientWidth = this.scrollContainer.clientWidth;
    const maxScroll = scrollWidth - clientWidth;
    
    // Update progress bar using CSS custom property
    const progress = maxScroll > 0 ? scrollLeft / maxScroll : 0;
    progressBar.style.setProperty('--scroll-progress', progress);
    
    // Update button states
    if (prevButton) {
      prevButton.disabled = scrollLeft <= 1;
      prevButton.setAttribute('aria-disabled', scrollLeft <= 1);
    }
    
    if (nextButton) {
      nextButton.disabled = scrollLeft >= maxScroll - 1;
      nextButton.setAttribute('aria-disabled', scrollLeft >= maxScroll - 1);
    }
  }

  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }
}

customElements.define('scroll-carousel', EUImagesSlider);
