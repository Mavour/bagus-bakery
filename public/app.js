const app = document.getElementById('app');
const bottomNav = document.getElementById('bottom-nav');
const topNav = document.getElementById('top-nav');
const moreNav = document.getElementById('more-nav');
moreNav.addEventListener('click', () => moreNav.hidePopover());
const modalBackdrop = document.getElementById('modal-backdrop');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const modalClose = document.getElementById('modal-close');
const toastWrap = document.getElementById('toast-wrap');

const defaultNavLabels = ['Dashboard', 'Tagihan', 'Belanja', 'Kas', 'Kalkulator', 'Laporan', 'Stok Bahan', 'Cadangan', 'Stok Kue', 'Resep'];
const icons = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-8.5Z"/></svg>',
  bill: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v18l-2-1.2-2 1.2-2-1.2-2 1.2-2-1.2V3Zm3 5h7M10 12h7M10 16h4"/></svg>',
  expense: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h15l-2 11H7L5 4H2M9 11h8M10 15h6M9 21a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1ZM18 21a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1Z"/></svg>',
  cash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18v10H3V7Zm3 3h.01M18 14h.01M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/></svg>',
  calc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm3 4h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/></svg>',
  report: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19V5M5 19h14M9 16v-5M13 16V8M17 16v-8"/></svg>'
};

