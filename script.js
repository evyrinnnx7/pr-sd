// ============================================================
// script.js - Shared JavaScript
// Sistem Manajemen PR SD
// ============================================================

// ⚙️ Ganti URL ini setelah deploy Google Apps Script sebagai Web App
const API_URL = 'https://script.google.com/macros/s/AKfycbzpPQ_A3xjS1rzpnn3MpflRkIRHr6MpPvhin6RhTOoSttsuNmD6ZgnAf5dF5D56CLhk_g/exec';

// ============================================================
// TOAST NOTIFICATION
// ============================================================

/**
 * Tampilkan toast notification di atas layar
 * @param {string} message - Pesan yang ditampilkan
 * @param {'success'|'error'|'info'} type - Jenis notifikasi
 */
function showToast(message, type = 'info') {
  const colors = {
    success: 'bg-green-500',
    error:   'bg-red-500',
    info:    'bg-blue-500',
  };

  const toast = document.createElement('div');
  toast.className = `fixed top-4 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-xl text-white font-semibold shadow-lg text-sm transition-all duration-300 ${colors[type]}`;
  toast.textContent = message;
  document.body.appendChild(toast);

  // Animasi masuk
  setTimeout(() => toast.classList.add('opacity-100'), 10);

  // Hapus setelah 3 detik
  setTimeout(() => {
    toast.classList.add('opacity-0');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ============================================================
// LOADING SPINNER
// ============================================================

function showLoading(show) {
  const el = document.getElementById('loadingSpinner');
  if (el) el.classList.toggle('hidden', !show);
}

// ============================================================
// SESSION GURU (localStorage)
// ============================================================

function setSession(token, nama) {
  localStorage.setItem('guru_token', token);
  localStorage.setItem('guru_nama', nama);
}

function getSession() {
  return {
    token: localStorage.getItem('guru_token'),
    nama:  localStorage.getItem('guru_nama'),
  };
}

function clearSession() {
  localStorage.removeItem('guru_token');
  localStorage.removeItem('guru_nama');
}

function isLoggedIn() {
  return !!localStorage.getItem('guru_token');
}

// ============================================================
// API HELPER
// ============================================================

/**
 * Kirim request ke Apps Script
 * @param {string} action - Nama action
 * @param {object} body - Data yang dikirim
 * @param {string} method - 'GET' atau 'POST'
 */
async function apiCall(action, body = {}, method = 'POST') {
  try {
    let url = API_URL;
    let options = { method };

    if (method === 'GET') {
      const params = new URLSearchParams({ action, ...body });
      url += '?' + params.toString();
      options.redirect = 'follow';
    } else {
      // Apps Script tidak support JSON body di doPost, gunakan form-encoded
      const params = new URLSearchParams({ action, ...body });
      options.body = params.toString();
      options.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
      options.redirect = 'follow';
    }

    const res = await fetch(url, options);
    const text = await res.text();
    // Apps Script kadang return HTML saat error, coba parse JSON
    try {
      return JSON.parse(text);
    } catch {
      console.error('Response bukan JSON:', text);
      return { success: false, message: 'Response tidak valid dari server.' };
    }
  } catch (err) {
    console.error('API Error:', err);
    return { success: false, message: 'Gagal terhubung ke server.' };
  }
}

// ============================================================
// VALIDASI FILE
// ============================================================

/**
 * Validasi file upload (tipe & ukuran)
 * @param {File} file
 * @returns {{ valid: boolean, message: string }}
 */
function validateFile(file) {
  const allowedTypes = ['image/jpeg', 'image/png'];
  const maxSize = 5 * 1024 * 1024; // 5MB

  if (!allowedTypes.includes(file.type)) {
    return { valid: false, message: 'File harus berformat JPG atau PNG.' };
  }
  if (file.size > maxSize) {
    return { valid: false, message: 'Ukuran file maksimal 5MB.' };
  }
  return { valid: true, message: '' };
}

/**
 * Konversi File ke Base64
 * @param {File} file
 * @returns {Promise<string>}
 */
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result.split(',')[1]); // hapus prefix data:...
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ============================================================
// FORMAT TANGGAL
// ============================================================

function getTodayDate() {
  return new Date().toISOString().split('T')[0]; // YYYY-MM-DD
}
