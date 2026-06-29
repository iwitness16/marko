/**
 * 86PARTS — Category page loader
 * Merges static products with Firestore products and initializes the page.
 */
(function () {
  'use strict';

  window._categoryLoaderActive = true;

  function getPageCategory() {
    if (window.PAGE_CATEGORY) return window.PAGE_CATEGORY;
    const path = window.location.pathname;
    for (const [key, cat] of Object.entries(window.PRODUCT_CATEGORIES || {})) {
      if (path.includes(cat.page.replace('.html', ''))) return key;
    }
    return null;
  }

  function rebuildPagination(totalProducts) {
    const cp = window.CategoryProducts;
    if (!cp) return;

    const perPage = cp.productsPerPage || 5;
    const totalPages = Math.max(1, Math.ceil(totalProducts / perPage));
    const container = document.querySelector('.pagination');
    if (!container) return;

    const currentPage = Math.min(cp.currentPage || 1, totalPages);
    cp.currentPage = currentPage;

    container.innerHTML = '';
    for (let i = 1; i <= totalPages; i++) {
      const btn = document.createElement('button');
      btn.id = 'page' + i;
      btn.className = 'page-btn pagination-btn' + (i === currentPage ? ' active' : '');
      btn.textContent = String(i);
      const pageNum = i;
      btn.onclick = function () {
        cp.currentPage = pageNum;
        cp.renderProducts(pageNum);
        container.querySelectorAll('.page-btn, .pagination-btn').forEach(function (b) {
          b.classList.remove('active');
        });
        btn.classList.add('active');
      };
      container.appendChild(btn);
    }
  }

  function installPaginationOverride() {
    if (!window.CategoryProducts) return;
    window.CategoryProducts.setupPagination = function () {
      rebuildPagination(this.products.length);
    };
  }

  async function initCategoryPage() {
    if (!window.CategoryProducts || !document.getElementById('categoryProducts')) return;

    const category = getPageCategory();
    window.CategoryProducts._pageCategory = category;
    window.CategoryProducts._staticProducts = window.CategoryProducts.products.slice();

    installPaginationOverride();

    let products = window.CategoryProducts._staticProducts.slice();

    if (window.ProductsService && category) {
      try {
        await window.ProductsService.initFirebase();
        products = await window.ProductsService.getProductsByCategory(category);
        window.CategoryProducts.products = products;
      } catch (err) {
        console.warn('[86PARTS] Using static products only:', err);
      }
    }

    if (window.productRouter && typeof window.productRouter.rebuildRegistry === 'function') {
      window.productRouter.rebuildRegistry();
    }

    const params = new URLSearchParams(window.location.search);
    const productIdParam = params.get('product');
    const pathMatch = window.location.pathname.match(/(?:\/|^)(\d+)-[a-z0-9-]+$/);
    const prodId = productIdParam ? parseInt(productIdParam, 10) : (pathMatch && pathMatch[1] ? parseInt(pathMatch[1], 10) : null);

    const perPage = window.CategoryProducts.productsPerPage || 5;
    let pageToShow = 1;
    if (prodId) {
      const idx = products.findIndex(function (p) { return p.id === prodId; });
      if (idx >= 0) {
        pageToShow = Math.floor(idx / perPage) + 1;
      }
    }

    window.CategoryProducts.currentPage = pageToShow;
    rebuildPagination(products.length);
    window.CategoryProducts.renderProducts(pageToShow);
    window.CategoryProducts.setupDetailsModal();

    if (prodId && !isNaN(prodId)) {
      setTimeout(function () {
        if (window.productRouter) {
          window.productRouter.highlightProductOnCurrentPage(prodId);
        }
      }, 500);
    }
  }

  document.addEventListener('DOMContentLoaded', initCategoryPage);
})();