function buttonIcon(path) {
  return `<svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
}

const actions = {
  add: buttonIcon('M12 5v14M5 12h14'),
  edit: buttonIcon('m15 5 4 4M4 20l4.5-1L21 6.5 17.5 3 5 15.5 4 20Z'),
  remove: buttonIcon('M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'),
  save: buttonIcon('m4 12 5 5L20 6'),
  print: buttonIcon('M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1'),
  incoming: buttonIcon('M18 6 6 18M6 7v11h11'),
  outgoing: buttonIcon('M6 18 18 6M7 6h11v11'),
  adjust: buttonIcon('M4 7h5m4 0h7M4 17h9m4 0h3M9 4v6h4V4zM13 14v6h4v-6z'),
  previous: buttonIcon('m15 6-6 6 6 6'),
  next: buttonIcon('m9 6 6 6-6 6')
};

const navItems = [
  { hash: '#dashboard', icon: icons.home },
  { hash: '#tagihan', icon: icons.bill },
  { hash: '#belanja', icon: icons.expense },
  { hash: '#kas', icon: icons.cash },
  { hash: '#kalkulator', icon: icons.calc },
  { hash: '#laporan', icon: icons.report },
  { hash: '#stok', icon: buttonIcon('M3 7 12 2l9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5') },
  { hash: '#cadangan', icon: buttonIcon('M4 6c0-5 16-5 16 0s-16 5-16 0v12c0 5 16 5 16 0V6M4 12c0 5 16 5 16 0') },
  { hash: '#stok-kue', icon: buttonIcon('M3 20h18M4 20V10h16v10M4 14q2 4 4 0t4 0 4 0 4 0M12 10V6m0-2V2') },
  { hash: '#resep', icon: buttonIcon('M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9h4M5 13h4M15 9h4M15 13h4') }
];

const state = {
  products: [],
  sales: [],
  expenses: [],
  cash: { summary: { total_in: 0, total_out: 0, balance: 0 }, entries: [] },
  calculations: [],
  settings: {},
  navLabels: [...defaultNavLabels],
  charts: {}
};

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0
});

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric'
});

function formatCurrency(value) {
  return rupiah.format(Number(value || 0));
}

const moneyFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

function moneyField(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  return `type="text" inputmode="numeric" data-money data-min="${min}" data-max="${max}" value="${moneyFormat.format(value)}"`;
}

function readMoney(input) {
  return Number(input.value.replaceAll('.', ''));
}

// Format before form listeners recalculate totals. Preserve the digits after the caret.
document.addEventListener('input', event => {
  const input = event.target;
  if (!input.matches('input[data-money]')) return;
  const raw = input.value;
  const position = input.selectionStart;
  const right = raw.slice(position).replace(/\D/g, '').length;
  const digits = raw.replaceAll('.', '');
  if (!/^\d*$/.test(digits) || !Number.isSafeInteger(Number(digits))) {
    input.setCustomValidity('Masukkan nominal rupiah dalam angka bulat.');
    return;
  }
  const amount = Number(digits);
  const { min, max } = input.dataset;
  input.setCustomValidity(digits && amount < Number(min) ? 'Nominal minimal ' + formatCurrency(min)
    : amount > Number(max) ? 'Nominal maksimal ' + formatCurrency(max) : '');
  input.value = digits ? moneyFormat.format(amount) : '';
  let caret = input.value.length;
  for (let n = right; n > 0 && caret > 0;) {
    if (input.value[--caret] !== '.') n--;
  }
  if (event.inputType === 'deleteContentForward' && input.value[caret - 1] === '.') caret--;
  input.setSelectionRange(caret, caret);
}, true);

function formatDate(value) {
  if (!value) return '-';
  return dateFormatter.format(new Date(value));
}

function paidAmount(sale) {
  return Number(sale?.paid_amount || 0);
}

function remainingAmount(sale) {
  return Math.max(0, Number(sale?.total_amount || 0) - paidAmount(sale));
}

function paymentStatus(sale) {
  if (remainingAmount(sale) === 0) return { label: 'Lunas', badge: 'success', invoiceClass: 'paid' };
  if (paidAmount(sale) > 0) return { label: 'Sebagian', badge: '', invoiceClass: 'partial' };
  return { label: 'Belum', badge: 'danger', invoiceClass: 'unpaid' };
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json() : await response.text();
  if (response.status === 401 && data.code === 'LOGIN_REQUIRED') window.location.replace('/');
  if (!response.ok) {
    throw new Error(data.error || 'Permintaan gagal');
  }
  return data;
}

function showToast(message, type = 'success') {
  const item = document.createElement('div');
  item.className = `toast ${type === 'error' ? 'error' : ''}`;
  item.textContent = message;
  toastWrap.appendChild(item);
  setTimeout(() => item.remove(), 3600);
}

function openModal(title, content) {
  modalTitle.textContent = title;
  modalBody.innerHTML = content;
  modalBackdrop.hidden = false;
  modalBody.parentElement.scrollTop = 0;
}

function closeModal() {
  modalBackdrop.hidden = true;
  modalBody.innerHTML = '';
}

modalClose.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', (event) => {
  if (event.target === modalBackdrop) closeModal();
});

function itemSummary(items) {
  return items.map((item) => `${escapeHtml(item.product_name)} ${item.qty} kotak`).join(', ');
}

function renderShell() {
  const current = window.location.hash || '#dashboard';
  const links = navItems.map((item, index) => {
    const active = current === item.hash ? 'active' : '';
    const label = state.navLabels[index] || defaultNavLabels[index];
    return `
      <a href="${item.hash}" class="${active}" ${active ? 'aria-current="page"' : ''} aria-label="${escapeHtml(label)}">
        <span class="nav-icon">${item.icon}</span>
        <span>${escapeHtml(label)}</span>
      </a>
    `;
  });
  const logout = `<button class="logout" type="button">${buttonIcon('M10 4H4v16h6M9 12h12m-5-5 5 5-5 5')} Keluar</button>`;
  topNav.innerHTML = links.join('') + logout;
  moreNav.innerHTML = links.slice(4).join('') + logout;
  document.querySelectorAll('.logout').forEach(button => {
    button.onclick = async () => {
      try {
        await api('/api/logout', { method: 'POST', body: '{}' });
        window.location.replace('/');
      } catch (error) { showToast(error.message, 'error'); }
    };
  });
  const moreActive = navItems.slice(4).some(item => item.hash === current);
  bottomNav.innerHTML = links.slice(0, 4).join('') + `
    <button type="button" class="${moreActive ? 'active' : ''}" popovertarget="more-nav">
      <span class="nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h.1M12 12h.1M20 12h.1" stroke-width="4"/></svg></span>
      <span>Lainnya</span>
    </button>`;
  document.getElementById('mobile-date').textContent = new Date().toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric'
  });
}

function renderLoading(title = 'Memuat data') {
  app.innerHTML = `
    <h1 class="page-title">${title}</h1>
    <p class="page-subtitle">Sebentar, data sedang disiapkan.</p>
    <div class="grid stats-grid">
      <div class="skeleton"></div>
      <div class="skeleton"></div>
      <div class="skeleton"></div>
      <div class="skeleton"></div>
    </div>
  `;
}

function destroyChart(id) {
  if (state.charts[id]) {
    state.charts[id].destroy();
    delete state.charts[id];
  }
}

function createChart(id, canvasId, config) {
  destroyChart(id);
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return;
  state.charts[id] = new Chart(canvas, config);
}

async function refreshCommon() {
  const [products, sales, expenses, cash, calculations, settings] = await Promise.all([
    api('/api/products'),
    api('/api/sales?limit=all'),
    api('/api/expenses?limit=all'),
    api('/api/cash?limit=all'),
    api('/api/calculations'),
    api('/api/settings')
  ]);
  state.products = products;
  state.sales = sales;
  state.expenses = expenses;
  state.cash = cash;
  state.calculations = calculations;
  state.settings = settings;
  try {
    const parsed = JSON.parse(settings.nav_labels || 'null');
    state.navLabels = Array.isArray(parsed) && [6, 8, 9, defaultNavLabels.length].includes(parsed.length) ? parsed : [...defaultNavLabels];
  } catch (_error) {
    state.navLabels = [...defaultNavLabels];
  }
}

function weeklyRevenue() {
  const labels = [];
  const values = [];
  for (let index = 6; index >= 0; index -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - index);
    const key = localDateKey(date);
    labels.push(new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric' }).format(date));
    values.push(state.sales
      .filter((sale) => String(sale.created_at).startsWith(key))
      .reduce((sum, sale) => sum + paidAmount(sale), 0));
  }
  return { labels, values };
}

async function renderDashboard() {
  const stock = await api('/api/stock').catch(() => null);
  if (window.location.hash !== '#dashboard') return;
  const reminders = stock?.items.filter(item => item.balance <= item.minimum)
    .sort((a, b) => Number(a.balance > 0) - Number(b.balance > 0)) || [];
  const low = reminders.length;
  const stats = dashboardStats();
  const balance = state.cash.summary.balance;
  app.innerHTML = `
    <header class="dash-heading">
      <div>
        <h1 class="page-title">Dashboard</h1>
        <span class="today"><span class="nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg></span>${new Date().toLocaleDateString('id-ID', {weekday:'long', day:'numeric', month:'short', year:'numeric'})}</span>
      </div>
      <button class="btn" type="button" data-action="new-sale">${actions.add} Catat Penjualan Baru</button>
    </header>
    <div class="overview">
      <section class="daily-sales">
        <div class="segmented period-switch" role="group" aria-label="Periode omzet, laba, dan produk terlaris">
          <button type="button" data-period="day">Hari Ini</button>
          <button type="button" data-period="month">Bulan Ini</button>
          <button type="button" data-period="all">All Time</button>
        </div>
        <div id="period-values"></div>
      </section>
      <div class="grid stats-grid">
        <a class="lifetime-profit" href="#kalkulator">
          <span>${stats.all.missing.length ? 'Laba produksi' : 'Total laba produksi'} · All Time</span>
          <strong>${profitText(stats.all)}</strong>
          <small>Margin ${stats.all.margin} · ${stats.all.transactions} transaksi</small>
        </a>
        <a href="#kas" aria-label="Saldo kas ${formatCurrency(balance)}">${statCard('Saldo kas', formatCurrency(balance), balance < 0, icons.cash)}</a>
        <a href="#tagihan" aria-label="Piutang ${formatCurrency(stats.unpaidTotal)}">${statCard('Piutang', formatCurrency(stats.unpaidTotal), stats.unpaidTotal > 0, icons.bill)}</a>
        <a href="#stok" aria-label="Stok menipis atau habis, ${low ?? 0} bahan">${statCard('Stok menipis / habis', !stock ? 'Cek stok' : stock.items.length ? low + ' bahan' : 'Belum diisi', low > 0, navItems.find(item => item.hash === '#stok').icon)}</a>
      </div>
    </div>
    <section class="section stock-reminders">
      <div class="section-header">
        <h2>Pengingat stok bahan ${stock ? `<span class="section-count">${low}</span>` : ''}</h2>
        <a href="#stok">Lihat stok bahan →</a>
      </div>
      <div class="list" id="stock-reminders">
        ${reminders.map(item => `
          <div class="reminder-row">
            <div><strong>${escapeHtml(item.name)}</strong>
              <p class="item-meta">Sisa ${stockNumber.format(item.balance)} ${escapeHtml(item.unit)}${item.minimum ? ` · Batas ${stockNumber.format(item.minimum)} ${escapeHtml(item.unit)}` : ''}</p>
            </div>
            <span class="badge ${item.balance ? 'low-stock' : 'danger'}">${item.balance ? 'Menipis' : 'Habis'}</span>
          </div>`).join('') || `<p class="item-meta">${!stock ? 'Stok belum bisa dimuat.' : stock.items.length ? 'Semua bahan masih di atas batas peringatan.' : 'Belum ada bahan. Tambahkan stok awal di Stok Bahan.'}</p>`}
      </div>
    </section>
    <div class="grid stats-grid business-summary">
      ${statCard('Omzet bulan ini', formatCurrency(stats.month.revenue))}
      ${statCard('Laba produksi bulan ini', profitText(stats.month), stats.month.profit < 0)}
      ${statCard(stats.month.missing.length ? 'Margin sebagian bulan ini' : 'Margin bulan ini', stats.month.margin, stats.month.profit < 0)}
      ${statCard('Belanja bulan ini', formatCurrency(stats.monthExpensesTotal))}
    </div>
    <p class="item-meta profit-note">Laba diperkirakan dari harga jual aktual dan biaya resep terbaru, sesuai porsi yang dibayar. Omzet mengikuti tanggal penjualan.</p>
    ${stats.all.missing.length ? `<p class="profit-warning">Laba dan margin belum mencakup ${stats.all.missing.map(escapeHtml).join(', ')}. <a href="#kalkulator">Lengkapi resep →</a></p>` : ''}
    <div class="dashboard-panels">
      <section class="section card panel chart-panel">
        <div class="section-header">
          <h2>Penjualan 7 Hari</h2>
        </div>
        <div class="chart-wrap"><canvas id="weekly-chart"></canvas></div>
      </section>

      <section class="section card panel">
        <div class="section-header"><h2>Estimasi Laba Produksi</h2><span class="badge">6 bulan</span></div>
        <div class="profit-trend">${drawProfitTrend(stats.trend)}</div>
        ${stats.trend.some(m => m.profit === null) ? '<a class="item-meta" href="#kalkulator">— Resep belum lengkap. Lengkapi di Kalkulator →</a>' : ''}
      </section>
      <section class="section card panel">
        <div class="section-header"><h2>Produk Terlaris</h2><span class="badge" id="ranking-period"></span></div>
        <div id="product-ranking"></div>
      </section>
      <section class="section card panel recent">
        <div class="section-header">
          <h2>Transaksi Terbaru</h2>
        </div>
        ${searchControl('dashboard-search', 'Cari transaksi')}
        <div class="list" id="dashboard-sales">
          ${state.sales.length ? state.sales.map(saleItem).join('') : emptyState('Belum ada transaksi.')}
        </div>
      </section>
    </div>
  `;

  paginate(document.getElementById('stock-reminders'), '.reminder-row');
  updateDashboardPeriod(stats);
  app.querySelectorAll('[data-period]').forEach(button => {
    button.onclick = () => {
      dashboardPeriod = button.dataset.period;
      updateDashboardPeriod(stats);
    };
  });
  app.querySelector('[data-action="new-sale"]').addEventListener('click', () => showSaleModal());
  setupSearch('dashboard-search', 'dashboard-sales', '.list-item');
  attachSaleActions();
  const week = weeklyRevenue();
  const options = chartOptions();
  if (week.values.every(value => value === 0)) {
    options.scales.y.suggestedMax = 100000;
    const message = document.createElement('span');
    message.className = 'chart-empty';
    message.textContent = 'Belum ada pembayaran untuk penjualan 7 hari terakhir';
    document.getElementById('weekly-chart').after(message);
  }
  createChart('weekly', 'weekly-chart', {
    type: 'bar',
    data: {
      labels: week.labels,
      datasets: [{
        data: week.values,
        backgroundColor: '#23705a',
        borderRadius: 8
      }]
    },
    options
  });
}

function statCard(label, value, warning = false, icon = '') {
  return `
    <article class="card stat-card ${warning ? 'warning' : ''}">
      ${icon ? `<span class="nav-icon">${icon}</span>` : ''}
      <p class="stat-label">${escapeHtml(label)}</p>
      <p class="stat-value${value.length > 10 ? ' long-amount' : ''}">${escapeHtml(value)}</p>
    </article>
  `;
}

function saleItem(sale) {
  const status = paymentStatus(sale);
  return `
    <article class="list-item">
      <div class="list-row">
        <div>
          <p class="item-title">${escapeHtml(sale.buyer_name)}</p>
          <p class="item-meta">${itemSummary(sale.items)}</p>
          <p class="item-meta">${formatDate(sale.created_at)}</p>
        </div>
        <div class="sale-summary">
          <div class="status-badges">
            <span class="badge">${escapeHtml(sale.category || 'PENJUALAN')}</span>
            <span class="badge ${status.badge}">${status.label}</span>
          </div>
          <p class="item-meta">${formatCurrency(sale.total_amount)}</p>
          ${paidAmount(sale) > 0 && remainingAmount(sale) > 0
            ? `<p class="item-meta">Sisa ${formatCurrency(remainingAmount(sale))}</p>`
            : ''}
        </div>
      </div>
      <div class="card-actions">
        <button class="btn compact secondary" type="button" data-invoice-sale="${sale.id}">${actions.print} Invoice</button>
        <button class="btn compact secondary" type="button" data-edit-sale="${sale.id}">${actions.edit} Ubah</button>
        <button class="btn compact ghost-danger" type="button" data-delete-sale="${sale.id}">${actions.remove} Hapus</button>
      </div>
    </article>
  `;
}

function invoiceNumber(sale) {
  const date = new Date(sale.created_at);
  const year = Number.isNaN(date.getTime()) ? '0000' : date.getFullYear();
  const month = Number.isNaN(date.getTime()) ? '00' : String(date.getMonth() + 1).padStart(2, '0');
  const day = Number.isNaN(date.getTime()) ? '00' : String(date.getDate()).padStart(2, '0');
  return `INV-${year}${month}${day}-${String(sale.id).padStart(4, '0')}`;
}

function printLayout(title, reference, body) {
  const generatedAt = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Makassar'
  }).format(new Date());
  return `<!doctype html>
    <html lang="id">
      <head>
        <meta charset="utf-8">
        <title>${escapeHtml(title)} Bagus Bakery - ${escapeHtml(reference)}</title>
        <link rel="stylesheet" href="${window.location.origin}/print.css?v=20261217-1">
      </head>
      <body>
        <header>
          <img src="${window.location.origin}/logo.png" alt="">
          <div><div class="brand">Bagus Bakery</div><h1>${escapeHtml(title)}</h1></div>
          <div class="meta"><strong>${escapeHtml(reference)}</strong><small>Dicetak ${generatedAt} WITA</small></div>
        </header>
        ${body}
      </body>
    </html>`;
}

function printStatus(sale) {
  const status = paymentStatus(sale);
  return `<span class="status ${status.invoiceClass}">${status.label === 'Belum' ? 'Belum dibayar' : status.label}</span>`;
}

function exportInvoice(sale) {
  if (!sale) {
    showToast('Transaksi tidak ditemukan', 'error');
    return;
  }

  const html = printLayout('Invoice', invoiceNumber(sale), `
    <section class="info">
      <div>
        <h2>Tagihan kepada</h2>
        <p class="customer">${escapeHtml(sale.buyer_name)}</p>
        ${sale.notes ? `<p class="note">${escapeHtml(sale.notes)}</p>` : ''}
      </div>
      <div>
        <div class="line"><span>Tanggal transaksi</span><strong>${formatDate(sale.created_at)}</strong></div>
        <div class="line"><span>Kategori</span><strong>${escapeHtml(sale.category || 'PENJUALAN')}</strong></div>
        ${sale.due_date ? `<div class="line"><span>Jatuh tempo</span><strong>${formatDate(sale.due_date)}</strong></div>` : ''}
        <div class="line"><span>Status pembayaran</span>${printStatus(sale)}</div>
      </div>
    </section>
    <table class="items">
      <thead><tr><th class="index">No.</th><th>Produk</th><th class="qty">Kotak</th>
        <th class="amount">Harga per kotak</th><th class="amount">Subtotal</th></tr></thead>
      <tbody>${sale.items.map((item, index) => `
        <tr><td>${index + 1}</td><td><strong>${escapeHtml(item.product_name)}</strong></td>
          <td>${escapeHtml(item.qty)}</td><td class="amount">${formatCurrency(item.price_per_box)}</td>
          <td class="amount">${formatCurrency(item.qty * item.price_per_box)}</td></tr>`).join('')}
      </tbody>
    </table>
    <section class="settlement">
      <div>
        <h2>Catatan pembayaran</h2>
        <p>Simpan invoice ini sebagai bukti pesanan.${remainingAmount(sale) ? ' Silakan konfirmasi pembayaran kepada Bagus Bakery.' : ''}</p>
      </div>
      <div class="total-box">
        <div class="line"><span>Total pesanan</span><strong>${formatCurrency(sale.total_amount)}</strong></div>
        <div class="line"><span>Sudah dibayar</span><strong>${formatCurrency(paidAmount(sale))}</strong></div>
        <div class="line"><span>Sisa tagihan</span><strong>${formatCurrency(remainingAmount(sale))}</strong></div>
      </div>
    </section>
    <p class="thanks">Terima kasih sudah berbelanja di Bagus Bakery.</p>
  `);
  printDocumentHtml(html, {
    frameId: 'invoice-print-frame',
    title: 'Invoice PDF',
    successMessage: 'Invoice PDF siap disimpan'
  });
}

function emptyState(message) {
  return `<div class="empty-state">${escapeHtml(message)}</div>`;
}

function searchControl(id, placeholder, value = '') {
  const shortLabel = {
    'debt-search': 'Cari pelanggan atau tagihan',
    'expense-search': 'Cari barang atau toko',
    'cash-search': 'Cari catatan kas',
    'calculation-search': 'Cari riwayat kalkulasi'
  }[id] || placeholder;
  return `
    <div class="search-box">
      <input
        id="${id}"
        type="search"
        placeholder="${escapeHtml(shortLabel)}"
        title="${escapeHtml(placeholder)}"
        aria-label="${escapeHtml(placeholder)}"
        value="${escapeHtml(value)}"
      >
    </div>
  `;
}

function paginate(container, selector) {
  const size = container.classList.contains('catalog-grid') ? 6 : 5;
  const rows = Array.from(container.querySelectorAll(selector));
  if (rows.length <= size) return () => {};
  const pager = document.createElement('nav');
  pager.className = 'list-pages';
  pager.setAttribute('aria-label', 'Halaman ' + (container.closest('section')?.querySelector('h2')?.textContent.trim() || 'daftar'));
  pager.innerHTML = `
    <span aria-live="polite"></span>
    <button type="button" class="btn secondary" aria-label="Halaman sebelumnya">${actions.previous}</button>
    <select aria-label="Pilih halaman"></select>
    <button type="button" class="btn secondary" aria-label="Halaman berikutnya">${actions.next}</button>`;
  container.after(pager);
  const [prev, next] = pager.querySelectorAll('button');
  const select = pager.querySelector('select');
  let matches, page;
  function show(index, scroll = true) {
    page = index;
    const start = page * size;
    const end = Math.min(start + size, matches.length);
    matches.forEach((item, i) => { item.hidden = i < start || i >= end; });
    prev.disabled = page === 0;
    next.disabled = end === matches.length;
    select.selectedIndex = page;
    pager.querySelector('span').textContent = `${start + 1}–${end} dari ${matches.length}`;
    if (scroll && container.getBoundingClientRect().top < 0) {
      container.scrollIntoView({ block: 'start' });
    }
  }
  prev.onclick = () => show(page - 1);
  next.onclick = () => show(page + 1);
  select.onchange = () => show(select.selectedIndex);
  // Search restores the visibility of every matching row before resetting the page.
  function reset() {
    matches = rows.filter(row => !row.hidden);
    pager.hidden = matches.length <= size;
    const count = Math.ceil(matches.length / size);
    select.replaceChildren();
    for (let i = 1; i <= count; i++) select.add(new Option(`${i} / ${count}`, i));
    show(0, false);
  }
  reset();
  return reset;
}

function setupSearch(inputId, containerId, itemSelector, onQueryChange) {
  const input = document.getElementById(inputId);
  const container = document.getElementById(containerId);
  if (!input || !container) return;

  const noResults = document.createElement('div');
  noResults.className = 'empty-state search-empty';
  noResults.textContent = 'Data tidak ditemukan.';
  noResults.hidden = true;
  container.appendChild(noResults);
  const emptyStates = container.querySelectorAll('.empty-state:not(.search-empty)');
  const lists = containerId === 'debt-search-results' ? [...container.querySelectorAll('.list')] : [container];
  const resetPages = lists.map(list => paginate(list, itemSelector));

  const filterItems = () => {
    const query = input.value.trim().toLocaleLowerCase('id-ID');
    let visible = 0;
    container.querySelectorAll(itemSelector).forEach((item) => {
      const text = item.textContent.toLocaleLowerCase('id-ID');
      const matches = !query || text.includes(query)
        || (/^\d+$/.test(query) && text.replaceAll('.', '').includes(query));
      item.hidden = !matches;
      if (matches) visible += 1;
    });
    emptyStates.forEach((empty) => {
      empty.hidden = Boolean(query);
    });
    if (containerId === 'debt-search-results') {
      container.querySelectorAll('section').forEach(section => {
        const count = section.querySelectorAll('.list-item:not([hidden])').length;
        section.hidden = Boolean(query) && count === 0;
        section.querySelector('.section-count').textContent = count;
      });
    }
    noResults.hidden = !query || visible > 0;
    resetPages.forEach(reset => reset());
    if (onQueryChange) onQueryChange(input.value);
  };

  input.addEventListener('input', filterItems);
  filterItems();
}

function productOptions(selected = '', showStock = false) {
  return state.products.map((product) => `
    <option value="${product.id}" ${String(product.id) === String(selected) ? 'selected' : ''}>
      ${escapeHtml(product.name)}${showStock ? ' (' + product.stock + ' kotak tersedia)' : ''}
    </option>
  `).join('');
}

function showSaleModal(sale) {
  const editing = Boolean(sale);
  openModal(editing ? 'Edit Penjualan' : 'Catat Penjualan Baru', `
    <form class="form-grid" id="sale-form">
      <div class="field">
        <label for="buyer-name">Nama pembeli</label>
        <input id="buyer-name" name="buyer_name" required autocomplete="name" value="${escapeHtml(sale?.buyer_name || '')}">
      </div>
      <div class="field">
        <label for="sale-date">Tanggal transaksi</label>
        <input id="sale-date" type="date" required value="${toDateInputValue(sale?.created_at)}">
      </div>
      <div class="field">
        <label for="sale-category">Kategori penjualan</label>
        <select id="sale-category" name="category">
          <option value="PENJUALAN" ${sale?.category !== 'ORDER' ? 'selected' : ''}>PENJUALAN</option>
          <option value="ORDER" ${sale?.category === 'ORDER' ? 'selected' : ''}>ORDER</option>
        </select>
      </div>
      <p class="item-meta">${editing && !sale.tracks_stock ? 'Transaksi lama ini tidak mengubah stok.' : 'PENJUALAN mengurangi Stok Kue saat disimpan. ORDER belum mengurangi stok.'}</p>
      <div id="sale-items" class="form-grid"></div>
      <button class="btn secondary" type="button" id="add-sale-item">${actions.add} Tambah Produk</button>
      <div class="summary-box">
        <div class="summary-line"><span>Total harga</span><strong id="sale-total">Rp0</strong></div>
      </div>
      <div class="field">
        <label for="sale-status">Status pembayaran</label>
        <select id="sale-status" name="status">
          <option value="paid" ${sale?.status === 'paid' ? 'selected' : ''}>Lunas</option>
          <option value="unpaid" ${sale?.status !== 'paid' ? 'selected' : ''}>Belum Bayar</option>
        </select>
      </div>
      <div class="field">
        <label for="sale-due">Jatuh tempo (opsional)</label>
        <input id="sale-due" type="date" value="${escapeHtml(sale?.due_date || '')}">
      </div>
      <div class="field">
        <label for="sale-notes">Catatan</label>
        <textarea id="sale-notes" name="notes" rows="3">${escapeHtml(sale?.notes || '')}</textarea>
      </div>
      <button class="btn" type="submit">${actions.save} Simpan</button>
    </form>
  `);

  const list = document.getElementById('sale-items');
  const addButton = document.getElementById('add-sale-item');
  const form = document.getElementById('sale-form');
  const total = document.getElementById('sale-total');
  const saleDate = form.querySelector('#sale-date');
  const due = form.querySelector('#sale-due');
  const statusField = form.querySelector('#sale-status');
  function syncDue() {
    due.min = saleDate.value;
    due.parentElement.hidden = statusField.value === 'paid';
    due.disabled = due.parentElement.hidden;
  }
  saleDate.addEventListener('change', syncDue);
  statusField.addEventListener('change', syncDue);
  syncDue();

  function addRow(productId, qty = 1, price, productName = '') {
    const product = state.products.find((item) => String(item.id) === String(productId))
      || (productName ? null : state.products.find(p => p.stock > 0) || state.products[0]);
    const row = document.createElement('div');
    row.className = 'item-editor';
    row.innerHTML = `
      <div class="field">
        <label>Produk</label>
        <select class="sale-product" required>
          ${!product && productName ? `<option value="original" selected>${escapeHtml(productName)}</option>` : ''}
          ${productOptions(product?.id, !editing || sale.tracks_stock)}
        </select>
      </div>
      <div class="field">
        <label>Jumlah</label>
        <input class="sale-qty" type="number" min="1" value="${qty}" required>
      </div>
      <div class="field">
        <label>Harga/kotak</label>
        <input class="sale-price" ${moneyField(price ?? product?.price_per_box ?? 0)} required>
      </div>
      <button class="remove-item-button remove-row" type="button" aria-label="Hapus produk">
        ${actions.remove}
      </button>
    `;
    list.appendChild(row);
    row.querySelector('.sale-product').addEventListener('change', (event) => {
      const selected = state.products.find((item) => String(item.id) === event.target.value);
      const priceField = row.querySelector('.sale-price');
      priceField.value = moneyFormat.format(selected?.price_per_box ?? price ?? 0);
      priceField.setCustomValidity('');
      updateTotal();
    });
    row.querySelectorAll('input, select').forEach((field) => field.addEventListener('input', updateTotal));
    row.querySelector('.remove-row').addEventListener('click', () => {
      if (!window.confirm('Hapus produk ini dari transaksi?')) return;
      row.remove();
      if (!list.children.length) addRow();
      updateTotal();
    });
    updateTotal();
  }

  function readItems() {
    return Array.from(list.children).map((row) => {
      const select = row.querySelector('.sale-product');
      const selected = state.products.find((product) => String(product.id) === select.value);
      return {
        product_id: selected?.id,
        product_name: selected?.name ?? select.selectedOptions[0]?.textContent ?? '',
        qty: Number(row.querySelector('.sale-qty').value || 0),
        price_per_box: readMoney(row.querySelector('.sale-price'))
      };
    });
  }

  function updateTotal() {
    const sum = readItems().reduce((totalValue, item) => totalValue + item.qty * item.price_per_box, 0);
    total.textContent = formatCurrency(sum);
    const status = form.querySelector('#sale-status');
    const unpaid = status.querySelector('[value="unpaid"]');
    const received = paidAmount(sale);
    unpaid.disabled = received > 0 && sum <= received;
    unpaid.textContent = received > 0 && sum > received ? 'Dibayar sebagian' : 'Belum Bayar';
    if (unpaid.disabled) status.value = 'paid';
    syncDue();
  }

  addButton.addEventListener('click', () => addRow());
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      await api(editing ? `/api/sales/${sale.id}` : '/api/sales', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          buyer_name: document.getElementById('buyer-name').value,
          created_at: saleDate.value,
          due_date: due.disabled ? null : due.value || null,
          category: document.getElementById('sale-category').value,
          items: readItems(),
          status: document.getElementById('sale-status').value,
          notes: document.getElementById('sale-notes').value
        })
      });
      closeModal();
      showToast('Penjualan tersimpan');
      await route();
    } catch (error) {
      submit.disabled = false;
      showToast(error.message, 'error');
    }
  });

  if (editing && sale.items?.length) {
    sale.items.forEach((item) => {
      const product = state.products.find(candidate => item.product_id ? candidate.id === item.product_id : candidate.name === item.product_name);
      addRow(product?.id, item.qty, item.price_per_box, item.product_name);
    });
    if (sale.status === 'unpaid' && remainingAmount(sale) > 0) statusField.value = 'unpaid';
    syncDue();
  } else {
    addRow();
  }
}

function renderDebts() {
  let filter = 'all';
  let searchQuery = '';
  draw();

  function matchesDateFilter(sale) {
    const now = new Date();
    if (filter === 'week') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      const date = sale.created_at.slice(0, 10);
      return date >= localDateKey(start) && date <= localDateKey(now);
    }
    if (filter === 'month') return String(sale.created_at).startsWith(monthKey(now));
    return true;
  }

  function draw() {
    const byDueDate = (a, b) => (a.due_date || '9999-12-31').localeCompare(b.due_date || '9999-12-31');
    const orders = state.sales.filter((sale) => (
      sale.status === 'unpaid'
      && sale.category === 'ORDER'
      && matchesDateFilter(sale)
    )).sort(byDueDate);
    const debts = state.sales.filter((sale) => (
      sale.status === 'unpaid'
      && sale.category !== 'ORDER'
      && matchesDateFilter(sale)
    )).sort(byDueDate);
    const paid = state.sales.filter((sale) => sale.status === 'paid' && matchesDateFilter(sale));
    const outstanding = [...orders, ...debts];
    const total = outstanding.reduce((sum, sale) => sum + remainingAmount(sale), 0);
    app.innerHTML = `
      <h1 class="page-title">Bon / Tagihan</h1>

      <div class="grid stats-grid">
        ${statCard('Total piutang', formatCurrency(total), total > 0)}
        ${statCard('Order aktif', `${orders.length}`)}
        ${statCard('Bon aktif', `${debts.length}`)}
        ${statCard('Sudah lunas', `${paid.length}`)}
      </div>

      <div class="debt-tools">
        ${searchControl('debt-search', 'Cari nama pelanggan, produk, status, atau nominal', searchQuery)}
          <div class="segmented" id="debt-filter">
            <button type="button" data-filter="all" aria-pressed="${filter === 'all'}" class="${filter === 'all' ? 'active' : ''}">Semua</button>
            <button type="button" data-filter="week" aria-pressed="${filter === 'week'}" class="${filter === 'week' ? 'active' : ''}">7 hari</button>
            <button type="button" data-filter="month" aria-pressed="${filter === 'month'}" class="${filter === 'month' ? 'active' : ''}">Bulan ini</button>
          </div>
      </div>

      <div id="debt-search-results">
      <section class="section">
        <div class="section-header debt-page-header">
          <h2>Order <span class="section-count">${orders.length}</span></h2>

        </div>
        <div class="list">
          ${orders.length ? orders.map(debtItem).join('') : emptyState('Tidak ada order aktif pada periode ini.')}
        </div>
      </section>

      <section class="section">
        <div class="section-header">
          <h2>Bon <span class="section-count">${debts.length}</span></h2>
        </div>
        <div class="list">
          ${debts.length ? debts.map(debtItem).join('') : emptyState('Tidak ada bon aktif pada periode ini.')}
        </div>
      </section>

      <section class="section">
        <div class="section-header">
          <h2>Sudah Lunas <span class="section-count">${paid.length}</span></h2>
        </div>
        <div class="list">
          ${paid.length ? paid.map(saleItem).join('') : emptyState('Belum ada transaksi lunas.')}
        </div>
      </section>
      </div>
    `;
    setupSearch('debt-search', 'debt-search-results', '.list-item', (value) => {
      searchQuery = value;
    });
    app.querySelectorAll('#debt-filter button').forEach((button) => {
      button.addEventListener('click', () => {
        filter = button.dataset.filter;
        draw();
      });
    });
    app.querySelectorAll('[data-pay-id]').forEach((button) => button.addEventListener('click', markPaid));
    app.querySelectorAll('[data-partial-pay-id]').forEach((button) => button.addEventListener('click', () => {
      showPaymentModal(state.sales.find((sale) => String(sale.id) === button.dataset.partialPayId));
    }));
    attachSaleActions();
  }
}

function debtItem(sale) {
  const paid = paidAmount(sale);
  const remaining = remainingAmount(sale);
  return `
    <article class="list-item">
      <div class="list-row">
        <div>
          <p class="item-title">${escapeHtml(sale.buyer_name)}</p>
          <p class="item-meta">${itemSummary(sale.items)}</p>
          <p class="item-meta">Transaksi ${formatDate(sale.created_at)}</p>
          ${sale.due_date ? `<p class="due-label ${sale.due_date <= localDateKey() ? 'urgent' : ''}">Jatuh tempo ${formatDate(sale.due_date)}</p>` : ''}
        </div>
        <div style="text-align:right">
          <strong>${formatCurrency(remaining)}</strong>
          ${paid > 0 ? `<p class="item-meta">Terbayar ${formatCurrency(paid)} dari ${formatCurrency(sale.total_amount)}</p>` : ''}
        </div>
      </div>
      <div class="card-actions split">
        <div class="action-group">
          <button class="btn compact success" type="button" data-partial-pay-id="${sale.id}">Bayar Sebagian</button>
          <button class="btn compact secondary" type="button" data-pay-id="${sale.id}">Bayar Lunas</button>
          <button class="btn compact secondary" type="button" data-invoice-sale="${sale.id}">${actions.print} Cetak Invoice</button>
        </div>
        <div class="action-group">
          <button class="btn compact secondary" type="button" data-edit-sale="${sale.id}">${actions.edit} Ubah</button>
          <button class="btn compact ghost-danger" type="button" data-delete-sale="${sale.id}">${actions.remove} Hapus</button>
        </div>
      </div>
    </article>
  `;
}

function renderExpenses() {
  const today = localDateKey();
  const thisMonth = monthKey();
  const todaysExpenses = state.expenses.filter((expense) => String(expense.purchased_at).startsWith(today));
  const monthExpenses = state.expenses.filter((expense) => String(expense.purchased_at).startsWith(thisMonth));
  const monthTotal = monthExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const todayTotal = todaysExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const categoryTotals = monthExpenses.reduce((groups, expense) => {
    groups[expense.category] = (groups[expense.category] || 0) + expense.amount;
    return groups;
  }, {});

  app.innerHTML = `
    <header class="page-tools">
      <h1 class="page-title">Belanja Bahan</h1>
      <button class="btn" type="button" data-action="new-expense">${actions.add} Catat Belanja</button>
    </header>

    <div class="grid stats-grid">
      ${statCard('Belanja hari ini', formatCurrency(todayTotal), todayTotal > 0)}
      ${statCard('Persediaan masuk', formatCurrency(monthTotal), monthTotal > 0)}
      ${statCard('Jumlah catatan', `${monthExpenses.length}`)}
      ${statCard('Kategori aktif', `${Object.keys(categoryTotals).length}`)}
    </div>

    <section class="section card panel">
      <div class="section-header"><h2>Belanja per Kategori</h2></div>
      ${Object.keys(categoryTotals).length ? `
        <div class="summary-box">
          ${Object.entries(categoryTotals).map(([category, amount]) => `
            <div class="summary-line"><span>${escapeHtml(category)}</span><strong>${formatCurrency(amount)}</strong></div>
          `).join('')}
        </div>
      ` : '<p class="item-meta">Belum ada belanja bulan ini.</p>'}
    </section>

    <section class="section">
      <div class="section-header"><h2>Riwayat Belanja</h2></div>
      ${searchControl('expense-search', 'Cari nama barang, kategori, toko, atau catatan')}
      <div class="list" id="expense-list">
        ${state.expenses.length ? state.expenses.map(expenseItem).join('') : emptyState('Belum ada catatan belanja.')}
      </div>
    </section>
  `;

  app.querySelector('[data-action="new-expense"]').addEventListener('click', () => showExpenseModal());
  setupSearch('expense-search', 'expense-list', '.list-item');
  app.querySelectorAll('[data-edit-expense]').forEach((button) => button.addEventListener('click', () => {
    showExpenseModal(state.expenses.find((expense) => String(expense.id) === button.dataset.editExpense));
  }));
  app.querySelectorAll('[data-delete-expense]').forEach((button) => button.addEventListener('click', deleteExpense));
}

function expenseItem(expense) {
  return `
    <article class="list-item">
      <div class="list-row">
        <div>
          <p class="item-title">${escapeHtml(expense.name)}</p>
          <p class="item-meta">${escapeHtml(expense.category)}${expense.quantity ? ` - ${escapeHtml(expense.quantity)}` : ''}</p>
          <p class="item-meta">${formatDate(expense.purchased_at)}${expense.shop_name ? ` - ${escapeHtml(expense.shop_name)}` : ''}</p>
        </div>
        <strong>${formatCurrency(expense.amount)}</strong>
      </div>
      ${expense.notes ? `<p class="item-meta">${escapeHtml(expense.notes)}</p>` : ''}
      <div class="button-row">
        <button class="btn secondary" type="button" data-edit-expense="${expense.id}">${actions.edit} Edit</button>
        <button class="btn danger" type="button" data-delete-expense="${expense.id}">${actions.remove} Hapus</button>
      </div>
    </article>
  `;
}

function expenseCategoryOptions(selected = 'Bahan') {
  return ['Bahan', 'Kemasan', 'Operasional', 'Lainnya'].map((category) => `
    <option value="${category}" ${category === selected ? 'selected' : ''}>${category}</option>
  `).join('');
}

function toDateInputValue(value) {
  if (!value) return localDateKey();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return localDateKey();
  return localDateKey(date);
}

function showExpenseModal(expense) {
  const editing = Boolean(expense);
  openModal(editing ? 'Edit Belanja' : 'Catat Belanja', `
    <form class="form-grid" id="expense-form">
      <div class="field">
        <label for="expense-date">Tanggal belanja</label>
        <input id="expense-date" type="date" required value="${toDateInputValue(expense?.purchased_at)}">
      </div>
      <div class="field">
        <label for="expense-name">Nama bahan / biaya</label>
        <input id="expense-name" required value="${escapeHtml(expense?.name || '')}" placeholder="Butter, keju, dus kemasan">
      </div>
      <div class="grid two-col">
        <div class="field">
          <label for="expense-category">Kategori</label>
          <select id="expense-category">${expenseCategoryOptions(expense?.category || 'Bahan')}</select>
        </div>
        <div class="field">
          <label for="expense-quantity">Jumlah / satuan</label>
          <input id="expense-quantity" value="${escapeHtml(expense?.quantity || '')}" placeholder="1 kg, 2 dus">
        </div>
      </div>
      <div class="grid two-col">
        <div class="field">
          <label for="expense-amount">Nominal</label>
          <input id="expense-amount" ${moneyField(expense?.amount || 0)} required>
        </div>
        <div class="field">
          <label for="expense-shop">Tempat beli</label>
          <input id="expense-shop" value="${escapeHtml(expense?.shop_name || '')}" placeholder="Toko bahan kue">
        </div>
      </div>
      <div class="field">
        <label for="expense-notes">Catatan</label>
        <textarea id="expense-notes" rows="3">${escapeHtml(expense?.notes || '')}</textarea>
      </div>
      <button class="btn" type="submit">${actions.save} Simpan</button>
    </form>
  `);

  const form = document.getElementById('expense-form');
  const name = form.querySelector('#expense-name');
  const qty = form.querySelector('#expense-quantity');
  const category = form.querySelector('#expense-category');
  const hint = document.createElement('p');
  hint.className = 'item-meta';
  qty.parentElement.parentElement.after(hint);
  const options = document.createElement('datalist');
  options.id = 'ingredient-options';
  form.append(options);
  function updateHint() {
    const linked = (!editing || expense.tracks_stock) && category.value === 'Bahan';
    qty.required = linked;
    name.setAttribute('list', linked ? options.id : '');
    const material = Array.from(options.options).find(o => o.value.toLowerCase() === name.value.trim().toLowerCase());
    hint.textContent = editing && !expense.tracks_stock ? 'Nota lama ini tidak mengubah stok bahan.'
      : !linked ? '' : material ? `Stok otomatis diperbarui. Isi jumlah dalam ${material.label}, misalnya 2 ${material.label}.`
      : 'Stok otomatis diperbarui. Bahan baru akan dibuat sesuai nama dan satuan. Contoh jumlah 1,5 kg.';
  }
  category.onchange = name.oninput = updateHint;
  updateHint();
  if (!editing || expense.tracks_stock) {
    api('/api/stock').then(({ items }) => {
      for (const item of items) options.append(new Option(item.unit, item.name));
      updateHint();
    }).catch(error => showToast(error.message, 'error'));
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      await api(editing ? `/api/expenses/${expense.id}` : '/api/expenses', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          purchased_at: document.getElementById('expense-date').value,
          name: document.getElementById('expense-name').value,
          category: document.getElementById('expense-category').value,
          quantity: document.getElementById('expense-quantity').value,
          amount: readMoney(document.getElementById('expense-amount')),
          shop_name: document.getElementById('expense-shop').value,
          notes: document.getElementById('expense-notes').value
        })
      });
      closeModal();
      showToast('Belanja tersimpan');
      await route();
    } catch (error) {
      submit.disabled = false;
      showToast(error.message, 'error');
    }
  });
}

async function deleteExpense(event) {
  const id = event.currentTarget.dataset.deleteExpense;
  if (!window.confirm('Hapus catatan belanja ini?')) return;
  try {
    await api(`/api/expenses/${id}`, { method: 'DELETE' });
    showToast('Catatan belanja dihapus');
    await route();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function markPaid(event) {
  const id = event.currentTarget.dataset.payId;
  if (!window.confirm('Catat pembayaran seluruh sisa tagihan?')) return;
  try {
    await api(`/api/sales/${id}/pay`, { method: 'PATCH', body: JSON.stringify({ paid_at: localDateKey() }) });
    showToast('Pembayaran lunas dicatat');
    await route();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function showPaymentModal(sale) {
  if (!sale || remainingAmount(sale) <= 0) return;
  const remaining = remainingAmount(sale);
  openModal('Bayar Sebagian', `
    <form class="form-grid" id="partial-payment-form">
      <div class="summary-box">
        <div class="summary-line"><span>Total tagihan</span><strong>${formatCurrency(sale.total_amount)}</strong></div>
        <div class="summary-line"><span>Sudah dibayar</span><strong>${formatCurrency(paidAmount(sale))}</strong></div>
        <div class="summary-line"><span>Sisa tagihan</span><strong>${formatCurrency(remaining)}</strong></div>
      </div>
      <div class="field">
        <label for="payment-amount">Nominal pembayaran</label>
        <input id="payment-amount" ${moneyField(remaining, 1, remaining)} required>
      </div>
      <div class="field">
        <label for="payment-date">Tanggal pembayaran</label>
        <input id="payment-date" type="date" value="${localDateKey()}" required>
      </div>
      <button class="btn success" type="submit">${actions.save} Simpan Pembayaran</button>
    </form>
  `);

  document.getElementById('partial-payment-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = event.currentTarget.querySelector('[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      const amount = readMoney(document.getElementById('payment-amount'));
      await api(`/api/sales/${sale.id}/pay`, {
        method: 'PATCH',
        body: JSON.stringify({
          amount,
          paid_at: document.getElementById('payment-date').value
        })
      });
      closeModal();
      showToast(amount === remaining ? 'Pembayaran lunas dicatat' : 'Pembayaran sebagian dicatat');
      await route();
    } catch (error) {
      submit.disabled = false;
      showToast(error.message, 'error');
    }
  });
}

function attachSaleActions() {
  app.querySelectorAll('[data-invoice-sale]').forEach((button) => button.addEventListener('click', () => {
    exportInvoice(state.sales.find((sale) => String(sale.id) === button.dataset.invoiceSale));
  }));
  app.querySelectorAll('[data-edit-sale]').forEach((button) => button.addEventListener('click', () => {
    showSaleModal(state.sales.find((sale) => String(sale.id) === button.dataset.editSale));
  }));
  app.querySelectorAll('[data-delete-sale]').forEach((button) => button.addEventListener('click', deleteSale));
}

async function deleteSale(event) {
  const id = event.currentTarget.dataset.deleteSale;
  if (!window.confirm('Hapus transaksi penjualan ini?')) return;
  try {
    await api(`/api/sales/${id}`, { method: 'DELETE' });
    showToast('Transaksi penjualan dihapus');
    await route();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderCash() {
  const summary = state.cash.summary || { total_in: 0, total_out: 0, balance: 0 };
  const manualEntries = state.cash.entries.filter((entry) => entry.source === 'cash');
  app.innerHTML = `
    <h1 class="page-title">Kas</h1>

    <div class="grid stats-grid">
      ${statCard('Saldo kas', formatCurrency(summary.balance), summary.balance < 0)}
      ${statCard('Dana masuk', formatCurrency(summary.total_in))}
      ${statCard('Dana keluar', formatCurrency(summary.total_out), summary.total_out > 0)}
      ${statCard('Catatan manual', `${manualEntries.length}`)}
    </div>

    <div class="section cash-action-grid">
      <h2 class="compact-title">Catat kas</h2>
      <button class="btn" type="button" data-action="cash-capital">${actions.incoming} Modal Masuk</button>
      <button class="btn secondary" type="button" data-action="cash-out">${actions.outgoing} Dana Keluar</button>
      <button class="btn secondary" type="button" data-action="cash-adjustment">${actions.adjust} Koreksi Kas</button>
    </div>

    <section class="section">
      <div class="section-header"><h2>Riwayat Kas</h2></div>
      ${searchControl('cash-search', 'Cari keterangan, kategori, sumber, atau nominal')}
      <div class="list" id="cash-list">
        ${state.cash.entries.length ? state.cash.entries.map(cashItem).join('') : emptyState('Belum ada catatan kas.')}
      </div>
    </section>
  `;

  app.querySelector('[data-action="cash-capital"]').addEventListener('click', () => showCashModal(null, {
    type: 'in',
    category: 'capital',
    description: 'Modal masuk'
  }));
  app.querySelector('[data-action="cash-out"]').addEventListener('click', () => showCashModal(null, {
    type: 'out',
    category: 'manual_out',
    description: 'Dana keluar'
  }));
  app.querySelector('[data-action="cash-adjustment"]').addEventListener('click', () => showCashModal(null, {
    type: 'in',
    category: 'adjustment',
    description: 'Koreksi kas'
  }));
  setupSearch('cash-search', 'cash-list', '.list-item');
  app.querySelectorAll('[data-edit-cash]').forEach((button) => button.addEventListener('click', () => {
    showCashModal(state.cash.entries.find((entry) => String(entry.raw_id) === button.dataset.editCash && entry.source === 'cash'));
  }));
  app.querySelectorAll('[data-delete-cash]').forEach((button) => button.addEventListener('click', deleteCash));
}

function cashItem(entry) {
  const incoming = entry.type === 'in';
  return `
    <article class="list-item">
      <div class="list-row">
        <div>
          <p class="item-title">${escapeHtml(entry.description)}</p>
          <p class="item-meta">${escapeHtml(entry.category_label)} - ${formatDate(entry.date)}</p>
          ${entry.notes ? `<p class="item-meta">${escapeHtml(entry.notes)}</p>` : ''}
        </div>
        <div>
          <span class="badge ${incoming ? 'success' : 'danger'}">${incoming ? 'Masuk' : 'Keluar'}</span>
          <p class="item-meta" style="text-align:right">${formatCurrency(entry.amount)}</p>
        </div>
      </div>
      ${entry.editable ? `
        <div class="button-row">
          <button class="btn secondary" type="button" data-edit-cash="${entry.raw_id}">${actions.edit} Edit</button>
          <button class="btn danger" type="button" data-delete-cash="${entry.raw_id}">${actions.remove} Hapus</button>
        </div>
      ` : `<p class="item-meta">Otomatis dari ${entry.source === 'sale' ? 'pembayaran penjualan' : 'belanja'}.</p>`}
    </article>
  `;
}

function cashCategoryOptions(selected = 'capital') {
  const options = [
    ['capital', 'Modal'],
    ['manual_in', 'Dana Masuk'],
    ['manual_out', 'Dana Keluar'],
    ['adjustment', 'Koreksi Kas']
  ];
  return options.map(([value, label]) => `
    <option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>
  `).join('');
}

function showCashModal(entry, defaults = {}) {
  const editing = Boolean(entry);
  const type = entry?.type || defaults.type || 'in';
  const category = entry?.category || defaults.category || 'capital';
  openModal(editing ? 'Edit Catatan Kas' : 'Tambah Catatan Kas', `
    <form class="form-grid" id="cash-form">
      <div class="field">
        <label for="cash-date">Tanggal</label>
        <input id="cash-date" type="date" required value="${toDateInputValue(entry?.date)}">
      </div>
      <div class="grid two-col">
        <div class="field">
          <label for="cash-type">Tipe</label>
          <select id="cash-type">
            <option value="in" ${type !== 'out' ? 'selected' : ''}>Masuk</option>
            <option value="out" ${type === 'out' ? 'selected' : ''}>Keluar</option>
          </select>
        </div>
        <div class="field">
          <label for="cash-category">Kategori</label>
          <select id="cash-category">${cashCategoryOptions(category)}</select>
        </div>
      </div>
      <div class="field">
        <label for="cash-description">Keterangan</label>
        <input id="cash-description" required value="${escapeHtml(entry?.description || defaults.description || '')}" placeholder="Modal awal, tarik tunai, koreksi saldo">
      </div>
      <div class="field">
        <label for="cash-amount">Nominal</label>
        <input id="cash-amount" ${moneyField(entry?.amount || 0, 1)} required>
      </div>
      <div class="field">
        <label for="cash-notes">Catatan</label>
        <textarea id="cash-notes" rows="3">${escapeHtml(entry?.notes || '')}</textarea>
      </div>
      <button class="btn" type="submit">${actions.save} Simpan</button>
    </form>
  `);

  document.getElementById('cash-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await api(editing ? `/api/cash/${entry.raw_id}` : '/api/cash', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          transaction_date: document.getElementById('cash-date').value,
          type: document.getElementById('cash-type').value,
          category: document.getElementById('cash-category').value,
          description: document.getElementById('cash-description').value,
          amount: readMoney(document.getElementById('cash-amount')),
          notes: document.getElementById('cash-notes').value
        })
      });
      closeModal();
      showToast('Catatan kas tersimpan');
      await route();
    } catch (error) {
      showToast(error.message, 'error');
    }
  });
}

async function deleteCash(event) {
  const id = event.currentTarget.dataset.deleteCash;
  if (!window.confirm('Hapus catatan kas ini?')) return;
  try {
    await api(`/api/cash/${id}`, { method: 'DELETE' });
    showToast('Catatan kas dihapus');
    await route();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderCalculator() {
  app.innerHTML = `
    <h1 class="page-title">Kalkulator</h1>
    <p class="page-subtitle">Hitung keuntungan per resep dan kelola harga produk.</p>

    <section class="section card panel">
      <div class="section-header">
        <h2>Hitung Untung Resep</h2>
      </div>
      <form class="form-grid" id="calc-form">
        <div class="field">
          <label for="calc-product">Pilih produk</label>
          <select id="calc-product" required>${productOptions()}</select>
        </div>
        <p class="compact-title">Bahan dan kemasan</p>
        <div id="ingredient-list" class="form-grid"></div>
        <button class="btn secondary" type="button" id="add-ingredient">${actions.add} Tambah Bahan</button>
        ${cakeFields()}
        <div class="grid two-col">
          <div class="field">
            <label for="extra-costs">Biaya tambahan</label>
            <input id="extra-costs" ${moneyField(0)}>
          </div>
          <div class="field">
            <label for="boxes-produced">Total kotak batch</label>
            <input id="boxes-produced" type="number" min="1" value="1" required>
          </div>
          <div class="field">
            <label for="selling-price">Harga jual/kotak</label>
            <input id="selling-price" ${moneyField(state.products[0]?.price_per_box || 0)} required>
          </div>
        </div>
        <div class="summary-box" id="calc-result"></div>
        <button class="btn" type="submit">${actions.save} Simpan Kalkulasi</button>
      </form>
    </section>

    <section class="section">
      <div class="section-header">
        <h2>Produk & Harga</h2>
        <button class="btn" type="button" data-action="new-product">${actions.add} Tambah Produk</button>
      </div>
      ${searchControl('product-search', 'Cari produk atau harga')}
      <div class="table-wrap" id="product-list">
        <table>
          <thead><tr><th>Produk</th><th>Harga/kotak</th><th>Aksi</th></tr></thead>
          <tbody>
            ${state.products.map((product) => `
              <tr>
                <td>${escapeHtml(product.name)}</td>
                <td>${formatCurrency(product.price_per_box)}</td>
                <td>
                  <div class="button-row">
                    <button class="btn secondary" type="button" data-edit-product="${product.id}">${actions.edit} Edit</button>
                    <button class="btn danger" type="button" data-delete-product="${product.id}">${actions.remove} Hapus</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>

    <section class="section">
      <div class="section-header">
        <h2>Riwayat Kalkulasi</h2>
      </div>
      ${searchControl('calculation-search', 'Cari produk, tanggal, margin, atau keuntungan')}
      <div class="list" id="calculation-list">
        ${state.calculations.length ? state.calculations.map(calcItem).join('') : emptyState('Belum ada kalkulasi tersimpan.')}
      </div>
    </section>
  `;

  app.querySelector('[data-action="new-product"]').addEventListener('click', () => showProductModal());
  setupSearch('product-search', 'product-list', 'tbody tr');
  setupSearch('calculation-search', 'calculation-list', '.list-item');
  app.querySelectorAll('[data-edit-product]').forEach((button) => button.addEventListener('click', () => {
    showProductModal(state.products.find((item) => String(item.id) === button.dataset.editProduct));
  }));
  app.querySelectorAll('[data-delete-product]').forEach((button) => button.addEventListener('click', deleteProduct));
  app.querySelectorAll('[data-edit-calc]').forEach((button) => button.addEventListener('click', () => {
    showCalculationModal(state.calculations.find((calc) => String(calc.id) === button.dataset.editCalc));
  }));
  app.querySelectorAll('[data-delete-calc]').forEach((button) => button.addEventListener('click', deleteCalculation));
  setupCalculatorForm();
}

function calcItem(calc) {
  return `
    <article class="list-item">
      <div class="list-row calculation-row">
        <div>
          <p class="item-title">${escapeHtml(calc.product_name)}</p>
          <p class="item-meta">${formatDate(calc.created_at)} - Margin ${calc.margin_percent}%</p>
        </div>
        <dl class="calculation-amounts">
          <div>
            <dt>Modal per kotak</dt>
            <dd>${calc.boxes_produced > 0 ? formatCurrency(calc.total_cost / calc.boxes_produced) : '—'}</dd>
          </div>
          <div>
            <dt>Laba per kotak</dt>
            <dd>${formatCurrency(calc.profit_per_box)}</dd>
          </div>
        </dl>
      </div>
      <div class="button-row">
        <button class="btn secondary" type="button" data-edit-calc="${calc.id}">${actions.edit} Edit</button>
        <button class="btn danger" type="button" data-delete-calc="${calc.id}">${actions.remove} Hapus</button>
      </div>
    </article>
  `;
}


function cakeFields() {
  return `
    <section class="form-grid" data-cake-fields hidden>
      <h3 class="compact-title">Isi hampers</h3>
      <div class="form-grid" data-cake-list></div>
      <button class="btn secondary" type="button" data-add-cake>${actions.add} Tambah Varian Kue</button>
    </section>
  `;
}

function setupCostRows(form, ingredientList, addButton, updateResult, productField, getProductName, calc) {
  const cakeList = form.querySelector('[data-cake-list]');
  const cakeSection = form.querySelector('[data-cake-fields]');
  const recipes = new Map();
  const latest = new Map();
  const isHampers = name => /hampers/i.test(name);
  for (const recipe of state.calculations) {
    if (recipe.id === calc?.id || recipe.boxes_produced <= 0 || isHampers(recipe.product_name) || recipe.ingredients?.some(item => item.kind === 'cake')) continue;
    const nameKey = recipe.product_name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID');
    if (latest.has(nameKey)) continue;
    const option = { name: recipe.product_name, cost: recipe.total_cost / recipe.boxes_produced };
    latest.set(nameKey, option);
    recipes.set(recipe.id, option);
  }
  for (const item of calc?.ingredients || []) {
    if (item.kind === 'cake') recipes.set(item.recipe_id, { name: item.name, cost: item.unit_cost });
  }

  function removeRow(row) {
    row.querySelector('.remove-ingredient').addEventListener('click', () => {
      if (!window.confirm('Hapus komponen ini dari kalkulasi?')) return;
      row.remove();
      updateResult();
    });
  }

  function addIngredient(item = {}) {
    const row = document.createElement('div');
    row.className = 'ingredient-row';
    row.innerHTML = `
      <label class="field">Nama bahan<input class="ingredient-name" value="${escapeHtml(item.name || '')}"></label>
      <label class="field">Jumlah<input class="ingredient-quantity" placeholder="1 box" value="${escapeHtml(item.quantity || '')}"></label>
      <label class="field">Biaya satu batch<input class="ingredient-price" ${moneyField(item.price || 0)} required></label>
      <button class="icon-button remove-ingredient" type="button" aria-label="Hapus bahan">${actions.remove}</button>
    `;
    ingredientList.appendChild(row);
    removeRow(row);
    row.addEventListener('input', updateResult);
  }

  function addCake(item = {}) {
    const row = document.createElement('div');
    row.className = 'ingredient-row cake-row';
    row.innerHTML = `
      <div class="field cake-choice">
        <select aria-label="Varian kue" required>
          <option value="">Pilih varian kue</option>
          ${[...recipes].map(([id, recipe]) => `
            <option value="${id}">${escapeHtml(recipe.name)}</option>
          `).join('')}
        </select>
      </div>
      <label class="field cake-quantity"><span>Kotak</span><input type="number" aria-label="Kotak per hampers" min="1" step="1" value="${item.per_box || 1}" required></label>
      <button class="icon-button remove-ingredient" type="button" aria-label="Hapus varian kue">${actions.remove}</button>
      <p class="item-meta cake-unit-cost" aria-live="polite"></p>
    `;
    const select = row.querySelector('select');
    const costLabel = row.querySelector('.cake-unit-cost');
    if (item.recipe_id) select.value = item.recipe_id;
    function showUnitCost() {
      const recipe = recipes.get(Number(select.value));
      costLabel.textContent = recipe ? `Modal ${formatCurrency(recipe.cost)}/kotak` : '';
    }
    select.addEventListener('change', showUnitCost);
    showUnitCost();
    cakeList.appendChild(row);
    removeRow(row);
    row.addEventListener('input', updateResult);
  }

  addButton.addEventListener('click', () => { addIngredient(); updateResult(); });
  const addCakeButton = cakeSection.querySelector('[data-add-cake]');
  addCakeButton.disabled = recipes.size === 0;
  if (!recipes.size) cakeList.textContent = 'Simpan kalkulasi kue terlebih dahulu untuk memilih varian.';
  addCakeButton.addEventListener('click', () => { addCake(); updateResult(); });
  for (const item of calc?.ingredients || [{}]) {
    if (item.kind === 'cake') addCake(item);
    else addIngredient(item);
  }

  function syncCakeSection() {
    cakeSection.hidden = !isHampers(getProductName());
    cakeList.querySelectorAll('select, input').forEach(control => {
      control.disabled = cakeSection.hidden;
    });
  }
  productField.addEventListener('input', syncCakeSection);
  productField.addEventListener('change', syncCakeSection);
  syncCakeSection();
  if (calc?.ingredients?.some(item => item.kind === 'cake')) {
    form.addEventListener('submit', event => {
      if (cakeSection.hidden && !window.confirm('Simpan sebagai resep biasa dan hapus biaya varian kue dari kalkulasi ini?')) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    });
  }

  return boxesProduced => {
    const manual = Array.from(ingredientList.children, row => ({
      name: row.querySelector('.ingredient-name').value.trim(),
      quantity: row.querySelector('.ingredient-quantity').value.trim(),
      price: readMoney(row.querySelector('.ingredient-price'))
    })).filter(item => item.name || item.quantity || item.price);
    if (cakeSection.hidden) return manual;
    const cakes = Array.from(cakeList.children, row => {
      const recipeId = Number(row.querySelector('select').value);
      const perBox = Number(row.querySelector('input').value);
      return { kind: 'cake', recipe_id: recipeId, per_box: perBox,
        price: Math.round((recipes.get(recipeId)?.cost || 0) * perBox * boxesProduced) };
    });
    return [...manual, ...cakes];
  };
}

function setupCalculatorForm() {
  const ingredientList = document.getElementById('ingredient-list');
  const addButton = document.getElementById('add-ingredient');
  const productSelect = document.getElementById('calc-product');
  const sellingPrice = document.getElementById('selling-price');
  const form = document.getElementById('calc-form');

  const getProductName = () => state.products.find(product => String(product.id) === productSelect.value)?.name || '';
  const readIngredients = setupCostRows(form, ingredientList, addButton, updateResult, productSelect, getProductName);

  function calculationPayload() {
    const extraCosts = readMoney(document.getElementById('extra-costs'));
    const boxesProduced = Number(document.getElementById('boxes-produced').value || 1);
    const ingredients = readIngredients(boxesProduced);
    const selling = readMoney(sellingPrice);
    const totalCost = ingredients.reduce((sum, item) => sum + item.price, 0) + extraCosts;
    const revenue = boxesProduced * selling;
    const profitBatch = revenue - totalCost;
    return {
      product_name: getProductName(),
      ingredients,
      extra_costs: extraCosts,
      boxes_produced: boxesProduced,
      selling_price_per_box: selling,
      totalCost,
      costPerBox: boxesProduced > 0 ? totalCost / boxesProduced : 0,
      revenue,
      profitPerBox: boxesProduced > 0 ? selling - totalCost / boxesProduced : 0,
      profitBatch,
      margin: revenue > 0 ? (profitBatch / revenue) * 100 : 0
    };
  }

  function updateResult() {
    const calc = calculationPayload();
    document.getElementById('calc-result').innerHTML = `
      <div class="summary-line"><span>Total biaya produksi</span><strong>${formatCurrency(calc.totalCost)}</strong></div>
      <div class="summary-line"><span>Harga jual per kotak</span><strong>${formatCurrency(calc.selling_price_per_box)}</strong></div>
      <div class="summary-line"><span>Biaya produksi per kotak</span><strong>${formatCurrency(calc.totalCost / calc.boxes_produced)}</strong></div>
      <div class="summary-line"><span>Hasil penjualan</span><strong>${formatCurrency(calc.revenue)}</strong></div>
      <div class="summary-line"><span>Untung per kotak</span><strong>${formatCurrency(calc.profitPerBox)}</strong></div>
      <div class="summary-line"><span>Untung per batch</span><strong>${formatCurrency(calc.profitBatch)}</strong></div>
      <div class="summary-line"><span>Margin</span><strong>${calc.margin.toFixed(1)}%</strong></div>
    `;
  }

  productSelect.addEventListener('change', () => {
    const product = state.products.find((item) => String(item.id) === productSelect.value);
    sellingPrice.value = moneyFormat.format(product?.price_per_box || 0);
    sellingPrice.setCustomValidity('');
    updateResult();
  });
  ['extra-costs', 'boxes-produced', 'selling-price'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateResult);
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const payload = calculationPayload();
      await api('/api/calculations', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Kalkulasi tersimpan');
      await route();
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  updateResult();
}

function showProductModal(product) {
  const editing = Boolean(product);
  openModal(editing ? 'Edit Produk' : 'Tambah Produk', `
    <form class="form-grid" id="product-form">
      <div class="field">
        <label for="product-name">Nama produk</label>
        <input id="product-name" required value="${escapeHtml(product?.name || '')}">
      </div>
      <div class="field">
        <label for="product-price">Harga jual per kotak</label>
        <input id="product-price" ${moneyField(product?.price_per_box || 0)} required>
      </div>
      <button class="btn" type="submit">${actions.save} Simpan</button>
    </form>
  `);
  document.getElementById('product-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await api(editing ? `/api/products/${product.id}` : '/api/products', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: document.getElementById('product-name').value,
          price_per_box: readMoney(document.getElementById('product-price'))
        })
      });
      closeModal();
      showToast('Produk tersimpan');
      await route();
    } catch (error) {
      showToast(error.message, 'error');
    }
  });
}

