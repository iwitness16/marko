/**
 * 86PARTS Admin Dashboard
 */
(function () {
  'use strict';

  let deleteTarget = null;
  let staticProductsList = [];
  let primaryFile = null;
  let additionalFiles = [];
  let preservedPrimary = null;
  let preservedAdditional = [];

  const els = {
    loginScreen: document.getElementById('loginScreen'),
    dashboard: document.getElementById('dashboard'),
    loginForm: document.getElementById('loginForm'),
    loginError: document.getElementById('loginError'),
    logoutBtn: document.getElementById('logoutBtn'),
    adminEmail: document.getElementById('adminEmail'),
    configWarning: document.getElementById('configWarning'),
    viewTitle: document.getElementById('viewTitle'),
    productsView: document.getElementById('productsView'),
    addView: document.getElementById('addView'),
    productsByCategory: document.getElementById('productsByCategory'),
    productSearch: document.getElementById('productSearch'),
    categoryFilter: document.getElementById('categoryFilter'),
    productForm: document.getElementById('productForm'),
    productCategory: document.getElementById('productCategory'),
    cancelEditBtn: document.getElementById('cancelEditBtn'),
    formError: document.getElementById('formError'),
    formSuccess: document.getElementById('formSuccess'),
    deleteModal: document.getElementById('deleteModal'),
    deleteModalText: document.getElementById('deleteModalText'),
    confirmDeleteBtn: document.getElementById('confirmDeleteBtn'),
    cancelDeleteBtn: document.getElementById('cancelDeleteBtn'),
    primaryImageFile: document.getElementById('primaryImageFile'),
    primaryUploadZone: document.getElementById('primaryUploadZone'),
    primaryUploadPlaceholder: document.getElementById('primaryUploadPlaceholder'),
    primaryImagePreview: document.getElementById('primaryImagePreview'),
    additionalImageFiles: document.getElementById('additionalImageFiles'),
    additionalUploadZone: document.getElementById('additionalUploadZone'),
    additionalPreviews: document.getElementById('additionalPreviews')
  };

  function showError(el, msg) {
    el.textContent = msg;
    el.hidden = false;
  }

  function hideError(el) {
    el.hidden = true;
  }

  function populateCategorySelects() {
    const categories = window.PRODUCT_CATEGORIES || {};
    const options = Object.entries(categories)
      .filter(function (entry) { return entry[0] !== 'homepage'; })
      .map(function (entry) {
        return '<option value="' + entry[0] + '">' + entry[1].label + '</option>';
      }).join('');

    els.productCategory.innerHTML = options;
    els.categoryFilter.innerHTML = '<option value="">All categories</option>' + options;
  }

  function switchView(view) {
    document.querySelectorAll('.nav-item').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-view') === view);
    });
    els.productsView.hidden = view !== 'products';
    els.addView.hidden = view !== 'add';
    els.viewTitle.textContent = view === 'add' ? (document.getElementById('editFirestoreId').value ? 'Edit Product' : 'Add Product') : 'Products';
  }

  function resetForm() {
    els.productForm.reset();
    document.getElementById('editFirestoreId').value = '';
    document.getElementById('editProductId').value = '';
    document.getElementById('productInStock').checked = true;
    primaryFile = null;
    additionalFiles = [];
    preservedPrimary = null;
    preservedAdditional = [];
    els.primaryImageFile.value = '';
    els.additionalImageFiles.value = '';
    els.primaryImagePreview.hidden = true;
    els.primaryImagePreview.src = '';
    els.primaryUploadPlaceholder.hidden = false;
    els.additionalPreviews.innerHTML = '';
    hideError(els.formError);
    hideError(els.formSuccess);
    document.getElementById('saveProductBtn').innerHTML = '<i class="fas fa-save"></i> Save Product';
    document.getElementById('saveProductBtn').disabled = false;
  }

  function showPrimaryPreview(fileOrUrl) {
    if (fileOrUrl instanceof File) {
      const reader = new FileReader();
      reader.onload = function (e) {
        els.primaryImagePreview.src = e.target.result;
        els.primaryImagePreview.hidden = false;
        els.primaryUploadPlaceholder.hidden = true;
      };
      reader.readAsDataURL(fileOrUrl);
    } else if (typeof fileOrUrl === 'string' && fileOrUrl) {
      els.primaryImagePreview.src = fileOrUrl;
      els.primaryImagePreview.hidden = false;
      els.primaryUploadPlaceholder.hidden = true;
    }
  }

  function renderAdditionalPreviews() {
    els.additionalPreviews.innerHTML = '';
    additionalFiles.forEach(function (file, idx) {
      const reader = new FileReader();
      reader.onload = function (e) {
        const wrap = document.createElement('div');
        wrap.style.position = 'relative';
        wrap.innerHTML = '<img src="' + e.target.result + '" alt=""><button type="button" class="btn btn-ghost btn-sm" style="position:absolute;top:2px;right:2px;padding:0.15rem 0.35rem;font-size:0.7rem;" data-idx="' + idx + '">&times;</button>';
        wrap.querySelector('button').onclick = function () {
          const i = parseInt(this.getAttribute('data-idx'), 10);
          additionalFiles.splice(i, 1);
          renderAdditionalPreviews();
        };
        els.additionalPreviews.appendChild(wrap);
      };
      reader.readAsDataURL(file);
    });
  }

  function setupUploadZones() {
    els.primaryUploadZone.addEventListener('click', function () {
      els.primaryImageFile.click();
    });

    els.primaryImageFile.addEventListener('change', function () {
      if (els.primaryImageFile.files[0]) {
        primaryFile = els.primaryImageFile.files[0];
        showPrimaryPreview(primaryFile);
      }
    });

    els.additionalUploadZone.addEventListener('click', function () {
      els.additionalImageFiles.click();
    });

    els.additionalImageFiles.addEventListener('change', function () {
      Array.from(els.additionalImageFiles.files).forEach(function (f) {
        additionalFiles.push(f);
      });
      els.additionalImageFiles.value = '';
      renderAdditionalPreviews();
    });

    [els.primaryUploadZone, els.additionalUploadZone].forEach(function (zone) {
      zone.addEventListener('dragover', function (e) {
        e.preventDefault();
        zone.classList.add('dragover');
      });
      zone.addEventListener('dragleave', function () {
        zone.classList.remove('dragover');
      });
      zone.addEventListener('drop', function (e) {
        e.preventDefault();
        zone.classList.remove('dragover');
        const files = Array.from(e.dataTransfer.files).filter(function (f) {
          return f.type.startsWith('image/');
        });
        if (!files.length) return;
        if (zone === els.primaryUploadZone) {
          primaryFile = files[0];
          showPrimaryPreview(primaryFile);
        } else {
          additionalFiles = additionalFiles.concat(files);
          renderAdditionalPreviews();
        }
      });
    });

    document.getElementById('productImage').addEventListener('input', function () {
      const val = this.value.trim();
      if (val && !primaryFile) showPrimaryPreview(val);
    });
  }

  async function resolveProductImages() {
    let primaryImage = document.getElementById('productImage').value.trim();
    const imagesRaw = document.getElementById('productImages').value;
    let extraUrls = imagesRaw ? imagesRaw.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [];

    const saveBtn = document.getElementById('saveProductBtn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Compressing...';

    try {
      if (primaryFile) {
        primaryImage = await window.ImageUtils.compressFileToDataUrl(primaryFile);
      } else if (!primaryImage && preservedPrimary) {
        primaryImage = preservedPrimary;
      }

      if (additionalFiles.length) {
        for (let i = 0; i < additionalFiles.length; i++) {
          extraUrls.push(await window.ImageUtils.compressFileToDataUrl(additionalFiles[i]));
        }
      }

      extraUrls = extraUrls.concat(preservedAdditional);
    } finally {
      saveBtn.disabled = false;
      saveBtn.innerHTML = document.getElementById('editFirestoreId').value
        ? '<i class="fas fa-save"></i> Update Product'
        : '<i class="fas fa-save"></i> Save Product';
    }

    if (!primaryImage) {
      throw new Error('Please upload a primary image or enter an existing filename like 51a.jpg.');
    }

    const allImages = [primaryImage].concat(extraUrls.filter(function (u) { return u && u !== primaryImage; }));
    const sanitized = window.ImageUtils.sanitizeProductImages(primaryImage, allImages);
    return sanitized;
  }

  function buildStaticProductsList() {
    staticProductsList = [];
    if (window.SEARCH_INDEX) {
      window.SEARCH_INDEX.forEach(function (p) {
        staticProductsList.push(window.ProductsService.normalizeProduct(Object.assign({}, p, {
          isStatic: true,
          category: p.category || window.getCategoryByProductId(p.id) || 'general'
        })));
      });
    }
  }

  async function loadProductsTable() {
    buildStaticProductsList();
    let dynamic = [];
    if (window.isFirebaseConfigured && window.isFirebaseConfigured()) {
      try {
        dynamic = await window.ProductsService.fetchAllProductsAdmin();
      } catch (err) {
        console.warn('Could not load Firestore products:', err);
      }
    }

    const all = staticProductsList.concat(dynamic.filter(function (p) { return p.active !== false; }));
    renderProductsTable(all);
  }

  function getCategoryOrder() {
    return Object.keys(window.PRODUCT_CATEGORIES || {});
  }

  function renderProductRow(p) {
    const isStatic = p.isStatic;
    const badge = isStatic
      ? '<span class="badge badge-static">Static</span>'
      : '<span class="badge badge-dynamic">Dynamic</span>';
    const actions = isStatic
      ? '<span style="color:var(--muted);font-size:0.85rem;">Read-only</span>'
      : '<button class="btn btn-ghost btn-sm btn-icon edit-btn" data-id="' + p.firestoreId + '" title="Edit"><i class="fas fa-edit"></i></button>' +
        '<button class="btn btn-ghost btn-sm btn-icon delete-btn" data-id="' + p.firestoreId + '" data-name="' + (p.name || '').replace(/"/g, '&quot;') + '" title="Delete"><i class="fas fa-trash" style="color:#dc2626;"></i></button>';

    return '<tr>' +
      '<td><img src="' + (p.image || 'logo.jpg') + '" alt="" class="product-thumb" onerror="this.src=\'logo.jpg\'"></td>' +
      '<td><strong>' + (p.name || '') + '</strong><br><small style="color:var(--muted);">ID: ' + p.id + '</small></td>' +
      '<td>$' + Number(p.price).toFixed(2) + '</td>' +
      '<td>' + badge + '</td>' +
      '<td style="display:flex;gap:0.35rem;">' + actions + '</td>' +
      '</tr>';
  }

  function attachProductRowActions(container) {
    container.querySelectorAll('.edit-btn').forEach(function (btn) {
      btn.onclick = function () { openEditForm(btn.getAttribute('data-id')); };
    });

    container.querySelectorAll('.delete-btn').forEach(function (btn) {
      btn.onclick = function () {
        deleteTarget = { id: btn.getAttribute('data-id'), name: btn.getAttribute('data-name') };
        els.deleteModalText.textContent = 'Delete "' + deleteTarget.name + '"? This will remove it from the store.';
        els.deleteModal.hidden = false;
      };
    });
  }

  function renderProductsTable(products) {
    const search = (els.productSearch.value || '').toLowerCase();
    const catFilter = els.categoryFilter.value;

    const filtered = products.filter(function (p) {
      const name = (p.name || '').toLowerCase();
      if (search && name.indexOf(search) === -1) return false;
      if (catFilter && p.category !== catFilter) return false;
      return true;
    });

    if (!filtered.length) {
      els.productsByCategory.innerHTML = '<div class="empty-state">No products found</div>';
      return;
    }

    const grouped = {};
    filtered.forEach(function (p) {
      const cat = p.category || 'general';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(p);
    });

    const sections = [];
    getCategoryOrder().forEach(function (catKey) {
      const items = grouped[catKey];
      if (!items || !items.length) return;

      sections.push(
        '<section class="category-section" data-category="' + catKey + '">' +
          '<h3 class="category-section-title">' + window.getCategoryLabel(catKey) +
          ' <span class="category-count">(' + items.length + ')</span></h3>' +
          '<div class="table-wrap">' +
            '<table class="data-table">' +
              '<thead><tr>' +
                '<th>Image</th><th>Name</th><th>Price</th><th>Type</th><th>Actions</th>' +
              '</tr></thead>' +
              '<tbody>' + items.map(renderProductRow).join('') + '</tbody>' +
            '</table>' +
          '</div>' +
        '</section>'
      );
    });

    // Any products with unknown categories
    Object.keys(grouped).forEach(function (catKey) {
      if (getCategoryOrder().indexOf(catKey) !== -1) return;
      const items = grouped[catKey];
      sections.push(
        '<section class="category-section" data-category="' + catKey + '">' +
          '<h3 class="category-section-title">' + window.getCategoryLabel(catKey) +
          ' <span class="category-count">(' + items.length + ')</span></h3>' +
          '<div class="table-wrap">' +
            '<table class="data-table">' +
              '<thead><tr>' +
                '<th>Image</th><th>Name</th><th>Price</th><th>Type</th><th>Actions</th>' +
              '</tr></thead>' +
              '<tbody>' + items.map(renderProductRow).join('') + '</tbody>' +
            '</table>' +
          '</div>' +
        '</section>'
      );
    });

    els.productsByCategory.innerHTML = sections.join('');
    attachProductRowActions(els.productsByCategory);
  }

  async function openEditForm(firestoreId) {
    const products = await window.ProductsService.fetchAllProductsAdmin();
    const product = products.find(function (p) { return p.firestoreId === firestoreId || String(p.id) === firestoreId; });
    if (!product) return;

    document.getElementById('editFirestoreId').value = product.firestoreId || String(product.id);
    document.getElementById('editProductId').value = product.id;
    document.getElementById('productName').value = product.name || '';
    document.getElementById('productPrice').value = product.price || '';
    document.getElementById('productCategory').value = product.category || '';

    preservedPrimary = null;
    preservedAdditional = [];
    if (window.ImageUtils && window.ImageUtils.isDataUrl(product.image)) {
      preservedPrimary = product.image;
      document.getElementById('productImage').value = '';
      document.getElementById('productImage').placeholder = 'Stored in Firestore — upload a new file to replace';
    } else {
      document.getElementById('productImage').value = product.image || '';
      document.getElementById('productImage').placeholder = '51a.jpg or https://...';
    }

    const pathExtras = [];
    (product.images || []).forEach(function (url) {
      if (url === product.image) return;
      if (window.ImageUtils && window.ImageUtils.isDataUrl(url)) {
        preservedAdditional.push(url);
      } else if (url) {
        pathExtras.push(url);
      }
    });
    document.getElementById('productImages').value = pathExtras.join(', ');

    showPrimaryPreview(product.image || '');
    primaryFile = null;
    additionalFiles = [];
    els.additionalPreviews.innerHTML = '';
    document.getElementById('productDescription').value = product.description || '';
    document.getElementById('productCompatibility').value = product.compatibility || '';
    document.getElementById('productYear').value = product.year || '';
    document.getElementById('productFeatured').checked = Boolean(product.featured);
    document.getElementById('productInStock').checked = product.inStock !== false;

    document.getElementById('saveProductBtn').innerHTML = '<i class="fas fa-save"></i> Update Product';
    switchView('add');
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    hideError(els.formError);
    hideError(els.formSuccess);

    const category = document.getElementById('productCategory').value;

    let imageData;
    try {
      imageData = await resolveProductImages();
    } catch (err) {
      showError(els.formError, err.message || 'Image processing failed.');
      return;
    }

    const data = {
      name: document.getElementById('productName').value.trim(),
      price: parseFloat(document.getElementById('productPrice').value),
      category: category,
      image: imageData.image,
      images: imageData.images,
      description: document.getElementById('productDescription').value.trim(),
      compatibility: document.getElementById('productCompatibility').value.trim(),
      year: document.getElementById('productYear').value.trim(),
      featured: document.getElementById('productFeatured').checked,
      inStock: document.getElementById('productInStock').checked,
      active: true
    };

    try {
      const editId = document.getElementById('editFirestoreId').value;
      if (editId) {
        await window.ProductsService.updateProduct(editId, data);
        showError(els.formSuccess, 'Product updated successfully!');
      } else {
        await window.ProductsService.createProduct(data);
        showError(els.formSuccess, 'Product created successfully!');
      }
      els.formSuccess.hidden = false;
      resetForm();
      await loadProductsTable();
      setTimeout(function () { switchView('products'); }, 1200);
    } catch (err) {
      showError(els.formError, err.message || 'Failed to save product.');
    }
  }

  function showDashboard(user) {
    els.loginScreen.hidden = true;
    els.dashboard.hidden = false;
    els.loginScreen.style.display = 'none';
    els.dashboard.style.display = 'flex';
    els.adminEmail.textContent = user.email;

    if (!window.isFirebaseConfigured || !window.isFirebaseConfigured()) {
      els.configWarning.hidden = false;
    }

    loadProductsTable();
  }

  function showLogin() {
    els.loginScreen.hidden = false;
    els.dashboard.hidden = true;
    els.loginScreen.style.display = '';
    els.dashboard.style.display = 'none';
  }

  // Event listeners
  els.loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    hideError(els.loginError);
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const submitBtn = els.loginForm.querySelector('button[type="submit"]');
    const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';

    try {
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing In...';
      }

      const user = await window.ProductsService.signInAdmin(email, password);
      if (user) {
        showDashboard(user);
      }
    } catch (err) {
      showError(els.loginError, err.message || 'Sign in failed.');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
      }
    }
  });

  els.logoutBtn.addEventListener('click', async function () {
    await window.ProductsService.signOutAdmin();
    showLogin();
  });

  document.querySelectorAll('.nav-item').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.getAttribute('data-view') === 'add') resetForm();
      switchView(btn.getAttribute('data-view'));
    });
  });

  els.productForm.addEventListener('submit', handleFormSubmit);
  els.cancelEditBtn.addEventListener('click', function () { resetForm(); switchView('products'); });
  els.productSearch.addEventListener('input', loadProductsTable);
  els.categoryFilter.addEventListener('change', loadProductsTable);

  els.confirmDeleteBtn.addEventListener('click', async function () {
    if (!deleteTarget) return;
    try {
      await window.ProductsService.deleteProduct(deleteTarget.id);
      els.deleteModal.hidden = true;
      deleteTarget = null;
      await loadProductsTable();
    } catch (err) {
      alert(err.message || 'Delete failed.');
    }
  });

  els.cancelDeleteBtn.addEventListener('click', function () {
    els.deleteModal.hidden = true;
    deleteTarget = null;
  });

  // Init
  populateCategorySelects();
  setupUploadZones();

  // Load search index for static products display in admin
  const script = document.createElement('script');
  script.src = 'search-data.js';
  script.onload = function () {
    window.ProductsService.onAuthStateChanged(function (user) {
      if (user) showDashboard(user);
      else showLogin();
    });
  };
  document.head.appendChild(script);
})();
