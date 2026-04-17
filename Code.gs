// ============================================================
// Code.gs - Google Apps Script Backend
// Sistem Manajemen PR SD
// ============================================================

// ⚙️ KONFIGURASI - Ganti dengan ID milik Anda
const SPREADSHEET_ID = '1Idnefkz-v80sy20EiVYvx3lTKluoAm9LFa0lvpeqseE';
const DRIVE_FOLDER_ID = '1C0fdkoKz4X0j0LlNPpKBwLWvbp8poI3C';
const SHEET_NAME = 'Data_PR';

// 👤 Data akun guru (bisa diperbanyak)
const AKUN_GURU = [
  { username: 'guru1', password: 'pass123', nama: 'Bu Sari' },
  { username: 'admin', password: 'admin123', nama: 'Pak Admin' },
];

// ============================================================
// ROUTER UTAMA
// ============================================================

function doPost(e) {
  const result = handleRequest(e);
  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const result = handleRequest(e);
  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function handleRequest(e) {
  try {
    const params = e.parameter || {};
    // Support form-encoded POST dan GET parameter
    const data = Object.assign({}, params);
    const action = data.action;

    switch (action) {
      case 'uploadPR':    return uploadPR(e);
      case 'loginGuru':   return loginGuru(data);
      case 'getAllPR':    return getAllPR(data);
      case 'beriNilai':   return beriNilai(data);
      case 'getRekap':    return getRekap(data);
      default:            return { success: false, message: 'Action tidak dikenal: ' + action };
    }
  } catch (err) {
    return { success: false, message: 'Server error: ' + err.message };
  }
}

// ============================================================
// ACTION: uploadPR
// Menerima data multipart (file + form fields)
// ============================================================

function uploadPR(e) {
  const params = e.parameter;
  const nama    = params.nama;
  const kelas   = params.kelas;
  const mapel   = params.mapel;
  const tanggal = params.tanggal;

  if (!nama || !kelas || !mapel || !tanggal) {
    return { success: false, message: 'Data tidak lengkap.' };
  }

  // Ambil file dari form
  const fileBlob = e.parameters.file ? e.parameters.file[0] : null;
  if (!fileBlob) return { success: false, message: 'File tidak ditemukan.' };

  // Format nama file: YYYY-MM-DD_Kelas_Nama_Mapel.jpg
  const namaFile = tanggal + '_' + kelas + '_' + nama.replace(/\s+/g, '_') + '_' + mapel + '.jpg';

  // Upload ke Google Drive
  const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  const blob = Utilities.newBlob(
    Utilities.base64Decode(fileBlob),
    'image/jpeg',
    namaFile
  );
  const driveFile = folder.createFile(blob);
  driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const linkDrive = driveFile.getUrl();

  // Simpan ke Spreadsheet
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const timestamp = new Date().toLocaleString('id-ID');
  sheet.appendRow([
    timestamp,   // Timestamp
    nama,        // Nama Siswa
    kelas,       // Kelas
    mapel,       // Mata Pelajaran
    tanggal,     // Tanggal Upload
    namaFile,    // Nama File
    linkDrive,   // Link Drive
    '',          // Nilai
    '',          // Komentar
    'Belum Dinilai' // Status
  ]);

  return { success: true, message: 'PR berhasil dikirim!', namaFile, linkDrive };
}

// ============================================================
// ACTION: loginGuru
// ============================================================

function loginGuru(data) {
  const { username, password } = data;
  if (!username || !password) {
    return { success: false, message: 'Username dan password wajib diisi.' };
  }

  const akun = AKUN_GURU.find(a => a.username === username && a.password === password);
  if (!akun) {
    return { success: false, message: 'Username atau password salah.' };
  }

  // Token sederhana berbasis timestamp (bukan production-grade)
  const token = Utilities.base64Encode(username + ':' + Date.now());
  return { success: true, token, nama: akun.nama, message: 'Login berhasil.' };
}

// ============================================================
// ACTION: getAllPR
// Filter opsional: kelas, mapel, tanggal
// ============================================================

function getAllPR(data) {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const rows  = sheet.getDataRange().getValues();

  if (rows.length <= 1) return { success: true, data: [] };

  const header = rows[0];
  let result = rows.slice(1).map((row, idx) => ({
    rowIndex: idx + 2, // baris di sheet (1-based, +1 untuk header)
    timestamp : row[0],
    nama      : row[1],
    kelas     : row[2],
    mapel     : row[3],
    tanggal   : row[4],
    namaFile  : row[5],
    linkDrive : row[6],
    nilai     : row[7],
    komentar  : row[8],
    status    : row[9],
  }));

  // Filter
  if (data.kelas)  result = result.filter(r => r.kelas  === data.kelas);
  if (data.mapel)  result = result.filter(r => r.mapel  === data.mapel);
  if (data.tanggal) result = result.filter(r => r.tanggal === data.tanggal);

  return { success: true, data: result };
}

// ============================================================
// ACTION: beriNilai
// Update nilai, komentar, status pada baris tertentu
// ============================================================

function beriNilai(data) {
  const { rowIndex, nilai, komentar } = data;
  if (!rowIndex || nilai === undefined) {
    return { success: false, message: 'rowIndex dan nilai wajib diisi.' };
  }

  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const row = parseInt(rowIndex);

  sheet.getRange(row, 8).setValue(nilai);       // Kolom H: Nilai
  sheet.getRange(row, 9).setValue(komentar || ''); // Kolom I: Komentar
  sheet.getRange(row, 10).setValue('Sudah Dinilai'); // Kolom J: Status

  return { success: true, message: 'Nilai berhasil disimpan.' };
}

// ============================================================
// ACTION: getRekap
// Statistik agregat untuk dashboard
// ============================================================

function getRekap(data) {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const rows  = sheet.getDataRange().getValues();

  if (rows.length <= 1) {
    return { success: true, rekap: { total: 0, sudahDinilai: 0, belumDinilai: 0, rataRata: 0, perKelas: {}, perMapel: {} } };
  }

  const dataRows = rows.slice(1);
  let total = dataRows.length;
  let sudahDinilai = 0, belumDinilai = 0;
  let totalNilai = 0, countNilai = 0;
  const perKelas = {}, perMapel = {};

  dataRows.forEach(row => {
    const kelas  = row[2];
    const mapel  = row[3];
    const nilai  = parseFloat(row[7]);
    const status = row[9];

    if (status === 'Sudah Dinilai') sudahDinilai++;
    else belumDinilai++;

    if (!isNaN(nilai)) {
      totalNilai += nilai;
      countNilai++;

      // Rata-rata per kelas
      if (!perKelas[kelas]) perKelas[kelas] = { total: 0, count: 0 };
      perKelas[kelas].total += nilai;
      perKelas[kelas].count++;
    }

    // Jumlah PR per mapel
    if (!perMapel[mapel]) perMapel[mapel] = 0;
    perMapel[mapel]++;
  });

  // Hitung rata-rata per kelas
  const rataPerKelas = {};
  Object.keys(perKelas).forEach(k => {
    rataPerKelas[k] = Math.round((perKelas[k].total / perKelas[k].count) * 10) / 10;
  });

  return {
    success: true,
    rekap: {
      total,
      sudahDinilai,
      belumDinilai,
      rataRata: countNilai > 0 ? Math.round((totalNilai / countNilai) * 10) / 10 : 0,
      perKelas: rataPerKelas,
      perMapel,
    }
  };
}
