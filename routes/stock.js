const express = require('express');
const { db } = require('../database/db');
const router = express.Router();

// Quantities are stored as thousandths of the chosen unit.
function quantity(value) {
  const raw = String(value ?? '').trim().replace(',', '.');
  if (!/^\d{1,9}(\.\d{1,3})?$/.test(raw)) {
    throw Object.assign(new Error('Gunakan jumlah positif atau nol, maksimal 3 desimal.'), { status: 400 });
  }
  return Math.round(Number(raw) * 1000);
}

function material(body) {
  const name = String(body.name || '').trim();
  const unit = String(body.unit || '').trim();
  if (!name || name.length > 80 || !unit || unit.length > 16) {
    throw Object.assign(new Error('Isi nama bahan dan satuan yang valid.'), { status: 400 });
  }
  return { name, unit, minimum: quantity(body.minimum) };
}

function record(id, delta, note) {
  db.prepare('INSERT INTO stock_movements(ingredient_id,delta,note) VALUES(?,?,?)').run(id, delta, note);
}

router.get('/', (req, res) => {
  const items = db.prepare(`
    SELECT i.id, i.name, i.unit, i.minimum / 1000.0 AS minimum,
      COALESCE(SUM(m.delta),0) / 1000.0 AS balance
    FROM ingredients i LEFT JOIN stock_movements m ON i.id = m.ingredient_id
    GROUP BY i.id ORDER BY balance <= i.minimum / 1000.0 DESC, i.name COLLATE NOCASE
  `).all();
  const movements = db.prepare(`
    SELECT i.name, i.unit, m.delta / 1000.0 AS delta, m.note, m.created_at
    FROM stock_movements m JOIN ingredients i ON i.id = m.ingredient_id
    ORDER BY m.id DESC LIMIT ?
  `).all(req.query.history === 'all' ? -1 : 50);
  res.json({ items, movements });
});

router.post('/', (req, res) => {
  const { name, unit, minimum } = material(req.body);
  const initial = quantity(req.body.initial);
  const id = db.transaction(() => {
    const result = db.prepare('INSERT INTO ingredients(name,unit,minimum) VALUES(?,?,?)').run(name, unit, minimum);
    if (initial) record(result.lastInsertRowid, initial, 'Stok awal');
    return result.lastInsertRowid;
  })();
  res.status(201).json({ id });
});

