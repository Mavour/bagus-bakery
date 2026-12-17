const express = require('express');
const { db } = require('../database/db');

const router = express.Router();

const allowedCategories = new Set(['Bahan', 'Kemasan', 'Operasional', 'Lainnya']);

function validateExpense(body) {
  const name = String(body.name || '').trim();
  const category = allowedCategories.has(body.category) ? body.category : 'Bahan';
  const quantity = String(body.quantity || '').trim();
  const amount = Number(body.amount);
  const shopName = String(body.shop_name || '').trim();
  const notes = String(body.notes || '').trim();
  const purchasedAt = body.purchased_at ? new Date(body.purchased_at) : new Date();

  if (!name) throw Object.assign(new Error('Nama bahan wajib diisi'), { status: 400 });
  if (!Number.isFinite(amount) || amount < 0) throw Object.assign(new Error('Nominal belanja tidak valid'), { status: 400 });
  if (Number.isNaN(purchasedAt.getTime())) throw Object.assign(new Error('Tanggal belanja tidak valid'), { status: 400 });

  return {
    name,
    category,
    quantity,
    amount: Math.round(amount),
    shop_name: shopName,
    notes,
    purchased_at: purchasedAt.toISOString().slice(0, 19).replace('T', ' ')
  };
}

router.get('/', (req, res) => {
  const limit = req.query.limit === 'all' ? -1 : Math.min(Number(req.query.limit || 500), 1000);
  const rows = db.prepare('SELECT * FROM expenses ORDER BY datetime(purchased_at) DESC, id DESC LIMIT ?').all(limit);
  res.json(rows);
});

function syncIngredient(id, expense, previous) {
  if (previous && !previous.tracks_stock) return;
  const old = db.prepare('SELECT * FROM stock_movements WHERE expense_id=?').get(id);
  if (expense?.category === 'Bahan') {
    const match = /^(\d{1,9}(?:[.,]\d{1,3})?)\s*([^\d\s.,].{0,15})$/.exec(expense.quantity);
    const delta = match && Math.round(Number(match[1].replace(',', '.')) * 1000);
    if (!delta || expense.name.length > 80) {
      throw Object.assign(new Error('Isi nama bahan maksimal 80 karakter dan jumlah beserta satuan, misalnya 1,5 kg.'), { status: 400 });
    }
    const unit = match[2];
    // A renamed ingredient stays linked when only the receipt details change.
    const item = old && previous.name === expense.name
      ? db.prepare('SELECT * FROM ingredients WHERE id=?').get(old.ingredient_id)
      : db.prepare('SELECT * FROM ingredients WHERE name=?').get(expense.name);
    if (item && item.unit.toLowerCase() !== unit.toLowerCase()) {
      throw Object.assign(new Error(`Gunakan satuan ${item.unit} untuk ${item.name}.`), { status: 400 });
    }
    const ingredient = item?.id ?? db.prepare('INSERT INTO ingredients(name,unit,minimum) VALUES(?,?,0)')
      .run(expense.name, unit).lastInsertRowid;
    if (old?.ingredient_id === ingredient && old.delta === delta) return;
    db.prepare(`
      INSERT INTO stock_movements(ingredient_id,delta,note,expense_id) VALUES(?,?,?,?)
      ON CONFLICT(expense_id) DO UPDATE SET ingredient_id=excluded.ingredient_id, delta=excluded.delta
    `).run(ingredient, delta, 'Nota belanja #' + id, id);
  } else if (old) {
    db.prepare('DELETE FROM stock_movements WHERE expense_id=?').run(id);
  }
  if (old && db.prepare('SELECT SUM(delta) FROM stock_movements WHERE ingredient_id=?').pluck().get(old.ingredient_id) < 0) {
    throw Object.assign(new Error('Stok bahan sudah terpakai. Perubahan nota akan membuat stok negatif.'), { status: 409 });
  }
}

const saveExpense = db.transaction((body, id) => {
  const previous = id && db.prepare('SELECT * FROM expenses WHERE id=?').get(id);
  if (id && !previous) throw Object.assign(new Error('Catatan belanja tidak ditemukan'), { status: 404 });
  const expense = validateExpense(body);
  const values = [expense.name, expense.category, expense.quantity || null, expense.amount,
    expense.shop_name || null, expense.notes || null, expense.purchased_at];
  if (previous) {
    db.prepare(`
      UPDATE expenses SET name=?, category=?, quantity=?, amount=?, shop_name=?, notes=?, purchased_at=? WHERE id=?
    `).run(...values, id);
  } else {
    id = db.prepare(`
      INSERT INTO expenses(name, category, quantity, amount, shop_name, notes, purchased_at, tracks_stock)
      VALUES(?,?,?,?,?,?,?,1)
    `).run(...values).lastInsertRowid;
  }
  syncIngredient(id, expense, previous);
  return db.prepare('SELECT * FROM expenses WHERE id=?').get(id);
});

router.post('/', (req, res) => {
  res.status(201).json(saveExpense.immediate(req.body));
});

router.put('/:id', (req, res) => {
  res.json(saveExpense.immediate(req.body, req.params.id));
});

router.delete('/:id', (req, res) => {
  db.transaction(() => {
    const previous = db.prepare('SELECT * FROM expenses WHERE id=?').get(req.params.id);
    if (!previous) throw Object.assign(new Error('Catatan belanja tidak ditemukan'), { status: 404 });
    syncIngredient(previous.id, null, previous);
    db.prepare('DELETE FROM expenses WHERE id=?').run(previous.id);
  }).immediate();
  res.json({ ok: true });
});

module.exports = router;
