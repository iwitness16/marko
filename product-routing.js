// Unified Product Routing System for 86PARTS
// Handles routing for shared product links across all pages

class ProductRouter {
    constructor() {
        this.initializeRouting();
    }

    initializeRouting() {
        if (window.productRouterInitialized) return;

        this.setupProductData();
        this.handleURLParameters();

        window.productRouterInitialized = true;
    }

    setupProductData() {
        window.globalProductRegistry = {};
        this.clearRedirectFlags();
        this.rebuildRegistry();
    }

    rebuildRegistry() {
        window.globalProductRegistry = window.globalProductRegistry || {};

        // Homepage featured products
        if (window.productDetails) {
            window.productDetails.forEach(product => {
                this.registerProduct(product, 'homepage');
            });
        }

        // Current category page static/dynamic products
        if (window.CategoryProducts && window.CategoryProducts.products) {
            const category = window.CategoryProducts._pageCategory || this.getCurrentPageCategory();
            if (category && category !== 'homepage' && category !== 'unknown') {
                window.CategoryProducts.products.forEach(product => {
                    const cat = product.category || category;
                    this.registerProduct(product, cat);
                });
            }
        }

        // Search index (static catalog)
        if (window.SEARCH_INDEX && Array.isArray(window.SEARCH_INDEX)) {
            window.SEARCH_INDEX.forEach(product => {
                const cat = product.category || window.getCategoryByProductId(product.id) || 'general';
                this.registerProduct(product, cat);
            });
        }

        // Cached dynamic products from Firestore
        if (window.ProductsService && window.ProductsService._cache) {
            window.ProductsService._cache.forEach(product => {
                this.registerProduct(product, product.category);
            });
        }
    }

    registerProduct(product, category) {
        if (!product || product.id == null) return;
        const id = Number(product.id);
        const normalized = Object.assign({}, product, {
            id: id,
            name: product.name || product.title,
            title: product.title || product.name,
            category: category || product.category || window.getCategoryByProductId(id) || 'general'
        });
        window.globalProductRegistry[id] = normalized;
    }

    handleURLParameters() {
        const urlParams = new URLSearchParams(window.location.search);
        const productId = urlParams.get('product');
        const slug = urlParams.get('slug');

        if (productId) {
            sessionStorage.removeItem('redirected_' + productId);
            setTimeout(() => {
                this.handleProductAccess(productId, slug);
            }, 1200);
            setTimeout(() => this.clearRedirectFlags(), 2500);
        }
    }

    handleProductAccess(productId, slug) {
        const product = this.findProductById(productId);

        if (product) {
            const currentCategory = this.getCurrentPageCategory();
            const targetCategory = product.category;

            if (targetCategory === currentCategory ||
                (currentCategory === 'homepage' && targetCategory === 'homepage')) {
                this.highlightProductOnCurrentPage(productId);
                this.openProductModalIfAvailable(productId);
            } else {
                this.redirectToProductPage(productId, slug, targetCategory);
            }
        } else {
            // Product may still be loading from Firestore — retry once
            setTimeout(async () => {
                if (window.ProductsService) {
                    const dynamic = await window.ProductsService.getProductById(productId);
                    if (dynamic) {
                        this.registerProduct(dynamic, dynamic.category);
                        this.handleProductAccess(productId, slug);
                        return;
                    }
                }
                this.handleProductNotFound(productId);
            }, 1500);
        }
    }

    openProductModalIfAvailable(productId) {
        const id = parseInt(productId, 10);
        if (window.CategoryProducts && typeof window.CategoryProducts.showProductDetail === 'function') {
            const onPage = window.CategoryProducts.products.some(p => p.id === id);
            if (onPage) return; // highlight only; user opens modal manually
        }
        if (typeof showProductDetail === 'function') {
            setTimeout(() => showProductDetail(id), 300);
        }
    }

    findProductById(productId) {
        const id = Number(productId);
        return window.globalProductRegistry[id] || null;
    }

    getCurrentPageCategory() {
        const path = window.location.pathname;
        if (path.includes('engine-drivetrain')) return 'engine-drivetrain';
        if (path.includes('suspension-handling')) return 'suspension-handling';
        if (path.includes('brakes-wheels')) return 'brakes-wheels';
        if (path.includes('exterior-aerodynamics')) return 'exterior-aerodynamics';
        if (path.includes('interior-electronics')) return 'interior-electronics';
        if (path.includes('lighting-electrical')) return 'lighting-electrical';
        if (path.includes('accessories')) return 'accessories';
        if (path.includes('general')) return 'general';
        if (path === '/' || path.includes('index')) return 'homepage';
        return 'unknown';
    }

