/**
 * 86PARTS — Firestore product service
 * Merges static (legacy) products with dynamic Firestore products.
 */
(function () {
  'use strict';

  let db = null;
  let auth = null;
  let firebaseReady = false;
  let dynamicProductsCache = null;
  let cacheTimestamp = 0;
  const CACHE_TTL = 60000; // 1 minute

  function normalizeProduct(raw) {
    if (!raw) return null;
    const name = raw.name || raw.title || 'Untitled Product';
    return {
      id: Number(raw.id),
      name: name,
      title: name,
      price: typeof raw.price === 'string' ? parseFloat(raw.price.replace(/[^0-9.]/g, '')) || 0 : Number(raw.price) || 0,
      image: raw.image || (raw.images && raw.images[0]) || 'logo.jpg',
      images: Array.isArray(raw.images) ? raw.images : (raw.image ? [raw.image] : []),
      description: raw.description || '',
      category: raw.category || window.getCategoryByProductId(raw.id) || 'general',
      compatibility: raw.compatibility || '',
      year: raw.year || '',
      featured: Boolean(raw.featured),
      inStock: raw.inStock !== false,
      active: raw.active !== false,
      isStatic: Boolean(raw.isStatic),
      firestoreId: raw.firestoreId || null,
      createdAt: raw.createdAt || null,
      updatedAt: raw.updatedAt || null
    };
  }

  function markStaticProducts(products, category) {
    return (products || []).map(function (p) {
      return normalizeProduct(Object.assign({}, p, {
        category: category || p.category || window.getCategoryByProductId(p.id),
        isStatic: true
      }));
    });
  }

  async function initFirebase() {
    if (firebaseReady) return true;
    if (!window.isFirebaseConfigured || !window.isFirebaseConfigured()) {
      console.info('[86PARTS] Firebase not configured — using static products only.');
      return false;
    }

    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(window.FIREBASE_CONFIG);
      }
      db = firebase.firestore();
      auth = firebase.auth();
      firebaseReady = true;
      return true;
    } catch (err) {
      console.warn('[86PARTS] Firebase init failed:', err);
      return false;
    }
  }

  async function fetchDynamicProducts(forceRefresh) {
    const now = Date.now();
    if (!forceRefresh && dynamicProductsCache && (now - cacheTimestamp) < CACHE_TTL) {
      return dynamicProductsCache;
    }

    const ready = await initFirebase();
    if (!ready || !db) {
      dynamicProductsCache = [];
      cacheTimestamp = now;
      return dynamicProductsCache;
    }

    try {
      let docs = [];
      try {
        const snapshot = await db.collection('products')
          .where('active', '==', true)
          .orderBy('createdAt', 'desc')
          .get();
        docs = snapshot.docs;
      } catch (indexErr) {
        try {
          const snapshot = await db.collection('products').where('active', '==', true).get();
          docs = snapshot.docs;
        } catch (queryErr) {
          const snapshot = await db.collection('products').get();
          docs = snapshot.docs;
        }
      }

      dynamicProductsCache = docs.map(function (doc) {
        const data = doc.data();
        return normalizeProduct(Object.assign({}, data, {
          firestoreId: doc.id,
          isStatic: false
        }));
      }).filter(function (p) { return p.active !== false; });
      window.ProductsService._cache = dynamicProductsCache;
      cacheTimestamp = now;
      return dynamicProductsCache;
    } catch (err) {
      console.warn('[86PARTS] Failed to fetch products from Firestore:', err);
      return dynamicProductsCache || [];
    }
  }

  function getStaticProductsForCategory(category) {
    const source = (window.CategoryProducts && window.CategoryProducts._staticProducts)
      ? window.CategoryProducts._staticProducts
      : ((window.CategoryProducts && window.CategoryProducts.products) || []);
    return markStaticProducts(source, category);
  }

  async function getProductsByCategory(category) {
    const dynamic = await fetchDynamicProducts(false);
    const dynamicForCategory = dynamic.filter(function (p) { return p.category === category; });
    const staticProducts = getStaticProductsForCategory(category);
    return staticProducts.concat(dynamicForCategory);
  }

  async function getFeaturedProducts() {
    const dynamic = await fetchDynamicProducts(false);
    return dynamic.filter(function (p) { return p.featured; });
  }

  async function getAllProductsForSearch() {
    const dynamic = await fetchDynamicProducts(false);
    let staticFromSearch = [];
    if (window.SEARCH_INDEX && Array.isArray(window.SEARCH_INDEX)) {
      staticFromSearch = window.SEARCH_INDEX.map(function (p) {
        return normalizeProduct(Object.assign({}, p, {
          category: p.category || window.getCategoryByProductId(p.id) || 'general',
          isStatic: true
        }));
      });
    }

    const staticIds = new Set(staticFromSearch.map(function (p) { return p.id; }));
    const uniqueDynamic = dynamic.filter(function (p) { return !staticIds.has(p.id); });

    return staticFromSearch.concat(uniqueDynamic);
  }

  async function getProductById(productId) {
    const id = Number(productId);
    if (isNaN(id)) return null;

    if (id < window.DYNAMIC_PRODUCT_ID_MIN) {
      if (window.globalProductRegistry && window.globalProductRegistry[id]) {
        return window.globalProductRegistry[id];
      }
    }

    const dynamic = await fetchDynamicProducts(false);
    return dynamic.find(function (p) { return p.id === id; }) || null;
  }

  function invalidateCache() {
    dynamicProductsCache = null;
    cacheTimestamp = 0;
  }

  // --- Admin CRUD (requires authenticated admin) ---

  async function getNextProductId() {
    const ready = await initFirebase();
    if (!ready || !db) throw new Error('Firebase not configured');

    const counterRef = db.collection('meta').doc('counters');
    const result = await db.runTransaction(async function (transaction) {
      const doc = await transaction.get(counterRef);
      let nextId = window.DYNAMIC_PRODUCT_ID_MIN;
      if (doc.exists && doc.data().nextProductId) {
        nextId = Math.max(Number(doc.data().nextProductId), window.DYNAMIC_PRODUCT_ID_MIN);
      }
      transaction.set(counterRef, { nextProductId: nextId + 1 }, { merge: true });
      return nextId;
    });
    return result;
  }

  function sanitizeProductPayload(productData) {
    const data = Object.assign({}, productData);
    if (window.ImageUtils && window.ImageUtils.sanitizeProductImages) {
      const imgs = window.ImageUtils.sanitizeProductImages(data.image, data.images);
      data.image = imgs.image;
      data.images = imgs.images;
    }
    return data;
  }

  async function createProduct(productData) {
    const ready = await initFirebase();
    if (!ready || !db) throw new Error('Firebase not configured');

    const nextId = await getNextProductId();
    const now = firebase.firestore.FieldValue.serverTimestamp();
    const sanitized = sanitizeProductPayload(productData);
    const doc = normalizeProduct(Object.assign({}, sanitized, {
      id: nextId,
      active: true,
      isStatic: false,
      createdAt: now,
      updatedAt: now
    }));

    const payload = Object.assign({}, doc);
    delete payload.firestoreId;
    delete payload.isStatic;
    await db.collection('products').doc(String(nextId)).set(payload);
    invalidateCache();
    return doc;
  }

  async function updateProduct(firestoreId, productData) {
    const ready = await initFirebase();
    if (!ready || !db) throw new Error('Firebase not configured');

    const sanitized = sanitizeProductPayload(productData);
    const payload = Object.assign({}, normalizeProduct(Object.assign({}, sanitized, {
      active: sanitized.active !== false
    })), {
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    delete payload.firestoreId;
    delete payload.isStatic;
    delete payload.createdAt;

    await db.collection('products').doc(String(firestoreId)).update(payload);
    invalidateCache();
  }

  async function deleteProduct(firestoreId) {
    const ready = await initFirebase();
    if (!ready || !db) throw new Error('Firebase not configured');

    await db.collection('products').doc(String(firestoreId)).update({
      active: false,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    invalidateCache();
  }

  async function fetchAllProductsAdmin() {
    const ready = await initFirebase();
    if (!ready || !db) return [];

    try {
      let snapshot;
      try {
        snapshot = await db.collection('products').orderBy('createdAt', 'desc').get();
      } catch (indexErr) {
        snapshot = await db.collection('products').get();
      }
      return snapshot.docs.map(function (doc) {
        const data = doc.data();
        if (!('active' in data) && auth && auth.currentUser) {
          db.collection('products').doc(doc.id).update({ active: true }).catch(function () {});
        }
        return normalizeProduct(Object.assign({}, data, {
          firestoreId: doc.id,
          isStatic: false,
          active: data.active !== false
        }));
      });
    } catch (err) {
      console.warn('[86PARTS] Admin fetch failed:', err);
      return [];
    }
  }

  async function signInAdmin(email, password) {
    await initFirebase();
    if (!auth) throw new Error('Firebase Auth not available');
    const cred = await auth.signInWithEmailAndPassword(email, password);
    if (window.ADMIN_EMAILS && !window.ADMIN_EMAILS.includes(cred.user.email)) {
      await auth.signOut();
      throw new Error('This account is not authorized as an admin.');
    }
    return cred.user;
  }

  async function signOutAdmin() {
    if (auth) await auth.signOut();
  }

  function onAuthStateChanged(callback) {
    initFirebase().then(function () {
      if (auth) auth.onAuthStateChanged(callback);
      else callback(null);
    });
  }

  function getAuth() {
    return auth;
  }

  window.ProductsService = {
    initFirebase: initFirebase,
    normalizeProduct: normalizeProduct,
    markStaticProducts: markStaticProducts,
    fetchDynamicProducts: fetchDynamicProducts,
    getProductsByCategory: getProductsByCategory,
    getFeaturedProducts: getFeaturedProducts,
    getAllProductsForSearch: getAllProductsForSearch,
    getProductById: getProductById,
    invalidateCache: invalidateCache,
    createProduct: createProduct,
    updateProduct: updateProduct,
    deleteProduct: deleteProduct,
    fetchAllProductsAdmin: fetchAllProductsAdmin,
    signInAdmin: signInAdmin,
    signOutAdmin: signOutAdmin,
    onAuthStateChanged: onAuthStateChanged,
    getAuth: getAuth
  };
})();
