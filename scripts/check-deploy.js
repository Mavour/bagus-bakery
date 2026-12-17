// Open both files directly. Importing database/db.js would run startup recovery.
const Database = require('better-sqlite3');
const fs = require('node:fs');
const path = require('node:path');

function open(file) {
  const db = new Database(file, { readonly: true, fileMustExist: true });
  db.pragma('query_only = ON');
  db.exec('BEGIN');
  return db;
}

function findBackup() {
  const dir = path.resolve(__dirname, '../../backups');
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir).filter(f => /^bakery-\d{8}-\d{6}\.sqlite$/.test(f)).sort().reverse();
  for (const file of files) {
    const candidate = path.join(dir, file);
    const db = open(candidate);
    const columns = db.pragma('table_info(expenses)');
    db.close();
    if (columns.length && !columns.some(c => c.name === 'tracks_stock')) return candidate;
  }
}

function check(label, count) {
  console.log(label + ' = ' + count);
  if (count) process.exitCode = 1;
}

function verify(db, backup) {
  check('Kesalahan integritas SQLite', db.pragma('integrity_check').filter(row => row.integrity_check !== 'ok').length);
  check('Relasi data rusak', db.pragma('foreign_key_check').length);
  const count = sql => db.prepare(sql).pluck().get();
  console.log('Nota lama tersimpan =', count('SELECT COUNT(*) FROM expenses WHERE tracks_stock=0'));
  check('Nota lama terhubung ke stok', count(`
    SELECT COUNT(*) FROM expenses e JOIN stock_movements m ON m.expense_id=e.id WHERE e.tracks_stock=0
  `));
  check('Nota Bahan baru tanpa stok masuk', count(`
    SELECT COUNT(*) FROM expenses e LEFT JOIN stock_movements m ON m.expense_id=e.id
    WHERE e.tracks_stock=1 AND e.category='Bahan' AND (m.id IS NULL OR m.delta<=0)
  `));
  if (!backup) {
    console.warn('Backup sebelum pembaruan tidak ditemukan. Kelengkapan data lama belum bisa dipastikan.');
    process.exitCode = 2;
    return;
  }
  console.log('Pembanding:', backup.name);
  if (backup.pragma('table_info(expenses)').some(c => c.name === 'tracks_stock')) {
    throw new Error('Gunakan backup sebelum fitur stok otomatis dipasang.');
  }
  if (backup.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('Backup rusak.');
  const linked = db.prepare(`
    SELECT 1 FROM expenses e LEFT JOIN stock_movements m ON m.expense_id=e.id
    WHERE e.id=? AND (e.tracks_stock<>0 OR m.id IS NOT NULL)
  `);
  let flagged = 0;
  for (const table of ['expenses', 'sales', 'sale_payments', 'products', 'cash_transactions',
    'ingredients', 'stock_movements', 'profit_calculations', 'settings']) {
    const key = table === 'settings' ? 'key' : 'id';
    const lookup = db.prepare(`SELECT * FROM ${table} WHERE ${key}=?`);
    let total = 0, missing = 0, changed = 0;
    for (const old of backup.prepare(`SELECT * FROM ${table}`).iterate()) {
      total++;
      const current = lookup.get(old[key]);
      if (!current) missing++;
      else if (Object.keys(old).some(k => old[k] !== current[k])) changed++;
      if (table === 'expenses' && linked.get(old.id)) flagged++;
    }
    console.log(`${table} | lama ${total} | hilang ${missing} | berubah ${changed}`);
    if (missing || changed) process.exitCode = 1;
  }
  check('Nota dari backup yang ditandai otomatis atau terhubung ke stok', flagged);
  if (!process.exitCode) console.log('OK — semua baris lama cocok dengan backup dan nota lama tidak terhubung ke stok.');
  else console.warn('Periksa perbedaan, termasuk transaksi yang sengaja diedit atau dihapus setelah backup.');
}

let live, backup;
try {
  live = open(path.resolve(__dirname, '../database/bagus-bakery.sqlite'));
  const file = process.argv[2] || findBackup();
  if (file) backup = open(file);
  verify(live, backup);
} catch (error) {
  console.error('Pemeriksaan tidak selesai:', error.message);
  process.exitCode = 2;
} finally {
  backup?.close();
  live?.close();
}