    highlightProductOnCurrentPage(productId) {
        let productCard = document.querySelector('[data-product-id="' + productId + '"]');
        if (!productCard) {
            productCard = document.querySelector('[data-id="' + productId + '"]');
        }
        if (!productCard) {
            productCard = document.querySelector('[onclick*="showProductDetail(' + productId + ')"]');
        }

        if (productCard) {
            productCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            productCard.style.boxShadow = '0 0 20px rgba(184, 0, 0, 0.5)';
            productCard.style.transform = 'scale(1.02)';
            productCard.style.transition = 'all 0.3s ease';
            setTimeout(() => {
                productCard.style.boxShadow = '';
                productCard.style.transform = '';
            }, 3000);
        }
    }

    redirectToProductPage(productId, slug, category) {
        const targetPage = window.getCategoryPage(category);
        const currentPage = window.location.pathname.split('/').pop() || 'index.html';

        if (currentPage === targetPage) {
            this.highlightProductOnCurrentPage(productId);
            return;
        }

        const redirectKey = 'redirected_' + productId;
        if (sessionStorage.getItem(redirectKey)) {
            this.highlightProductOnCurrentPage(productId);
            return;
        }

        const redirectCount = parseInt(sessionStorage.getItem('redirect_count') || '0', 10);
        if (redirectCount > 3) {
            this.highlightProductOnCurrentPage(productId);
            sessionStorage.removeItem('redirect_count');
            return;
        }

        sessionStorage.setItem(redirectKey, 'true');
        sessionStorage.setItem('redirect_count', String(redirectCount + 1));

        let redirectUrl = targetPage + '?product=' + productId;
        if (slug) redirectUrl += '&slug=' + encodeURIComponent(slug);
        window.location.href = redirectUrl;
    }

    handleProductNotFound(productId) {
        console.warn('[86PARTS] Product ' + productId + ' not found.');
        this.showNotification('Product not found. It may have been removed.', 'error');
    }

    generateShareableLink(productId, productName) {
        const product = this.findProductById(productId);
        const category = (product && product.category) ? product.category : this.getCurrentPageCategory();
        const targetPage = window.getCategoryPage(category);
        const pathname = window.location.pathname || '/';
        const basePath = pathname.replace(/[^/]*$/, '');
        const targetUrl = window.location.origin + basePath + targetPage;

        const name = productName || (product && (product.name || product.title)) || '';
        const slug = name ? this.createSlug(name) : '';
        if (slug) {
            return targetUrl + '?product=' + productId + '&slug=' + encodeURIComponent(slug);
        }
        return targetUrl + '?product=' + productId;
    }

    createSlug(text) {
        return String(text)
            .toLowerCase()
            .replace(/[^a-z0-9 -]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .trim();
    }

    copyProductLink(productId, productName) {
        const link = this.generateShareableLink(productId, productName);

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(link).then(() => {
                this.showNotification('Product link copied to clipboard!', 'success');
            }).catch(() => {
                this.fallbackCopyTextToClipboard(link);
            });
        } else {
            this.fallbackCopyTextToClipboard(link);
        }
    }

    fallbackCopyTextToClipboard(text) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
            document.execCommand('copy');
            this.showNotification('Product link copied to clipboard!', 'success');
        } catch (err) {
            this.showNotification('Failed to copy link', 'error');
        }
        document.body.removeChild(textArea);
    }

    showNotification(message, type) {
        document.querySelectorAll('.routing-notification').forEach(n => n.remove());

        const notification = document.createElement('div');
        notification.className = 'routing-notification routing-notification-' + type;
        notification.textContent = message;
        const bg = type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : '#2196F3';
        notification.style.cssText = 'position:fixed;top:20px;right:20px;background:' + bg + ';color:#fff;padding:12px 20px;border-radius:5px;box-shadow:0 4px 12px rgba(0,0,0,0.15);z-index:10000;font-size:14px;font-weight:500;';
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 3000);
    }

    clearRedirectFlags() {
        Object.keys(sessionStorage).forEach(key => {
            if (key.startsWith('redirected_')) sessionStorage.removeItem(key);
        });
        sessionStorage.removeItem('redirect_count');
    }
}

document.addEventListener('DOMContentLoaded', function () {
    window.productRouter = new ProductRouter();
});

// Global helper used by search and legacy pages
window.copyProductLink = function (productId, productName) {
    if (window.productRouter) {
        window.productRouter.copyProductLink(productId, productName);
    }
};
