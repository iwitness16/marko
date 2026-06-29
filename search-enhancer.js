/**
 * 86PARTS — Extends search with Firestore products
 */
(function () {
  'use strict';

  window._searchProductsCache = null;

  async function loadSearchProducts() {
    if (window.ProductsService && window.isFirebaseConfigured && window.isFirebaseConfigured()) {
      try {
        window._searchProductsCache = await window.ProductsService.getAllProductsForSearch();
        return window._searchProductsCache;
      } catch (err) {
        console.warn('[86PARTS] Search product load failed:', err);
      }
    }
    if (window.SEARCH_INDEX && Array.isArray(window.SEARCH_INDEX)) {
      window._searchProductsCache = window.SEARCH_INDEX;
    }
    return window._searchProductsCache || [];
  }

  window.getSearchProducts = function () {
    return window._searchProductsCache || window.SEARCH_INDEX || [];
  };

  document.addEventListener('DOMContentLoaded', function () {
    loadSearchProducts().then(function (products) {
      if (window.productRouter && typeof window.productRouter.rebuildRegistry === 'function') {
        products.forEach(function (p) {
          window.productRouter.registerProduct(p, p.category || window.getCategoryByProductId(p.id) || 'general');
        });
      }
    });
  });
})();
