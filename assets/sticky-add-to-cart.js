// @ts-nocheck
class StickyAddToCart {
  constructor() {
    this.stickyCart = null;
    this.originalAddToCart = null;
    this.isVisible = false;
    this.settings = window.StickyAddToCartSettings || {};
    this.scrollThreshold = this.settings.scrollThreshold || 300;
    this.hideThreshold = this.settings.hideThreshold || 100;
    this.lastScrollY = 0;
    this.isScrolling = false;
    
    // Check if enabled
    if (!this.settings.enabled) {
      return;
    }
    
    // Check mobile setting
    if (!this.settings.showOnMobile && this.isMobile()) {
      return;
    }
    
    this.init();
  }

  isMobile() {
    return window.innerWidth <= 768;
  }

  getProductId() {
    // Try to get product ID from various sources
    const shopifyProduct = window.Shopify && window.Shopify.theme && window.Shopify.theme.product;
    const idInput = document.querySelector('[name="id"]');
    const productIdEl = document.querySelector('[data-product-id]');
    const inputIdEl = document.querySelector('input[name="id"]');
    
    const productId = (shopifyProduct && shopifyProduct.id) || 
                     (idInput && idInput.value) ||
                     (productIdEl && productIdEl.getAttribute('data-product-id')) ||
                     (inputIdEl && inputIdEl.value);
    
    console.log('Sticky Add to Cart: Product ID:', productId);
    return productId;
  }

