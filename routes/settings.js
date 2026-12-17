const express = require('express');
const { db } = require('../database/db');

const router = express.Router();

router.get('/', (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  res.json(Object.fromEntries(rows.map((row) => [row.key, row.value])));
});

router.get('/export/all', (_req, res) => {
  const data = {
    products: db.prepare('SELECT * FROM products ORDER BY name').all(),
    sales: db.prepare('SELECT * FROM sales ORDER BY datetime(created_at) DESC').all(),
    ingredients: db.prepare('SELECT * FROM ingredients').all(),
    recipes: db.prepare('SELECT * FROM recipes').all(),
    stock_movements: db.prepare('SELECT * FROM stock_movements ORDER BY id DESC').all(),
    sale_payments: db.prepare('SELECT * FROM sale_payments ORDER BY paid_at DESC, id DESC').all(),
    expenses: db.prepare('SELECT * FROM expenses ORDER BY datetime(purchased_at) DESC, id DESC').all(),
    cash_transactions: db.prepare('SELECT * FROM cash_transactions ORDER BY datetime(transaction_date) DESC, id DESC').all(),
    calculations: db.prepare('SELECT * FROM profit_calculations ORDER BY datetime(created_at) DESC').all(),
    settings: db.prepare('SELECT * FROM settings ORDER BY key').all(),
    exported_at: new Date().toISOString()
  };
  res.setHeader('Content-Disposition', 'attachment; filename="bagus-bakery-data.json"');
  res.json(data);
});

router.get('/:key', (req, res) => {
  const row = db.prepare('SELECT key, value FROM settings WHERE key = ?').get(req.params.key);
  if (!row) return res.status(404).json({ error: 'Pengaturan tidak ditemukan' });
  return res.json(row);
});

router.put('/:key', (req, res, next) => {
  try {
    const value = typeof req.body.value === 'string' ? req.body.value : JSON.stringify(req.body.value);
    db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `).run(req.params.key, value);
    res.json({ key: req.params.key, value });
  } catch (error) {
    next(error);
  }
});

router.post('/reset-data', (req, res, next) => {
  try {
    if (req.body.confirmation !== 'HAPUS') {
      throw Object.assign(new Error('Ketik HAPUS untuk menghapus data'), { status: 400 });
    }
    const reset = db.transaction(() => {
      db.prepare('DELETE FROM stock_movements').run();
      db.prepare('DELETE FROM recipes').run();
      db.prepare('DELETE FROM ingredients').run();
      db.prepare('UPDATE products SET stock=0').run();
      db.prepare('DELETE FROM sales').run();
      db.prepare('DELETE FROM expenses').run();
      db.prepare('DELETE FROM cash_transactions').run();
      db.prepare('DELETE FROM profit_calculations').run();
    });
    reset();
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
