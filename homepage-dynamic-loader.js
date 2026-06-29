/**
 * 86PARTS — Injects Firestore products into homepage category sections.
 */
(function () {
  'use strict';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;');
  }

  function buildHomepageCard(product) {
    const price = typeof product.price === 'number' ? '$' + product.price : product.price;
    const name = escapeHtml(product.name || product.title);
    return (
      '<div class="homepage-product-card dynamic-product-card" data-product-id="' + product.id + '">' +
        '<span class="product-badge-new">New</span>' +
        '<img src="' + escapeHtml(product.image) + '" alt="' + name + '" class="homepage-product-img" onerror="this.src=\'logo.jpg\'">' +
        '<div class="homepage-product-info">' +
          '<div class="homepage-product-title">' + name + '</div>' +
          '<div class="homepage-product-price">' + price + '</div>' +
          '<div class="homepage-product-actions">' +
            '<button class="btn btn-outline btn-small" onclick="showProductDetail(' + product.id + ')">See Details</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function findSectionGridByPage(pageFile) {
    const link = document.querySelector('.homepage-viewall-btn[href="' + pageFile + '"]');
    if (!link) return null;
    const section = link.closest('.homepage-section');
    if (!section) return null;
    return section.querySelector('.homepage-products-grid');
  }

  function prependProductsToGrid(grid, products) {
    if (!grid || !products.length) return;
    const fragment = document.createElement('div');
    fragment.innerHTML = products.map(buildHomepageCard).join('');
    while (fragment.firstChild) {
      grid.insertBefore(fragment.firstChild, grid.firstChild);
    }
  }

  async function loadHomepageDynamicProducts() {
    if (!window.ProductsService || !window.isFirebaseConfigured || !window.isFirebaseConfigured()) return;

    try {
      await window.ProductsService.initFirebase();
      const dynamic = await window.ProductsService.fetchDynamicProducts(true);

      if (window.productRouter && typeof window.productRouter.rebuildRegistry === 'function') {
        dynamic.forEach(function (p) {
          window.productRouter.registerProduct(p, p.category);
        });
      }

      const byCategory = {};
      dynamic.forEach(function (p) {
        const cat = p.category || 'general';
        if (!byCategory[cat]) byCategory[cat] = [];
        byCategory[cat].push(p);
      });

      Object.keys(window.PRODUCT_CATEGORIES || {}).forEach(function (catKey) {
        if (catKey === 'homepage') return;
        const page = window.getCategoryPage(catKey);
        const grid = findSectionGridByPage(page);
        const items = (byCategory[catKey] || []).filter(function (p) { return p.featured; });
        if (grid && items.length) {
          prependProductsToGrid(grid, items);
        }
      });

      const featured = dynamic.filter(function (p) { return p.featured; });
      if (featured.length) {
        let arrivalsGrid = document.getElementById('dynamicNewArrivals');
        if (!arrivalsGrid) {
          const section = document.getElementById('general-inventory');
          if (section) {
            const container = section.querySelector('.container');
            arrivalsGrid = document.createElement('div');
            arrivalsGrid.id = 'dynamicNewArrivals';
            arrivalsGrid.className = 'homepage-products-grid';
            arrivalsGrid.style.marginTop = '2rem';
            const heading = document.createElement('h3');
            heading.className = 'section-subtitle';
            heading.style.textAlign = 'center';
            heading.style.marginBottom = '1rem';
            heading.textContent = 'Latest Admin Listings';
            container.appendChild(heading);
            container.appendChild(arrivalsGrid);
          }
        }
        if (arrivalsGrid) {
          arrivalsGrid.innerHTML = featured.map(buildHomepageCard).join('');
        }
      }
    } catch (err) {
      console.warn('[86PARTS] Homepage dynamic products failed:', err);
    }
  }

  document.addEventListener('DOMContentLoaded', loadHomepageDynamicProducts);
})();