  getVariantId() {
    // Try to get variant ID from various sources
    const selectors = [
      'input[name="id"]:checked',
      'select[name="id"] option:checked',
      'input[name="id"]',
      'select[name="id"]',
      '[data-variant-id]',
      '.variant-input:checked',
      '.product-variant-id'
    ];
    
    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element) {
        const variantId = element.value || element.getAttribute('data-variant-id') || element.textContent;
        if (variantId && variantId !== '') {
          console.log('Sticky Add to Cart: Found variant ID:', variantId, 'with selector:', selector);
          return variantId;
        }
      }
    }
    
    // Try to get from Shopify product object
    const shopifyProduct = window.Shopify && window.Shopify.theme && window.Shopify.theme.product;
    if (shopifyProduct && shopifyProduct.variants && shopifyProduct.variants.length > 0) {
      const variantId = shopifyProduct.variants[0].id;
      console.log('Sticky Add to Cart: Using first variant from Shopify object:', variantId);
      return variantId;
    }
    
    console.error('Sticky Add to Cart: No variant ID found');
    return null;
  }

  init() {
    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setup());
    } else {
      this.setup();
    }
  }

  setup() {
    console.log('Sticky Add to Cart: Setting up...', this.settings);
    
    // Find the original add to cart button with more specific selectors
    const selectors = [
      'button[name="add"]',
      'input[name="add"]',
      '[data-add-to-cart]',
      '.btn-product-add',
      '.product-form__cart-submit',
      '.product-form__add-button',
      '.add-to-cart-button',
      'button[type="submit"][form*="product"]',
      'form[action*="/cart/add"] button[type="submit"]',
      '.buy_buttons button[type="submit"]',
      '.buy-buttons button[type="submit"]',
      'form[data-type="add-to-cart-form"] button[type="submit"]',
      '.product-details button[type="submit"]',
      '[data-product-form] button[type="submit"]',
      '.product-form__buttons button[type="submit"]',
      '.btn--add-to-cart',
      'button[type="submit"][name="add"]',
      '.product-form button[type="submit"]',
      'button[data-add-to-cart]'
    ];
    
    for (const selector of selectors) {
      this.originalAddToCart = document.querySelector(selector);
      if (this.originalAddToCart) {
        console.log('Sticky Add to Cart: Found original button with selector:', selector);
        break;
      }
    }
    
    if (!this.originalAddToCart) {
      console.warn('Sticky Add to Cart: Could not find original add to cart button');
      // Try to find any submit button in product form as fallback
      const productForm = document.querySelector('form[action*="/cart/add"]') || document.querySelector('.product-form');
      if (productForm) {
        this.originalAddToCart = productForm.querySelector('button[type="submit"]');
        console.log('Sticky Add to Cart: Found fallback button in product form');
      }
    }
    
    if (!this.originalAddToCart) {
      console.error('Sticky Add to Cart: Still could not find add to cart button');
      console.log('Available buttons:', document.querySelectorAll('button[type="submit"], button[data-add-to-cart], .add-to-cart-button'));
      // Continue with setup even without original button
    }
    
    console.log('Sticky Add to Cart: Found add to cart button:', this.originalAddToCart);

    // Create sticky cart element
    this.createStickyCart();
    
    // Setup scroll listener
    this.setupScrollListener();
    
    // Setup form synchronization
    this.setupFormSync();
    
    // Setup close functionality
    this.setupCloseButton();
    
    // Test mode - show immediately for testing
    if (this.settings.testMode) {
      setTimeout(() => {
        this.showStickyCart();
      }, 1000);
    } else {
      // TEST MODE: Show sticky cart immediately for debugging
      setTimeout(() => {
        if (this.stickyCart) {
          console.log('Sticky Add to Cart: TEST MODE - Showing sticky cart immediately');
          this.showStickyCart();
        }
      }, 1000);
    }
  }

  createStickyCart() {
    // First, try to find existing sticky cart from Liquid template
    this.stickyCart = document.querySelector('.sticky-add-to-cart');
    
    if (this.stickyCart) {
      console.log('Sticky Add to Cart: Using existing sticky cart from template');
    } else {
      console.log('Sticky Add to Cart: Creating new sticky cart element');
      
      // Get product data from template settings (preferred method)
      let product = null;
      if (this.settings.product) {
        product = {
          id: this.settings.product.id,
          title: this.settings.product.title,
          handle: this.settings.product.handle,
          url: this.settings.product.url,
          featured_image: this.settings.product.featured_image,
          images: this.settings.product.images || [],
          variants: this.settings.product.variants || [],
          selected_or_first_available_variant: this.settings.product.selected_or_first_available_variant
        };
        
        // Use current variant data for price and image
        if (product.selected_or_first_available_variant) {
          product.current_variant = product.selected_or_first_available_variant;
          product.price = product.current_variant.price;
          product.compare_at_price = product.current_variant.compare_at_price;
          if (product.current_variant.featured_image) {
            product.featured_image = product.current_variant.featured_image;
          }
        }
        
        console.log('Sticky Add to Cart: Using template product data:', product);
      } else {
        // Fallback to old method if template data not available
        console.log('Sticky Add to Cart: No template data, falling back to DOM parsing');
        const shopifyProduct = window.Shopify && window.Shopify.theme && window.Shopify.theme.product;
        product = shopifyProduct || this.getProductData();
        
        if (!product || !product.title || product.title === 'Product') {
          product = this.getFallbackProductData();
        }
        
        console.log('Sticky Add to Cart: Fallback product data:', product);
      }

      const stickyCartHTML = `
        <div class="sticky-add-to-cart" id="sticky-add-to-cart">
          <button class="sticky-add-to-cart__close" aria-label="Close sticky cart">×</button>
          <div class="sticky-add-to-cart__container">
            <div class="sticky-add-to-cart__product-info">
              ${product.featured_image || (product.images && product.images[0]) ? `<img class="sticky-add-to-cart__image" src="${product.featured_image || product.images[0]}" alt="${product.title}" loading="lazy">` : ''}
              <div class="sticky-add-to-cart__details">
                <h3 class="sticky-add-to-cart__title">${product.title}</h3>
                ${product.price ? `<div class="sticky-add-to-cart__price">${this.formatPrice(product.price, product.compare_at_price)}</div>` : ''}
              </div>
            </div>
            <div class="sticky-add-to-cart__actions">
              <div class="sticky-add-to-cart__quantity">
                <button type="button" class="quantity__button quantity__button--minus" aria-label="Decrease quantity">−</button>
                <input type="number" class="quantity__input" value="1" min="1" max="99" aria-label="Quantity">
                <button type="button" class="quantity__button quantity__button--plus" aria-label="Increase quantity">+</button>
              </div>
              <button type="button" class="sticky-add-to-cart__add-button" data-sticky-add-to-cart>
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      `;

      document.body.insertAdjacentHTML('beforeend', stickyCartHTML);
      this.stickyCart = document.getElementById('sticky-add-to-cart');
    }
    
    console.log('Sticky Add to Cart: Sticky cart element:', this.stickyCart);
    
    // Setup quantity controls
    this.setupQuantityControls();
    
    // Setup add to cart button
    this.setupAddToCartButton();
    
    // Setup variant change listener
    this.setupVariantChangeListener();
  }

  getFallbackProductData() {
    // Try to find a valid title with more specific selectors
    const fallbackTitleSelectors = [
      'main h1',
      '.product-single h1',
      '.product-details h1',
      '.product-info h1',
      '.product-content h1',
      '.product-main h1'
    ];
    
    let fallbackTitle = null;
    for (const selector of fallbackTitleSelectors) {
      const element = document.querySelector(selector);
      if (element && this.isValidProductElement(element, selector)) {
        fallbackTitle = element.textContent?.trim();
        console.log('Sticky Add to Cart: Found fallback title with selector:', selector, fallbackTitle);
        break;
      }
    }
    
    // If still no valid title, try to get from page title
    if (!fallbackTitle) {
      const pageTitle = document.title;
      if (pageTitle && !pageTitle.toLowerCase().includes('shopify')) {
        fallbackTitle = pageTitle.split(' | ')[0] || pageTitle.split(' - ')[0];
        console.log('Sticky Add to Cart: Using page title as fallback:', fallbackTitle);
      }
    }
    
    return {
      title: fallbackTitle || 'Product',
      price: this.extractPrice(document.querySelector('.price, .product-price, .money, .price-item--regular')),
      compare_at_price: null,
      featured_image: null,
      images: []
    };
  }

  getProductData() {
    // Try to get product data from various sources with more comprehensive selectors
    const titleSelectors = [
      'h1.product__title',
      '.product-title', 
      '.product__heading h1',
      '.product-single__title',
      '[data-product-title]',
      '.product-form__title',
      '.product__name h1',
      'h1[data-product-title]'
    ];
    
    const priceSelectors = [
      '.price',
      '.product-price',
      '[data-price]',
      '.price__regular',
      '.product__price',
      '.money',
      '.price-item--regular'
    ];
    
    const comparePriceSelectors = [
      '.price__compare',
      '.compare-price',
      '[data-compare-price]',
      '.price-item--sale',
      '.sale-price'
    ];
    
    const imageSelectors = [
      '.product__media img',
      '.product-image img',
      '.product-gallery img',
      '.product__photos img',
      '.product-single__photo img',
      '.product__media-item img'
    ];
    
    const titleEl = this.findElement(titleSelectors);
    const priceEl = this.findElement(priceSelectors);
    const comparePriceEl = this.findElement(comparePriceSelectors);
    const imageEl = this.findElement(imageSelectors);
    const imageEls = this.findAllElements(imageSelectors);
    
    const productData = {
      title: (titleEl && titleEl.textContent && titleEl.textContent.trim()) || 'Product',
      price: this.extractPrice(priceEl),
      compare_at_price: this.extractPrice(comparePriceEl),
      featured_image: imageEl && imageEl.src,
      images: Array.from(imageEls).map(img => img.src)
    };
    
    console.log('Sticky Add to Cart: Extracted product data:', productData);
    return productData;
  }

  findElement(selectors) {
    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element && this.isValidProductElement(element, selector)) {
        console.log('Sticky Add to Cart: Found valid element with selector:', selector, element);
        return element;
      }
    }
    return null;
  }

  isValidProductElement(element, selector) {
    // Skip elements that are clearly not product titles
    const text = element.textContent ? element.textContent.trim().toLowerCase() : '';
    
    // Skip common non-product text
    const skipTexts = [
      'add to cart',
      'add',
      'added',
      'cart',
      'checkout',
      'buy now',
      'sold out',
      'unavailable',
      'loading',
      'error'
    ];
    
    for (const skipText of skipTexts) {
      if (text.includes(skipText)) {
        console.log('Sticky Add to Cart: Skipping element with text:', text);
        return false;
      }
    }
    
    // Skip elements that are too short (likely not product titles)
    if (text.length < 3) {
      console.log('Sticky Add to Cart: Skipping element - text too short:', text);
      return false;
    }
    
    // Skip elements that are in cart-related containers
    const cartContainers = [
      '.cart',
      '.mini-cart',
      '.cart-drawer',
      '.sticky-add-to-cart',
      '.add-to-cart',
      '.product-form'
    ];
    
    for (const container of cartContainers) {
      if (element.closest(container)) {
        console.log('Sticky Add to Cart: Skipping element - in cart container:', container);
        return false;
      }
    }
    
    return true;
  }

  findAllElements(selectors) {
    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      if (elements.length > 0) {
        // Filter out invalid elements
        const validElements = Array.from(elements).filter(el => this.isValidProductElement(el, selector));
        if (validElements.length > 0) {
          console.log('Sticky Add to Cart: Found valid elements with selector:', selector, validElements.length);
          return validElements;
        }
      }
    }
    return [];
  }

  extractPrice(element) {
    if (!element) return 0;
    
    const priceText = element.textContent || element.getAttribute('data-price') || element.getAttribute('data-amount') || '0';
    console.log('Sticky Add to Cart: Extracting price from text:', priceText);
    
    // Handle different price formats
    let cleanPrice = priceText.replace(/[^\d.,]/g, '');
    
    // Handle comma as thousands separator vs decimal separator
    if (cleanPrice.includes(',')) {
      const parts = cleanPrice.split(',');
      if (parts.length === 2 && parts[1].length <= 2) {
        // Likely decimal separator
        cleanPrice = parts.join('.');
      } else {
        // Likely thousands separator
        cleanPrice = parts.join('');
      }
    }
    
    const price = parseFloat(cleanPrice) || 0;
    console.log('Sticky Add to Cart: Extracted price:', price);
    return price;
  }

  formatPrice(price, comparePrice = null) {
    // Convert price from cents to dollars if needed
    const actualPrice = typeof price === 'number' && price > 1000 ? price / 100 : price;
    const actualComparePrice = comparePrice && typeof comparePrice === 'number' && comparePrice > 1000 ? comparePrice / 100 : comparePrice;
    
    const formattedPrice = this.formatCurrency(actualPrice);
    if (actualComparePrice && actualComparePrice > actualPrice) {
      return `${formattedPrice} <span class="price__compare">${this.formatCurrency(actualComparePrice)}</span>`;
    }
    return formattedPrice;
  }

  formatCurrency(amount) {
    try {
      // Use Shopify's money format if available
      const shopifyFormatMoney = window.Shopify && window.Shopify.formatMoney;
      if (shopifyFormatMoney) {
        return shopifyFormatMoney(amount);
      }
      
      // Fallback formatting
      return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND'
      }).format(amount).replace('₫', 'đ');
    } catch (e) {
      return `$${amount}`;
    }
  }

  setupScrollListener() {
    let ticking = false;
    
    const handleScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const currentScrollY = window.scrollY;
          const scrollDirection = currentScrollY > this.lastScrollY ? 'down' : 'up';
          
          if (scrollDirection === 'down' && currentScrollY > this.scrollThreshold && !this.isVisible) {
            this.showStickyCart();
          } else if (scrollDirection === 'up' && currentScrollY < this.hideThreshold && this.isVisible) {
            this.hideStickyCart();
          }
          
          this.lastScrollY = currentScrollY;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
  }

  showStickyCart() {
    if (this.stickyCart && !this.isVisible) {
      console.log('Sticky Add to Cart: Showing sticky cart');
      this.stickyCart.classList.add('show');
      this.isVisible = true;
    }
  }

  hideStickyCart() {
    if (this.stickyCart && this.isVisible) {
      this.stickyCart.classList.remove('show');
      this.isVisible = false;
    }
  }

  setupQuantityControls() {
    const quantityInput = this.stickyCart?.querySelector('.quantity__input');
    const minusButton = this.stickyCart?.querySelector('.quantity__button--minus');
    const plusButton = this.stickyCart?.querySelector('.quantity__button--plus');

    if (!quantityInput || !minusButton || !plusButton) return;

    minusButton.addEventListener('click', () => {
      const currentValue = parseInt(quantityInput.value) || 1;
      if (currentValue > 1) {
        quantityInput.value = currentValue - 1;
      }
    });

    plusButton.addEventListener('click', () => {
      const currentValue = parseInt(quantityInput.value) || 1;
      const maxValue = parseInt(quantityInput.max) || 99;
      if (currentValue < maxValue) {
        quantityInput.value = currentValue + 1;
      }
    });

    quantityInput.addEventListener('change', () => {
      const value = parseInt(quantityInput.value) || 1;
      const minValue = parseInt(quantityInput.min) || 1;
      const maxValue = parseInt(quantityInput.max) || 99;
      
      if (value < minValue) {
        quantityInput.value = minValue;
      } else if (value > maxValue) {
        quantityInput.value = maxValue;
      }
    });
  }

  setupVariantChangeListener() {
    if (!this.stickyCart) return;
    
    // Listen for variant change events from the theme
    document.addEventListener('variant:change', (event) => {
      this.handleVariantChange(event.detail);
    });
    
    // Also listen for custom variant update events
    const productSection = document.querySelector('.product-information, [data-product-section]');
    if (productSection) {
      productSection.addEventListener('variantUpdate', (event) => {
        this.handleVariantChange(event.detail);
      });
    }
    
    console.log('Sticky Add to Cart: Variant change listeners setup');
  }

  handleVariantChange(variantData) {
    if (!this.stickyCart || !this.settings.product) return;
    
    console.log('Sticky Add to Cart: Variant changed:', variantData);
    
    // Find the new variant in our product data
    const newVariant = this.settings.product.variants?.find(v => v.id === variantData.variant.id);
    if (!newVariant) return;
    
    // Update sticky cart with new variant data
    this.updateStickyCartVariant(newVariant);
  }

  updateStickyCartVariant(variant) {
    if (!this.stickyCart) return;
    
    // Update price
    const priceEl = this.stickyCart.querySelector('.sticky-add-to-cart__price');
    if (priceEl) {
      priceEl.innerHTML = this.formatPrice(variant.price, variant.compare_at_price);
    }
    
    // Update image if variant has specific image
    if (variant.featured_image) {
      const imageEl = this.stickyCart.querySelector('.sticky-add-to-cart__image');
      if (imageEl) {
        imageEl.src = variant.featured_image;
        imageEl.alt = this.settings.product.title;
      }
    }
    
    // Update availability
    const addButton = this.stickyCart.querySelector('[data-sticky-add-to-cart]');
    if (addButton) {
      addButton.disabled = !variant.available;
      addButton.textContent = variant.available ? 'Add to cart' : 'Sold out';
    }
    
    console.log('Sticky Add to Cart: Updated variant:', variant);
  }

  setupAddToCartButton() {
    const addButton = this.stickyCart?.querySelector('[data-sticky-add-to-cart]');
    if (!addButton) return;

    addButton.addEventListener('click', (e) => {
      e.preventDefault();
      this.addToCart();
    });
  }

  setupFormSync() {
    // Sync quantity with original form
    const originalQuantityInput = document.querySelector('input[name="quantity"], .quantity__input');
    const stickyQuantityInput = this.stickyCart && this.stickyCart.querySelector('.quantity__input');
    
    if (originalQuantityInput && stickyQuantityInput) {
      // Sync from original to sticky
      originalQuantityInput.addEventListener('change', () => {
        stickyQuantityInput.value = originalQuantityInput.value;
      });
      
      // Sync from sticky to original
      stickyQuantityInput.addEventListener('change', () => {
        originalQuantityInput.value = stickyQuantityInput.value;
      });
    }
  }

  setupCloseButton() {
    const closeButton = this.stickyCart && this.stickyCart.querySelector('.sticky-add-to-cart__close');
    if (!closeButton) return;

    closeButton.addEventListener('click', () => {
      this.hideStickyCart();
      // Hide for this session
      sessionStorage.setItem('sticky-cart-closed', 'true');
    });

    // Check if user closed it in this session
    if (sessionStorage.getItem('sticky-cart-closed') === 'true') {
      this.hideStickyCart();
    }
  }

  addToCart() {
    const addButton = this.stickyCart && this.stickyCart.querySelector('[data-sticky-add-to-cart]');
    const quantityInput = this.stickyCart && this.stickyCart.querySelector('.quantity__input');
    
    if (!addButton || !quantityInput) {
      console.error('Sticky Add to Cart: Missing button or quantity input');
      return;
    }

    // Disable button and show loading
    if (addButton) {
      addButton.disabled = true;
      addButton.textContent = 'Adding...';
    }

    // Get form data from original form
    const formSelectors = [
      'form[action*="/cart/add"]',
      '[data-product-form]',
      '.product-form',
      'form[action*="cart/add"]',
      'form[data-type="add-to-cart-form"]'
    ];
    
    let originalForm = null;
    for (const selector of formSelectors) {
      originalForm = document.querySelector(selector);
      if (originalForm) {
        console.log('Sticky Add to Cart: Found form with selector:', selector);
        break;
      }
    }
    
    let formData;
    if (!originalForm) {
      console.error('Sticky Add to Cart: Original form not found. Available forms:', document.querySelectorAll('form'));
      
      // Try to get variant ID from various sources
      const variantId = this.getVariantId();
      if (!variantId) {
        console.error('Sticky Add to Cart: No variant ID found');
        this.showErrorMessage('Product variant not found');
        this.resetAddButton(addButton);
        return;
      }
      
      // Create form data manually
      formData = new FormData();
      formData.set('id', variantId);
      formData.set('quantity', quantityInput.value);
      console.log('Sticky Add to Cart: Using fallback form data with variant ID:', variantId);
    } else {
      // Create form data from original form
      formData = new FormData(originalForm);
      formData.set('quantity', quantityInput.value);
      
      // Ensure we have a variant ID
      const variantId = formData.get('id') || this.getVariantId();
      if (variantId) {
        formData.set('id', variantId);
      }
      
      console.log('Sticky Add to Cart: Form data entries:');
      for (let [key, value] of formData.entries()) {
        console.log(`  ${key}: ${value}`);
      }
    }

    // Submit to cart
    fetch('/cart/add.js', {
      method: 'POST',
      body: formData,
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      }
    })
    .then(response => {
      console.log('Sticky Add to Cart: Response status:', response.status);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      console.log('Sticky Add to Cart: Response data:', data);
      
      if (data.status === 422 || data.error) {
        throw new Error(data.description || data.message || data.error || 'Add to cart failed');
      }
      
      // Success - trigger cart update events
      this.triggerCartUpdate();
      
      // Show success message
      this.showSuccessMessage();
      
      // Hide sticky cart if auto hide is enabled
      if (this.settings.autoHide) {
        setTimeout(() => {
          this.hideStickyCart();
        }, 1500);
      }
      
      // Reset button
      this.resetAddButton(addButton);
    })
    .catch(error => {
      console.error('Sticky Add to Cart Error:', error);
      this.showErrorMessage(error.message || 'Failed to add to cart');
      this.resetAddButton(addButton);
    });
  }

  resetAddButton(button) {
    if (button) {
      button.disabled = false;
      button.textContent = 'Add to Cart';
    }
  }

  triggerCartUpdate() {
    // Trigger cart update events for other scripts
    document.dispatchEvent(new CustomEvent('cart:updated'));
    document.dispatchEvent(new CustomEvent('cart:refresh'));
    
    // Update cart count if element exists
    const cartCount = document.querySelector('.cart-count, [data-cart-count]');
    if (cartCount) {
      // Fetch updated cart count
      fetch('/cart.js')
        .then(response => response.json())
        .then(cart => {
          if (cartCount) {
            cartCount.textContent = cart.item_count.toString();
          }
        });
    }
  }

  showSuccessMessage() {
    // Create success message
    const message = document.createElement('div');
    message.className = 'sticky-cart-message sticky-cart-message--success';
    message.textContent = 'Added to cart successfully!';
    message.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #4CAF50;
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      z-index: 1001;
      font-size: 14px;
      font-weight: 600;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    
    document.body.appendChild(message);
    
    // Remove after 3 seconds
    setTimeout(() => {
      message.remove();
    }, 3000);
  }

  showErrorMessage(message) {
    // Create error message
    const errorDiv = document.createElement('div');
    errorDiv.className = 'sticky-cart-message sticky-cart-message--error';
    errorDiv.textContent = message || 'Failed to add to cart';
    errorDiv.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #f44336;
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      z-index: 1001;
      font-size: 14px;
      font-weight: 600;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    
    document.body.appendChild(errorDiv);
    
    // Remove after 5 seconds
    setTimeout(() => {
      errorDiv.remove();
    }, 5000);
  }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new StickyAddToCart();
  });
} else {
  new StickyAddToCart();
}
