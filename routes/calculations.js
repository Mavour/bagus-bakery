const express = require('express');
const { db, serializeCalculation } = require('../database/db');

const router = express.Router();

function validateCalculation(body, savedIngredients = []) {
  const productName = String(body.product_name || '').trim();
  const ingredients = Array.isArray(body.ingredients) ? body.ingredients : [];
  const extraCosts = Number(body.extra_costs || 0);
  const boxesProduced = Number(body.boxes_produced);
  const sellingPricePerBox = Number(body.selling_price_per_box);

  if (!productName) throw Object.assign(new Error('Produk wajib dipilih'), { status: 400 });
  if (ingredients.length === 0) throw Object.assign(new Error('Minimal satu bahan harus diisi'), { status: 400 });
  if (!Number.isFinite(extraCosts) || extraCosts < 0) throw Object.assign(new Error('Biaya tambahan tidak valid'), { status: 400 });
  if (!Number.isSafeInteger(boxesProduced) || boxesProduced <= 0) throw Object.assign(new Error('Jumlah kotak harus berupa bilangan bulat positif'), { status: 400 });
  if (!Number.isFinite(sellingPricePerBox) || sellingPricePerBox < 0) throw Object.assign(new Error('Harga jual tidak valid'), { status: 400 });

  const normalizedIngredients = ingredients.map((item) => {
    if (item.kind === 'cake') {
      const perBox = Number(item.per_box);
      const recipeId = Number(item.recipe_id);
      const invalid = message => Object.assign(new Error(message), { status: 400 });
      if (!Number.isSafeInteger(perBox) || perBox < 1) throw invalid('Jumlah kotak kue per hampers harus berupa bilangan bulat positif');
      if (!Number.isSafeInteger(recipeId) || recipeId < 1) throw invalid('Pilih varian kue');

      const saved = savedIngredients.find(row => row.kind === 'cake' && row.recipe_id === recipeId);
      const recipe = saved ? null : db.prepare('SELECT * FROM profit_calculations WHERE id = ?').get(recipeId);
      if (!saved && (!recipe || recipe.boxes_produced <= 0 || serializeCalculation(recipe).ingredients.some(row => row.kind === 'cake'))) {
        throw invalid('Kalkulasi varian kue tidak tersedia atau merupakan paket hampers');
      }
      const name = saved ? saved.name : recipe.product_name;
      const productKey = value => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID');
      if (productKey(name) === productKey(productName)) throw invalid('Produk tidak bisa menjadi isi paketnya sendiri');
      const unitCost = saved ? saved.unit_cost : recipe.total_cost / recipe.boxes_produced;
      const quantity = perBox * boxesProduced;
      const price = Math.round(unitCost * quantity);
      if (!Number.isSafeInteger(quantity) || !Number.isSafeInteger(price) || price < 0) throw invalid('Biaya atau jumlah varian kue tidak valid');
      return { kind: 'cake', recipe_id: recipeId, per_box: perBox, unit_cost: unitCost, name, quantity: `${quantity} kotak`, price };
    }
    const name = String(item.name || '').trim();
    const quantity = String(item.quantity || '').trim();
    const price = Number(item.price);
    if (!name) throw Object.assign(new Error('Nama bahan wajib diisi'), { status: 400 });
    if (!Number.isFinite(price) || price < 0) throw Object.assign(new Error('Harga bahan tidak valid'), { status: 400 });
    return { name, quantity, price: Math.round(price) };
  });

  const totalCost = normalizedIngredients.reduce((sum, item) => sum + item.price, 0) + Math.round(extraCosts);
  const costPerBox = totalCost / boxesProduced;
  const profitPerBox = Math.round(sellingPricePerBox - costPerBox);
  const revenue = sellingPricePerBox * boxesProduced;
  const profitPerBatch = Math.round(revenue - totalCost);
  const marginPercent = revenue > 0 ? Number(((profitPerBatch / revenue) * 100).toFixed(1)) : 0;

  return {
    product_name: productName,
    ingredients: normalizedIngredients,
    extra_costs: Math.round(extraCosts),
    total_cost: Math.round(totalCost),
    boxes_produced: Math.round(boxesProduced),
    selling_price_per_box: Math.round(sellingPricePerBox),
    profit_per_box: profitPerBox,
    profit_per_batch: profitPerBatch,
    margin_percent: marginPercent
  };
}

router.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM profit_calculations ORDER BY datetime(created_at) DESC, id DESC').all();
  res.json(rows.map(serializeCalculation));
});

router.post('/', (req, res, next) => {
  try {
    const calculation = validateCalculation(req.body);
    const info = db.prepare(`
      INSERT INTO profit_calculations (
        product_name, ingredients, extra_costs, total_cost, boxes_produced,
        selling_price_per_box, profit_per_box, profit_per_batch, margin_percent
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      calculation.product_name,
      JSON.stringify(calculation.ingredients),
      calculation.extra_costs,
      calculation.total_cost,
      calculation.boxes_produced,
      calculation.selling_price_per_box,
      calculation.profit_per_box,
      calculation.profit_per_batch,
      calculation.margin_percent
    );
    res.status(201).json(serializeCalculation(db.prepare('SELECT * FROM profit_calculations WHERE id = ?').get(info.lastInsertRowid)));
  } catch (error) {
    next(error);
  }
});

router.put('/:id', (req, res, next) => {
  try {
    const current = db.prepare('SELECT * FROM profit_calculations WHERE id = ?').get(req.params.id);
    if (!current) throw Object.assign(new Error('Kalkulasi tidak ditemukan'), { status: 404 });
    const calculation = validateCalculation(req.body, serializeCalculation(current).ingredients);
    const info = db.prepare(`
      UPDATE profit_calculations
      SET product_name = ?, ingredients = ?, extra_costs = ?, total_cost = ?, boxes_produced = ?,
          selling_price_per_box = ?, profit_per_box = ?, profit_per_batch = ?, margin_percent = ?
      WHERE id = ?
    `).run(
      calculation.product_name,
      JSON.stringify(calculation.ingredients),
      calculation.extra_costs,
      calculation.total_cost,
      calculation.boxes_produced,
      calculation.selling_price_per_box,
      calculation.profit_per_box,
      calculation.profit_per_batch,
      calculation.margin_percent,
      req.params.id
    );
    if (info.changes === 0) throw Object.assign(new Error('Kalkulasi tidak ditemukan'), { status: 404 });
    res.json(serializeCalculation(db.prepare('SELECT * FROM profit_calculations WHERE id = ?').get(req.params.id)));
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', (req, res, next) => {
  try {
    const info = db.prepare('DELETE FROM profit_calculations WHERE id = ?').run(req.params.id);
    if (info.changes === 0) throw Object.assign(new Error('Kalkulasi tidak ditemukan'), { status: 404 });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
