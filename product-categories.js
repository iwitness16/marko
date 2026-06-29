/**
 * 86PARTS — Category definitions and routing metadata
 */
window.PRODUCT_CATEGORIES = {
  'engine-drivetrain': {
    label: 'Engine & Drivetrain',
    page: 'engine-drivetrain.html',
    staticIdMin: 301,
    staticIdMax: 310
  },
  'suspension-handling': {
    label: 'Suspension & Handling',
    page: 'suspension-handling.html',
    staticIdMin: 401,
    staticIdMax: 410
  },
  'brakes-wheels': {
    label: 'Brakes & Wheels',
    page: 'brakes-wheels.html',
    staticIdMin: 201,
    staticIdMax: 210
  },
  'exterior-aerodynamics': {
    label: 'Exterior & Aerodynamics',
    page: 'exterior-aerodynamics.html',
    staticIdMin: 501,
    staticIdMax: 510
  },
  'interior-electronics': {
    label: 'Interior & Electronics',
    page: 'interior-electronics.html',
    staticIdMin: 601,
    staticIdMax: 610
  },
  'lighting-electrical': {
    label: 'Lighting & Electrical',
    page: 'lighting-electrical.html',
    staticIdMin: 701,
    staticIdMax: 710
  },
  accessories: {
    label: 'Interior & Exterior Accessories',
    page: 'accessories.html',
    staticIdMin: 801,
    staticIdMax: 810
  },
  general: {
    label: 'General Inventory',
    page: 'general.html',
    staticIdMin: 811,
    staticIdMax: 815
  },
  homepage: {
    label: 'Featured',
    page: 'index.html',
    staticIdMin: 1,
    staticIdMax: 32
  }
};

window.DYNAMIC_PRODUCT_ID_MIN = 9000;

window.getCategoryByProductId = function (productId) {
  const id = Number(productId);
  if (isNaN(id)) return null;

  if (id >= window.DYNAMIC_PRODUCT_ID_MIN) {
    return null; // dynamic products carry category on the document
  }

  for (const [key, cat] of Object.entries(window.PRODUCT_CATEGORIES)) {
    if (id >= cat.staticIdMin && id <= cat.staticIdMax) {
      return key;
    }
  }
  return null;
};

window.getCategoryPage = function (category) {
  return window.PRODUCT_CATEGORIES[category]?.page || 'general.html';
};

window.getCategoryLabel = function (category) {
  return window.PRODUCT_CATEGORIES[category]?.label || category;
};
