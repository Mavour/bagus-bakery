let dashboardPeriod = 'day';

function dashboardStats(now = new Date()) {
  const today = localDateKey(now);
  const yesterday = localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const currentMonth = monthKey(now);
  const lastMonth = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const costs = new Map();
  const productKey = name => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID');
  // Calculations arrive newest first, as in the monthly report.
  for (const recipe of state.calculations) {
    const key = productKey(recipe.product_name);
    if (!costs.has(key) && recipe.boxes_produced > 0) {
      costs.set(key, recipe.total_cost / recipe.boxes_produced);
    }
  }

  function summarize(sales) {
    let revenue = 0;
    let cost = 0;
    let covered = 0;
    const missing = new Set();
    const products = new Map();
    for (const sale of sales) {
      const paid = paidAmount(sale);
      revenue += paid;
      const ratio = sale.total_amount > 0 ? Math.min(1, paid / sale.total_amount) : 0;
      for (const item of sale.items) {
        const name = item.product_name;
        products.set(name, (products.get(name) || 0) + item.qty);
        if (!ratio) continue;
        const unitCost = costs.get(productKey(name));
        if (unitCost === undefined) {
          missing.add(name);
          continue;
        }
        covered += item.price_per_box * item.qty * ratio;
        cost += unitCost * item.qty * ratio;
      }
    }
    const basis = missing.size ? covered : revenue;
    const profit = basis - cost;
    return {
      revenue, transactions: sales.length,
      profit: missing.size && !covered ? null : Math.round(profit),
      margin: basis > 0 ? (profit / basis * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%' : '—',
      missing: [...missing],
      products: [...products].sort((a, b) => b[1] - a[1]).slice(0, 5)
    };
  }

  const sales = state.sales.filter(s => s.created_at.slice(0, 10) <= today);
  const day = summarize(sales.filter(s => s.created_at.startsWith(today)));
  const month = summarize(sales.filter(s => s.created_at.startsWith(currentMonth)));
  const all = summarize(sales);
  const previous = { day: 0, month: 0 };
  for (const sale of sales) {
    if (sale.created_at.startsWith(yesterday)) previous.day += paidAmount(sale);
    if (sale.created_at.startsWith(lastMonth) && Number(sale.created_at.slice(8, 10)) <= now.getDate()) {
      previous.month += paidAmount(sale);
    }
  }
  const trend = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const key = monthKey(date);
    const period = i === 5 ? month : summarize(sales.filter(s => s.created_at.startsWith(key)));
    return {
      label: date.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
      profit: period.missing.length ? null : period.profit
    };
  });
  return {
    day, month, all, previous, trend,
    monthExpensesTotal: state.expenses.filter(e => e.purchased_at.startsWith(currentMonth) && e.purchased_at.slice(0, 10) <= today)
      .reduce((total, e) => total + e.amount, 0),
    unpaidTotal: state.sales.reduce((sum, sale) => sum + remainingAmount(sale), 0)
  };
}

function profitText(period) {
  if (period.profit === null) return 'Resep belum lengkap';
  return formatCurrency(period.profit) + (period.missing.length ? ' (sebagian)' : '');
}

function updateDashboardPeriod(stats) {
  const current = stats[dashboardPeriod];
  const previous = stats.previous[dashboardPeriod];
  let comparison = '';
  if (previous !== undefined) {
    const change = current.revenue - previous;
    const baseline = dashboardPeriod === 'day' ? 'kemarin' : 'periode sama bulan lalu';
    const difference = previous ? Math.abs(change / previous * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%' : formatCurrency(Math.abs(change));
    comparison = change ? (change > 0 ? 'Naik ' : 'Turun ') + difference + ' dari ' + baseline : 'Sama dengan ' + baseline;
  }
  app.querySelectorAll('[data-period]').forEach(button => {
    const active = button.dataset.period === dashboardPeriod;
    button.setAttribute('aria-pressed', String(active));
    button.classList.toggle('active', active);
  });
  document.getElementById('period-values').innerHTML = `
    <p>Omzet diterima</p>
    <strong class="${formatCurrency(current.revenue).length > 8 ? 'long-amount' : ''}">${formatCurrency(current.revenue)}</strong>
    <div class="daily-count">${current.transactions} transaksi${comparison ? ' · ' + comparison : ''}</div>
    <div class="period-profit">
      <p>Estimasi laba produksi</p>
      ${current.profit === null ? '<a href="#kalkulator">Lengkapi resep →</a>' : `<b>${profitText(current)}</b><span>Margin ${current.margin}</span>`}
    </div>`;
  const labels = { day: 'Hari ini', month: 'Bulan ini', all: 'Semua waktu' };
  document.getElementById('ranking-period').textContent = labels[dashboardPeriod];
  document.getElementById('product-ranking').innerHTML = current.products.map(([name, count], i) => `
    <div class="rank-row">
      <span>${i + 1}</span><strong>${escapeHtml(name)}</strong><b>${count} kotak</b>
      <div><i style="width:${count / current.products[0][1] * 100}%"></i></div>
    </div>`).join('') || emptyState('Belum ada produk terjual pada periode ini.');
}

function drawProfitTrend(trend) {
  const min = Math.min(0, ...trend.map(m => m.profit ?? 0));
  const max = Math.max(0, ...trend.map(m => m.profit ?? 0));
  const range = max - min || 1;
  const zero = -min / range * 100;
  return trend.map(({ label, profit }) => `
    <div class="revenue-row ${profit < 0 ? 'loss' : ''}">
      <span>${label}</span>
      <div aria-hidden="true" style="--zero:${zero}%">
        <i style="margin-left:${(Math.min(0, profit) - min) / range * 100}%;width:${Math.abs(profit) / range * 100}%"></i>
      </div>
      <strong>${profit === null ? '—' : formatCurrency(profit)}</strong>
    </div>`).join('');
}
