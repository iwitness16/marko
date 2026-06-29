/**
 * 86PARTS — Client-side image compression (no Firebase Storage needed).
 * Images are stored as compressed base64 data URLs in Firestore.
 * Pattern adapted from idmilly/lib/imageUtils.ts
 */
(function () {
  'use strict';

  window.MAX_IMAGE_FIELD_LENGTH = 180000;
  window.MAX_PRODUCT_IMAGES = 5;

  function compressImage(file, maxWidth, maxHeight, quality, maxSizeKB) {
    maxWidth = maxWidth || 900;
    maxHeight = maxHeight || 900;
    quality = quality || 0.72;
    maxSizeKB = maxSizeKB || 400;

    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function (e) {
        const img = new Image();
        img.onload = function () {
          let width = img.width;
          let height = img.height;

          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Could not process image.'));
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);

          let q = quality;
          let dataUrl = canvas.toDataURL('image/jpeg', q);

          function checkSize() {
            const sizeKB = (dataUrl.length * 3) / 4 / 1024;
            if (sizeKB > maxSizeKB && q > 0.25) {
              q -= 0.08;
              dataUrl = canvas.toDataURL('image/jpeg', q);
              checkSize();
            } else if (dataUrl.length > window.MAX_IMAGE_FIELD_LENGTH) {
              reject(new Error('Image is still too large after compression. Try a smaller photo or use an existing filename like 51a.jpg instead.'));
            } else {
              resolve(dataUrl);
            }
          }

          checkSize();
        };
        img.onerror = function () { reject(new Error('Failed to load image.')); };
        img.src = e.target.result;
      };
      reader.onerror = function () { reject(new Error('Failed to read file.')); };
      reader.readAsDataURL(file);
    });
  }

  function compressFileToDataUrl(file) {
    if (!file || !file.type.startsWith('image/')) {
      return Promise.reject(new Error('Please select a valid image file.'));
    }
    return compressImage(file);
  }

  function isDataUrl(str) {
    return typeof str === 'string' && str.indexOf('data:image/') === 0;
  }

  function isRemoteOrStaticPath(str) {
    if (!str || typeof str !== 'string') return false;
    const s = str.trim();
    if (isDataUrl(s)) return false;
    return s.indexOf('http://') === 0 || s.indexOf('https://') === 0 || /^[\w.-]+\.(jpg|jpeg|png|webp|gif)$/i.test(s);
  }

  function trimImageField(value) {
    if (!value || typeof value !== 'string') return '';
    const trimmed = value.trim();
    if (!trimmed) return '';
    if (!isDataUrl(trimmed)) return trimmed;
    if (trimmed.length <= window.MAX_IMAGE_FIELD_LENGTH) return trimmed;
    return '';
  }

  function sanitizeProductImages(image, images) {
    const primary = trimImageField(image);
    if (!primary) {
      throw new Error('Primary image is required. Upload an image or enter a filename like 51a.jpg.');
    }

    const list = Array.isArray(images) ? images : [];
    const sanitized = [];
    const seen = new Set();

    [primary].concat(list).forEach(function (url) {
      const t = trimImageField(url);
      if (t && !seen.has(t)) {
        seen.add(t);
        sanitized.push(t);
      }
    });

    if (sanitized.length > window.MAX_PRODUCT_IMAGES) {
      throw new Error('Maximum ' + window.MAX_PRODUCT_IMAGES + ' images per product.');
    }

    return {
      image: sanitized[0],
      images: sanitized
    };
  }

  function downloadDataUrl(dataUrl, filename) {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename || 'product-image.jpg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  window.ImageUtils = {
    compressImage: compressImage,
    compressFileToDataUrl: compressFileToDataUrl,
    isDataUrl: isDataUrl,
    isRemoteOrStaticPath: isRemoteOrStaticPath,
    trimImageField: trimImageField,
    sanitizeProductImages: sanitizeProductImages,
    downloadDataUrl: downloadDataUrl
  };
})();
