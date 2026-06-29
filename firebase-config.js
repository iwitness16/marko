/**
 * 86PARTS — Firebase configuration
 */
window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDL_eGT0cFe8CvSHaLKFdYVc7Xyufon798',
  authDomain: 'parts-e6709.firebaseapp.com',
  projectId: 'parts-e6709',
  storageBucket: 'parts-e6709.firebasestorage.app',
  messagingSenderId: '981362480367',
  appId: '1:981362480367:web:f86bc86134901f9c42771a',
  measurementId: 'G-7VXZ51WY9V'
};

/** Emails allowed to access the admin dashboard */
window.ADMIN_EMAILS = [
  '86partz.official@gmail.com'
];

/** Live site domain (for docs / reference) */
window.SITE_DOMAIN = '86partz.com';

window.isFirebaseConfigured = function () {
  const cfg = window.FIREBASE_CONFIG;
  return cfg && cfg.apiKey && cfg.projectId && cfg.projectId !== 'YOUR_PROJECT_ID';
};