function showCalculationModal(calc) {
  if (!calc) return;
  openModal('Edit Kalkulasi', `
    <form class="form-grid" id="edit-calc-form">
      <div class="field">
        <label for="edit-calc-product">Nama produk</label>
        <input id="edit-calc-product" required value="${escapeHtml(calc.product_name)}">
      </div>
      <p class="compact-title">Bahan dan kemasan</p>
        <div id="edit-ingredient-list" class="form-grid"></div>
      <button class="btn secondary" type="button" id="edit-add-ingredient">${actions.add} Tambah Bahan</button>
        ${cakeFields()}
      <div class="grid two-col">
        <div class="field">
          <label for="edit-extra-costs">Biaya tambahan</label>
          <input id="edit-extra-costs" ${moneyField(calc.extra_costs || 0)}>
        </div>
        <div class="field">
          <label for="edit-boxes-produced">Total kotak batch</label>
          <input id="edit-boxes-produced" type="number" min="1" value="${calc.boxes_produced || 1}" required>
        </div>
        <div class="field">
          <label for="edit-selling-price">Harga jual/kotak</label>
          <input id="edit-selling-price" ${moneyField(calc.selling_price_per_box || 0)} required>
        </div>
      </div>
      <div class="summary-box" id="edit-calc-result"></div>
      <button class="btn" type="submit">${actions.save} Simpan</button>
    </form>
  `);

  const ingredientList = document.getElementById('edit-ingredient-list');

  const form = document.getElementById('edit-calc-form');
  const productInput = document.getElementById('edit-calc-product');
  const readIngredients = setupCostRows(form, ingredientList, document.getElementById('edit-add-ingredient'), updateResult, productInput, () => productInput.value, calc);

  function payload() {
    const extraCosts = readMoney(document.getElementById('edit-extra-costs'));
    const boxesProduced = Number(document.getElementById('edit-boxes-produced').value || 1);
    const ingredients = readIngredients(boxesProduced);
    const selling = readMoney(document.getElementById('edit-selling-price'));
    const totalCost = ingredients.reduce((sum, item) => sum + item.price, 0) + extraCosts;
    const revenue = boxesProduced * selling;
    const profitBatch = revenue - totalCost;
    return {
      product_name: document.getElementById('edit-calc-product').value,
      ingredients,
      extra_costs: extraCosts,
      boxes_produced: boxesProduced,
      selling_price_per_box: selling,
      totalCost,
      revenue,
      profitPerBox: boxesProduced > 0 ? selling - totalCost / boxesProduced : 0,
      profitBatch,
      margin: revenue > 0 ? (profitBatch / revenue) * 100 : 0
    };
  }

  function updateResult() {
    const data = payload();
    document.getElementById('edit-calc-result').innerHTML = `
      <div class="summary-line"><span>Total biaya produksi</span><strong>${formatCurrency(data.totalCost)}</strong></div>
      <div class="summary-line"><span>Biaya produksi per kotak</span><strong>${formatCurrency(data.totalCost / data.boxes_produced)}</strong></div>
      <div class="summary-line"><span>Hasil penjualan</span><strong>${formatCurrency(data.revenue)}</strong></div>
      <div class="summary-line"><span>Untung per kotak</span><strong>${formatCurrency(data.profitPerBox)}</strong></div>
      <div class="summary-line"><span>Untung per batch</span><strong>${formatCurrency(data.profitBatch)}</strong></div>
      <div class="summary-line"><span>Margin</span><strong>${data.margin.toFixed(1)}%</strong></div>
    `;
  }

  ['edit-extra-costs', 'edit-boxes-produced', 'edit-selling-price', 'edit-calc-product'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateResult);
  });
  document.getElementById('edit-calc-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await api(`/api/calculations/${calc.id}`, { method: 'PUT', body: JSON.stringify(payload()) });
      closeModal();
      showToast('Kalkulasi tersimpan');
      await route();
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  updateResult();
}

