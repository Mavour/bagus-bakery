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

router.get('/', (_req, res) => {
  const items = db.prepare(`
    SELECT i.id, i.name, i.unit, i.minimum / 1000.0 AS minimum,
      COALESCE(SUM(m.delta),0) / 1000.0 AS balance
    FROM ingredients i LEFT JOIN stock_movements m ON i.id = m.ingredient_id
    GROUP BY i.id ORDER BY balance <= i.minimum / 1000.0 DESC, i.name COLLATE NOCASE
  `).all();
  const movements = db.prepare(`
    SELECT i.name, i.unit, m.delta / 1000.0 AS delta, m.note, m.created_at
    FROM stock_movements m JOIN ingredients i ON i.id = m.ingredient_id
    ORDER BY m.id DESC LIMIT 50
  `).all();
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
  if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Nama bahan sudah ada.' });
  next(error);
});

module.exports = router;