function invalid(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

function recipeItems(rows) {
  if (!Array.isArray(rows) || !rows.length) invalid('Pilih minimal satu bahan.');
  const seen = new Set();
  return rows.map(row => {
    const id = row?.id;
    if (!Number.isSafeInteger(id) || !db.prepare('SELECT 1 FROM ingredients WHERE id=?').get(id)) {
      invalid('Pilih bahan dari Stok Bahan.');
    }
    if (seen.has(id)) invalid('Gabungkan jumlah bahan yang sama dalam satu baris.');
    seen.add(id);
    const amount = quantity(row.amount);
    if (!amount) invalid('Takaran bahan harus lebih dari nol.');
    return { id, amount };
  });
}

router.get('/recipes', (_req, res) => {
  const rows = db.prepare('SELECT * FROM recipes ORDER BY name COLLATE NOCASE').all();
  res.json(rows.map(row => ({ ...row, ingredients: JSON.parse(row.ingredients) })));
});

function saveRecipe(req, res) {
  const name = String(req.body.name || '').trim();
  if (!name || name.length > 80 || name.toLowerCase() === 'lainnya') invalid('Isi nama resep selain Lainnya.');
  db.transaction(() => {
    const items = JSON.stringify(recipeItems(req.body.ingredients));
    if (req.params.id) {
      const result = db.prepare('UPDATE recipes SET name=?, ingredients=?, revision=revision+1 WHERE id=? AND revision=?')
        .run(name, items, req.params.id, req.body.revision);
      if (!result.changes) invalid('Resep berubah. Muat ulang halaman.', 409);
    } else {
      db.prepare('INSERT INTO recipes(name,ingredients) VALUES(?,?)').run(name, items);
    }
  }).immediate();
  res.status(req.params.id ? 200 : 201).json({ ok: true });
}

router.post('/recipes', saveRecipe);
router.put('/recipes/:id', saveRecipe);
router.delete('/recipes/:id', (req, res) => {
  if (!db.prepare('DELETE FROM recipes WHERE id=?').run(req.params.id).changes) invalid('Resep tidak ditemukan.', 404);
  res.json({ ok: true });
});

router.post('/production', (req, res) => {
  db.transaction(() => {
    const { recipe_id, revision, multiplier } = req.body;
    let items, note;
    if (recipe_id === null) {
      items = recipeItems(req.body.ingredients);
      const name = String(req.body.name || '').trim().slice(0, 80);
      note = name ? 'Lainnya · ' + name : 'Lainnya';
    } else {
      const recipe = db.prepare('SELECT * FROM recipes WHERE id=?').get(recipe_id);
      if (!recipe || recipe.revision !== revision) invalid('Resep berubah. Muat ulang halaman.', 409);
      const factor = quantity(multiplier);
      if (!factor) invalid('Jumlah resep harus lebih dari nol.');
      items = JSON.parse(recipe.ingredients).map(({ id, amount }) => {
        const scaled = amount * factor;
        if (!Number.isSafeInteger(scaled) || scaled % 1000) invalid('Sesuaikan jumlah resep agar takaran maksimal 3 desimal.');
        return { id, amount: scaled / 1000 };
      });
      note = recipe.name + ' × ' + (factor / 1000).toLocaleString('id-ID');
    }
    const balance = db.prepare(`
      SELECT i.name, i.unit, COALESCE(SUM(m.delta),0) AS available
      FROM ingredients i LEFT JOIN stock_movements m ON i.id=m.ingredient_id WHERE i.id=? GROUP BY i.id
    `);
    for (const item of items) {
      const material = balance.get(item.id);
      if (!material) invalid('Bahan tidak ditemukan. Periksa resep.');
      if (material.available < item.amount) invalid(`Stok ${material.name} kurang. Tersedia ${material.available / 1000} ${material.unit}.`, 409);
      record(item.id, -item.amount, 'Produksi · ' + note);
    }
  }).immediate();
  res.status(201).json({ ok: true });
});

router.put('/:id', (req, res) => {
  const { name, unit, minimum } = material(req.body);
  const updated = db.prepare('UPDATE ingredients SET name=?, minimum=? WHERE id=? AND unit=?').run(name, minimum, req.params.id, unit);
  if (!updated.changes) return res.status(400).json({ error: 'Bahan tidak ditemukan atau satuan berbeda.' });
  res.json({ ok: true });
});

router.post('/:id/movements', (req, res) => {
  const { type, amount, note } = req.body;
  const qty = quantity(amount);
  if (!['in', 'out'].includes(type) || !qty) return res.status(400).json({ error: 'Masukkan jumlah lebih dari nol.' });
  const delta = type === 'in' ? qty : -qty;
  db.transaction(() => {
    const item = db.prepare('SELECT * FROM ingredients WHERE id=?').get(req.params.id);
    if (!item) throw Object.assign(new Error('Bahan tidak ditemukan.'), { status: 404 });
    const balance = db.prepare('SELECT COALESCE(SUM(delta),0) FROM stock_movements WHERE ingredient_id=?').pluck().get(item.id);
    if (balance + delta < 0) throw Object.assign(new Error('Jumlah melebihi stok yang tersedia.'), { status: 400 });
    record(item.id, delta, String(note || '').trim().slice(0, 180));
  }).immediate();
  res.status(201).json({ ok: true });
});

router.use((error, _req, res, next) => {
  if (error.code === 'SQLITE_CONSTRAINT_UNIQUE' && req.path.startsWith('/recipes')) {
    return res.status(409).json({ error: 'Nama resep sudah ada.' });
  }
  if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Nama bahan sudah ada.' });
  next(error);
});

module.exports = router;