async function deleteProduct(event) {
  const id = event.currentTarget.dataset.deleteProduct;
  if (!window.confirm('Hapus produk ini?')) return;
  try {
    await api(`/api/products/${id}`, { method: 'DELETE' });
    showToast('Produk dihapus');
    await route();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function deleteCalculation(event) {
  const id = event.currentTarget.dataset.deleteCalc;
  if (!window.confirm('Hapus kalkulasi ini?')) return;
  try {
    await api(`/api/calculations/${id}`, { method: 'DELETE' });
    showToast('Kalkulasi dihapus');
    await route();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function renderReports() {
  const date = new Date();
  const year = Number(new URLSearchParams(window.location.search).get('year') || date.getFullYear());
  const month = Number(new URLSearchParams(window.location.search).get('month') || date.getMonth() + 1);
  const report = await api(`/api/reports/monthly?year=${year}&month=${month}`);
  if (window.location.hash !== '#laporan') return;
  const bestProduct = report.revenue_by_product[0];

  app.innerHTML = `
    <h1 class="page-title">Laporan Bulanan</h1>
    <div class="report-tools">
      <div class="section-header">
        <button class="btn secondary" type="button" aria-label="Bulan sebelumnya" data-month-nav="-1">${actions.previous}</button>
        <h2>${escapeHtml(report.period)}</h2>
        <button class="btn secondary" type="button" aria-label="Bulan berikutnya" data-month-nav="1">${actions.next}</button>
      </div>
      <button class="btn" type="button" id="export-report">${actions.print} Cetak / Simpan PDF</button>
    </div>

    <div class="grid stats-grid">
      ${statCard('Total pemasukan', formatCurrency(report.total_revenue))}
      ${statCard('Persediaan masuk', formatCurrency(report.total_expenses), report.total_expenses > 0)}
      ${statCard('Total transaksi', `${report.total_transactions}`)}
      ${statCard('Masih piutang', formatCurrency(report.total_unpaid), report.total_unpaid > 0)}
      ${statCard('Kotak terjual', `${report.total_boxes_sold}`)}
    </div>

    <div class="report-charts">
      <section class="card panel chart-panel">
        <div class="section-header"><h2>Perbandingan Omzet</h2><span class="badge">6 bulan</span></div>
        <div id="revenue-bars"></div>
        <p class="item-meta">Pembayaran yang diterima, dikelompokkan menurut bulan penjualan.</p>
      </section>
      <section class="card panel chart-panel">
      <div class="section-header"><h2>Penjualan Harian</h2></div>
      <div class="chart-wrap"><canvas id="monthly-chart"></canvas></div>
      </section>
    </div>

    <section class="section">
      <div class="section-header">
        <h2>Penjualan per Produk</h2>
        ${bestProduct ? `<span class="badge">Terlaris: ${escapeHtml(bestProduct.product_name)}</span>` : ''}
      </div>
      <div class="table-wrap report-table report-product-table">
        <table>
          <thead><tr><th>Produk</th><th>Kotak</th><th>Pendapatan</th><th>%</th></tr></thead>
          <tbody>
            ${report.revenue_by_product.length ? report.revenue_by_product.map((item) => `
              <tr>
                <td data-label="Produk">${escapeHtml(item.product_name)}</td>
                <td data-label="Kotak">${item.boxes}</td>
                <td data-label="Pendapatan">${formatCurrency(item.revenue)}</td>
                <td data-label="Kontribusi">${item.percentage}%</td>
              </tr>
            `).join('') : '<tr><td colspan="4">Belum ada transaksi bulan ini.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>

    <section class="section">
      <div class="section-header"><h2>Persediaan per Kategori</h2></div>
      <div class="table-wrap report-table report-expense-table">
        <table>
          <thead><tr><th>Kategori</th><th>Catatan</th><th>Total</th></tr></thead>
          <tbody>
            ${report.expenses_by_category.length ? report.expenses_by_category.map((item) => `
              <tr>
                <td data-label="Kategori">${escapeHtml(item.category)}</td>
                <td data-label="Catatan">${item.count}</td>
                <td data-label="Total">${formatCurrency(item.amount)}</td>
              </tr>
            `).join('') : '<tr><td colspan="3">Belum ada persediaan masuk bulan ini.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>

    <section class="section card panel">
      <div class="section-header"><h2>Estimasi Laba Produksi</h2></div>
      ${profitSummary(report.estimated_profit)}
    </section>

    <section class="section grid two-col">
      ${statCard('Pemasukan vs bulan lalu', `${formatCurrency(report.vs_last_month.revenue_change)} (${report.vs_last_month.revenue_change_percent}%)`, report.vs_last_month.revenue_change < 0)}
      ${statCard('Transaksi vs bulan lalu', `${report.vs_last_month.transaction_change}`)}
    </section>

    <details class="section card panel">
      <summary class="compact-title">Daftar transaksi bulan ini</summary>
      <div style="margin-top:14px">
        ${searchControl('report-transaction-search', 'Cari transaksi bulan ini')}
      </div>
      <div class="list" id="report-transaction-list">
        ${state.sales.filter((sale) => String(sale.created_at).startsWith(`${year}-${String(month).padStart(2, '0')}`)).map(saleItem).join('') || emptyState('Tidak ada transaksi.')}
      </div>
    </details>
  `;

  drawRevenueBars(year, month);
  app.querySelectorAll('[data-month-nav]').forEach((button) => button.addEventListener('click', () => {
    const next = new Date(year, month - 1 + Number(button.dataset.monthNav), 1);
    window.history.replaceState(null, '', `?year=${next.getFullYear()}&month=${next.getMonth() + 1}${window.location.hash || '#laporan'}`);
    route();
  }));
  document.getElementById('export-report').addEventListener('click', () => exportReport(report, year, month));
  setupSearch('report-transaction-search', 'report-transaction-list', '.list-item');
  paginate(app.querySelector('.report-product-table'), 'tbody tr');
  attachSaleActions();
  const options = chartOptions();
  if (report.daily_revenue.every(item => item.revenue === 0)) {
    options.scales.y.suggestedMax = 100000;
    options.elements = { point: { radius: 0 } };
  }
  createChart('monthly', 'monthly-chart', {
    type: 'line',
    data: {
      labels: report.daily_revenue.map((item) => Number(item.date.slice(-2))),
      datasets: [{
        data: report.daily_revenue.map((item) => item.revenue),
        borderColor: '#23705a',
        backgroundColor: 'rgba(35, 112, 90, 0.12)',
        fill: true,
        tension: 0.25
      }]
    },
    options
  });
}

function profitSummary(profit) {
  if (!profit.has_calculation_data) {
    return `<p class="item-meta">Lengkapi kalkulasi resep untuk setiap produk yang sudah dibayar agar estimasi laba bisa dihitung.</p>`;
  }
  return `
    <div class="summary-box">
      <div class="summary-line"><span>Total pembayaran</span><strong>${formatCurrency(profit.total_revenue_paid)}</strong></div>
      <div class="summary-line"><span>Estimasi modal produksi</span><strong>${formatCurrency(profit.estimated_cogs)}</strong></div>
      <div class="summary-line"><span>Estimasi laba produksi</span><strong>${formatCurrency(profit.net_profit)}</strong></div>
      <div class="summary-line"><span>Margin produksi</span><strong>${profit.margin_percent}%</strong></div>
    </div>
  `;
}

function exportReport(report, year, month) {
  const key = `${year}-${String(month).padStart(2, '0')}`;
  const transactions = state.sales.filter((sale) => String(sale.created_at).startsWith(key));
  const best = report.revenue_by_product[0];
  const html = printLayout('Laporan bulanan', report.period, `
    <section class="metrics">
      ${pdfMetric('Omzet diterima', formatCurrency(report.total_revenue))}
      ${pdfMetric('Belanja', formatCurrency(report.total_expenses))}
      ${pdfMetric('Piutang', formatCurrency(report.total_unpaid))}
    </section>
    <div class="counts">
      <span><strong>${report.total_transactions}</strong> transaksi</span>
      <span><strong>${report.total_boxes_sold}</strong> kotak terjual</span>
      ${best ? `<span>Terlaris &nbsp;<strong>${escapeHtml(best.product_name)}</strong></span>` : ''}
    </div>
    <h2>Estimasi laba produksi</h2>
    ${pdfProfitSummary(report.estimated_profit)}
    <h2>Penjualan per produk</h2>
    ${pdfTable(['Produk', 'Kotak', 'Omzet diterima', 'Kontribusi'],
      report.revenue_by_product.map(item => [
        item.product_name, item.boxes, formatCurrency(item.revenue), item.percentage.toLocaleString('id-ID') + '%'
      ]), 'Belum ada penjualan bulan ini.')}
    <h2>Belanja per kategori</h2>
    ${pdfTable(['Kategori', 'Jumlah nota', 'Total belanja'],
      report.expenses_by_category.map(item => [item.category, item.count, formatCurrency(item.amount)]),
      'Belum ada belanja bulan ini.')}
    <h2>Daftar transaksi</h2>
    ${transactions.length ? `<table class="sales">
      <thead><tr><th>Tanggal</th><th>Pembeli</th><th>Status</th><th>Diterima</th><th>Total</th></tr></thead>
      <tbody>${transactions.map(sale => `
        <tr><td>${formatDate(sale.created_at)}</td>
          <td>${escapeHtml(sale.buyer_name)}${sale.category === 'ORDER' ? ' <small>&middot; Order</small>' : ''}</td>
          <td>${printStatus(sale)}</td>
          <td>${formatCurrency(paidAmount(sale))}</td><td class="amount">${formatCurrency(sale.total_amount)}</td></tr>`).join('')}
      </tbody>
    </table>` : '<p>Belum ada transaksi bulan ini.</p>'}
  `);
  printDocumentHtml(html, {
    frameId: 'report-print-frame',
    title: 'Laporan PDF',
    successMessage: 'Laporan PDF siap disimpan'
  });
}

function printDocumentHtml(html, options = {}) {
  const frameId = options.frameId || 'print-frame';
  const title = options.title || 'Dokumen PDF';
  const successMessage = options.successMessage || 'PDF siap disimpan';
  const existingFrame = document.getElementById(frameId);
  if (existingFrame) existingFrame.remove();

  const frame = document.createElement('iframe');
  frame.id = frameId;
  frame.title = title;
  frame.setAttribute('aria-hidden', 'true');
  frame.style.position = 'fixed';
  frame.style.right = '0';
  frame.style.bottom = '0';
  frame.style.width = '1px';
  frame.style.height = '1px';
  frame.style.border = '0';
  frame.style.opacity = '0';
  document.body.appendChild(frame);

  const frameWindow = frame.contentWindow;
  const frameDocument = frame.contentDocument || frameWindow?.document;
  if (!frameWindow || !frameDocument) {
    frame.remove();
    showToast('Export PDF gagal dibuka. Coba ulangi.', 'error');
    return;
  }

  let printed = false;
  const printFrame = () => {
    if (printed) return;
    printed = true;
    try {
      frameWindow.focus();
      frameWindow.print();
      showToast(successMessage);
      setTimeout(() => frame.remove(), 60000);
    } catch (_error) {
      frame.remove();
      showToast('Export PDF gagal dibuka. Coba ulangi.', 'error');
    }
  };

  frame.addEventListener('load', () => setTimeout(printFrame, 250), { once: true });
  frameDocument.open();
  frameDocument.write(html);
  frameDocument.close();

}

function pdfMetric(label, value) {
  return `
    <article class="metric">
      <p class="label">${escapeHtml(label)}</p>
      <p class="value">${escapeHtml(value)}</p>
    </article>
  `;
}

function pdfTable(headers, rows, emptyMessage) {
  if (!rows.length) return `<p>${escapeHtml(emptyMessage)}</p>`;
  return `
    <table>
      <thead>
        <tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${rows.map((row) => `
          <tr>${row.map((cell, index) => `<td class="${index === row.length - 1 ? 'amount' : ''}">${escapeHtml(cell)}</td>`).join('')}</tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function pdfProfitSummary(profit) {
  if (!profit.has_calculation_data) {
    return '<p>Lengkapi kalkulasi resep untuk setiap produk yang sudah dibayar agar estimasi laba bisa dihitung.</p>';
  }
  return `
    <div class="profit-box">
      <div><span>Omzet diterima</span><strong>${formatCurrency(profit.total_revenue_paid)}</strong></div>
      <div><span>Biaya produksi</span><strong>${formatCurrency(profit.estimated_cogs)}</strong></div>
      <div><span>Laba produksi</span><strong>${formatCurrency(profit.net_profit)}</strong></div>
      <div><span>Margin</span><strong>${profit.margin_percent.toLocaleString('id-ID')}%</strong></div>
    </div>
  `;
}

function chartOptions() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => formatCurrency(ctx.raw)
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          maxTicksLimit: 5,
          callback: (value) => Number(value) >= 1000 ? `${Number(value) / 1000}rb` : value
        },
        grid: { color: '#eeeae5' }
      },
      x: {
        grid: { display: false }
      }
    }
  };
}

async function route() {
  renderLoading();
  try {
    await refreshCommon();
    renderShell();
    showDueReminders(state.sales);
    const hash = window.location.hash || '#dashboard';
    app.dataset.page = hash.slice(1);
    if (!window.location.hash) window.location.hash = hash;
    if (hash === '#tagihan') renderDebts();
    else if (hash === '#belanja') renderExpenses();
    else if (hash === '#kas') renderCash();
    else if (hash === '#kalkulator') renderCalculator();
    else if (hash === '#laporan') await renderReports();
    else if (hash === '#stok') await renderStock();
    else if (hash === '#stok-kue') renderCakeStock();
    else if (hash === '#resep') await renderRecipes();
    else if (hash === '#cadangan') await renderBackups();
    else if (hash === '#pengaturan') {
      window.location.hash = '#dashboard';
      return;
    }
    else await renderDashboard();
  } catch (error) {
    app.innerHTML = emptyState(error.message);
    showToast(error.message, 'error');
  }
}

window.addEventListener('hashchange', () => {
  window.scrollTo(0, 0);
  route();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) window.location.reload();
});
route();
