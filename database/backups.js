const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const folder = path.join(__dirname, 'backups');
const tables = ['products', 'sales', 'sale_payments', 'expenses', 'cash_transactions',
  'profit_calculations', 'settings', 'ingredients', 'stock_movements'];
const pattern = /^(auto|manual|before|daily|weekly)-(\d{13})\.sqlite$/;
const autoName = 'auto.sqlite';
let recovered = null;
let lastError = null;

function list() {
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder, { withFileTypes: true }).filter(entry => entry.isFile() &&
    (entry.name === autoName || pattern.test(entry.name))).map(({ name }) => {
    const info = fs.statSync(path.join(folder, name));
    const [, type, timestamp] = pattern.exec(name) || [name, 'auto', info.mtimeMs];
    return { name, type, time: Number(timestamp), bytes: info.size };
  }).sort((a, b) => b.time - a.time);
}

function inspect(file, snapshot) {
  if (!fs.statSync(file).size) return false;
  const source = new Database(file, { readonly: true, fileMustExist: true });
  try {
    if (source.pragma('quick_check', { simple: true }) !== 'ok') return false;
    if (!snapshot) return true;
    const names = source.prepare("SELECT name FROM sqlite_master WHERE type='table'").pluck().all();
    return tables.every(table => names.includes(table)) && !source.pragma('foreign_key_check').length
      && source.pragma('table_info(sales)').some(column => column.name === 'due_date');
  } finally {
    source.close();
  }
}

function valid(file, snapshot = true) {
  try { return inspect(file, snapshot); }
  catch (error) {
    if (['SQLITE_CORRUPT', 'SQLITE_NOTADB'].includes(error.code)) return false;
    throw error;
  }
}

function recover(file) {
  const exists = fs.existsSync(file);
  if (exists && valid(file, false)) return;
  const copies = list();
  if (!exists && !copies.length && !fs.existsSync(file + '-wal')) return;
  const copy = copies.find(item => valid(path.join(folder, item.name)));
  if (!copy) throw new Error('Database tidak utuh dan tidak ada cadangan yang valid. File asli dipertahankan.');
  const staged = file + '.recovering';
  fs.copyFileSync(path.join(folder, copy.name), staged);
  if (!valid(staged)) throw new Error('Salinan pemulihan tidak valid.');
  const archive = fs.mkdtempSync(path.join(folder, 'damaged-'));
  for (const suffix of ['-shm', '-wal', '']) {
    if (fs.existsSync(file + suffix)) fs.renameSync(file + suffix, path.join(archive, path.basename(file) + suffix));
  }
  fs.renameSync(staged, file);
  recovered = copy;
  console.warn('Database dipulihkan dari', copy.name, 'File lama disimpan di', archive);
}

function save(db, type, now = Date.now()) {
  fs.mkdirSync(folder, { recursive: true });
  const name = type === 'auto' ? autoName : type + '-' + now + '.sqlite';
  const final = path.join(folder, name);
  const pending = final + '.tmp';
  // A stopped process may have left an unfinished copy. Keep the last good file until rename.
  fs.rmSync(pending, { force: true });
  try {
    db.prepare('VACUUM INTO ?').run(pending);
    if (!valid(pending)) throw new Error('Pemeriksaan cadangan gagal.');
    fs.renameSync(pending, final);
  } finally {
    fs.rmSync(pending, { force: true });
  }
  if (type === 'auto') {
    for (const item of list()) {
      if (item.type === 'auto' && item.name !== autoName) fs.unlinkSync(path.join(folder, item.name));
    }
  }
  return name;
}

// Makassar is UTC+8 year-round. The Unix epoch began on a Thursday.
function rotate(db, now = Date.now()) {
  const day = time => Math.floor((time + 8 * 3600000) / 86400000);
  const week = time => Math.floor((day(time) + 3) / 7);
  const copies = list();
  for (const [type, period, keep] of [['daily', day, 7], ['weekly', week, 4]]) {
    const history = copies.filter(copy => copy.type === type);
    const due = !history.some(copy => period(copy.time) === period(now));
    if (due) save(db, type, now);
    for (const old of history.slice(due ? keep - 1 : keep)) fs.unlinkSync(path.join(folder, old.name));
  }
}

function start(db, app) {
  let changes = -1;
  let timer;
  function automatic() {
    clearTimeout(timer);
    timer = null;
    const total = db.prepare('SELECT total_changes()').pluck().get();
    try {
      if (total !== changes) {
        save(db, 'auto');
        changes = total;
      }
      rotate(db);
      lastError = null;
    } catch (error) {
      lastError = 'Pencadangan gagal. Periksa ruang dan izin penyimpanan.';
      console.error(error);
    }
  }
  automatic();
  setInterval(automatic, 60000).unref();
  app.use('/api', (req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      res.on('finish', () => {
        if (res.statusCode >= 400) return;
        if (req.originalUrl === '/api/backups/restore') automatic();
        else if (!timer) timer = setTimeout(automatic, 10000);
      });
    }
    next();
  });
}

function resolveCopy(name, time) {
  const copy = list().find(item => item.name === name);
  if (!copy) throw Object.assign(new Error('Cadangan tidak ditemukan'), { status: 404 });
  if (name === autoName && time !== copy.time) {
    throw Object.assign(new Error('Cadangan otomatis sudah diperbarui. Muat ulang sebelum memulihkan.'), { status: 409 });
  }
  const file = path.join(folder, name);
  if (!valid(file)) throw Object.assign(new Error('Cadangan rusak atau tidak kompatibel'), { status: 400 });
  return file;
}

function restore(db, name, time) {
  const file = resolveCopy(name, time);
  save(db, 'before');
  db.prepare('ATTACH DATABASE ? AS snapshot').run(file);
  try {
    db.transaction(() => {
      const restoreTables = [...tables, 'recipes'];
      for (const table of [...restoreTables].reverse()) db.exec('DELETE FROM main.' + table);
      for (const table of restoreTables) {
        // Older backups lack recipes and the stock tracking columns.
        const source = db.pragma(`snapshot.table_info(${table})`).map(c => c.name);
        if (!source.length && table === 'recipes') continue;
        const columns = db.pragma(`main.table_info(${table})`).map(c => c.name)
          .filter(name => source.includes(name)).join(',');
        db.exec(`INSERT INTO main.${table} (${columns}) SELECT ${columns} FROM snapshot.${table}`);
      }
      db.exec('DELETE FROM main.sqlite_sequence; INSERT INTO main.sqlite_sequence SELECT * FROM snapshot.sqlite_sequence');
      if (db.pragma('main.foreign_key_check').length) throw new Error('Relasi data tidak valid.');
    }).immediate();
  } finally {
    db.exec('DETACH DATABASE snapshot');
  }
}

module.exports = { recover, start, save, rotate, resolveCopy, restore, status: () => ({ copies: list(), recovered, lastError }) };
