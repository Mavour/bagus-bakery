const stockNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 });
const timeLabel = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
});
let dismissedDue = '';

function showDueReminders(sales) {
  const box = document.getElementById('due-reminder');
  const today = localDateKey();
  const end = new Date();
  end.setDate(end.getDate() + 3);
  const until = localDateKey(end);
  const bills = sales.filter(sale => sale.due_date && sale.due_date <= until && remainingAmount(sale) > 0)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const key = today + bills.map(s => [s.id, s.due_date, remainingAmount(s)].join(':')).join(',');
  box.hidden = bills.length === 0 || dismissedDue === key;
  if (box.hidden) return;
  const first = bills[0];
  const label = first.due_date < today ? 'Lewat jatuh tempo' : first.due_date === today ? 'Jatuh tempo hari ini' : 'Segera jatuh tempo';
  box.innerHTML = `
    <button type="button" class="dismiss" aria-label="Tutup pengingat">×</button>
    <strong>${label}</strong>
    <p>${escapeHtml(first.buyer_name)} · ${formatCurrency(remainingAmount(first))}</p>
    <small>${formatDate(first.due_date)}${bills.length > 1 ? ' · +' + (bills.length - 1) + ' tagihan lain' : ''}</small>
    <a href="#tagihan">Lihat tagihan →</a>`;
  box.querySelector('.dismiss').onclick = () => { dismissedDue = key; box.hidden = true; };
  box.querySelector('a').onclick = () => {
    dismissedDue = key;
    box.hidden = true;
    if (location.hash === '#tagihan') { window.scrollTo(0, 0); route(); }
  };
}

async function refreshReminders() {
  if (document.hidden) return;
  try {
    const bills = await api('/api/sales?status=unpaid&limit=all');
    showDueReminders(bills);
  } catch (error) {
    console.warn('Pengingat belum diperbarui', error.message);
  }
}
setInterval(refreshReminders, 60000);
document.addEventListener('visibilitychange', refreshReminders);

function drawRevenueBars(year, month) {
  const totals = new Map();
  for (const sale of state.sales) {
    const key = sale.created_at.slice(0, 7);
    totals.set(key, (totals.get(key) || 0) + paidAmount(sale));
  }
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(year, month - 6 + i, 1);
    return {
      label: date.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
      value: totals.get(monthKey(date)) || 0
    };
  });
  const max = Math.max(1, ...months.map(m => m.value));
  document.getElementById('revenue-bars').innerHTML = months.map(m => `
    <div class="revenue-row">
      <span>${m.label}</span><div aria-hidden="true"><i style="width:${100 * m.value / max}%"></i></div>
      <strong>${formatCurrency(m.value)}</strong>
    </div>`).join('');
}

function renderCakeStock() {
  app.innerHTML = `
    <header class="page-tools"><h1 class="page-title">Stok Kue</h1>
      <button class="btn" id="new-cake">${actions.add} Tambah Produk</button>
    </header>
    <p class="page-subtitle">Gunakan Masuk untuk stok awal dan hasil produksi. Penjualan otomatis mengurangi stok. Gunakan Keluar untuk kue rusak atau keperluan lain.</p>
    <section class="catalog">
      <div class="section-header"><h2>Siap dijual <span class="badge">${stockNumber.format(state.products.reduce((sum, p) => sum + p.stock, 0))} kotak</span></h2>
        ${searchControl('cake-search', 'Cari kue')}
      </div>
      <div class="catalog-grid" id="cake-list">${state.products.map(p => `
        <article class="catalog-card">
          <div class="list-row">
            <div><p class="item-title">${escapeHtml(p.name)}</p>
              <p class="item-meta">${formatCurrency(p.price_per_box)} / kotak</p></div>
            <span class="badge ${p.stock ? 'success' : 'danger'}">${p.stock ? stockNumber.format(p.stock) + ' kotak' : 'Habis'}</span>
          </div>
          <div class="button-row">
            <button class="btn compact" data-cake="in" data-id="${p.id}">${actions.incoming} Masuk</button>
            <button class="btn compact secondary" data-cake="out" data-id="${p.id}" ${p.stock ? '' : 'disabled'}>${actions.outgoing} Keluar</button>
          </div>
        </article>`).join('') || emptyState('Tambahkan produk kue terlebih dahulu.')}</div>
    </section>`;
  setupSearch('cake-search', 'cake-list', '.catalog-card');
  document.getElementById('new-cake').onclick = () => showProductModal();
  app.querySelectorAll('[data-cake]').forEach(button => {
    button.onclick = () => stockForm(button.dataset.cake, state.products.find(p => p.id === Number(button.dataset.id)), true);
  });
}

async function renderStock() {
  const { items, movements } = await api('/api/stock?history=all');
  if (location.hash !== '#stok') return;
  const low = items.filter(item => item.balance <= item.minimum);
  const stockText = (qty, unit) => stockNumber.format(qty) + ' ' + escapeHtml(unit);
  app.innerHTML = `
    <header class="page-tools"><h1 class="page-title">Stok Bahan</h1>
      <button class="btn" id="new-material">${actions.add} Tambah Bahan</button>
    </header>
    <p class="page-subtitle">Nota baru kategori Bahan otomatis menambah stok. Masukkan saldo dari nota lama secara manual.</p>
    <button class="btn secondary" id="record-production">${actions.outgoing} Catat Produksi</button>
    <div class="stock-layout">
      <section class="section card panel">
        <div class="section-header"><h2>Daftar bahan <span class="section-count">${items.length}</span></h2>
          ${low.length ? `<span class="badge danger">${low.length} perlu diisi</span>` : ''}
        </div>
        ${searchControl('stock-search', 'Cari bahan')}
        <div id="stock-list" class="list">${items.map(item => `
          <article class="list-item">
            <div class="list-row">
              <div><p class="item-title">${escapeHtml(item.name)}</p>
                <p class="item-meta">${item.minimum ? 'Ingatkan saat tersisa ' + stockText(item.minimum, item.unit) + ' atau kurang' : 'Ingatkan saat habis'}</p></div>
              <div class="stock-number"><strong>${stockText(item.balance, item.unit)}</strong>
                ${item.balance <= item.minimum ? `<span class="badge danger">${item.balance ? 'Menipis' : 'Habis'}</span>` : ''}</div>
            </div>
            <div class="button-row">
              <button class="btn compact" data-stock="in" data-id="${item.id}">${actions.incoming} Masuk</button>
              <button class="btn compact secondary" data-stock="out" data-id="${item.id}" ${item.balance ? '' : 'disabled'}>${actions.outgoing} Keluar</button>
              <button class="btn compact secondary" data-stock="edit" data-id="${item.id}">${actions.edit} Edit</button>
            </div>
          </article>`).join('') || emptyState('Tambahkan bahan pertama beserta stok awalnya.')}
        </div>
      </section>
      <section class="section card panel">
        <div class="section-header"><h2>Riwayat stok</h2></div>
        <div class="list" id="stock-history">${movements.map(m => `
          <div class="list-item">
            <div class="list-row"><strong>${escapeHtml(m.name)}</strong>
              <span class="badge ${m.delta > 0 ? 'success' : 'danger'}">${m.delta > 0 ? '+' : ''}${stockText(m.delta, m.unit)}</span></div>
            <p class="item-meta">${timeLabel.format(new Date(m.created_at.replace(' ', 'T') + 'Z'))}${m.note ? ' · ' + escapeHtml(m.note) : ''}</p>
          </div>`).join('') || emptyState('Belum ada bahan masuk atau keluar.')}
        </div>
      </section>
    </div>`;
  setupSearch('stock-search', 'stock-list', '.list-item');
  paginate(document.getElementById('stock-history'), '.list-item');
  document.getElementById('record-production').onclick = () => renderRecipes(true).catch(error => showToast(error.message, 'error'));
  document.getElementById('new-material').onclick = () => stockForm('new');
  app.querySelectorAll('[data-stock]').forEach(button => {
    button.onclick = () => stockForm(button.dataset.stock, items.find(item => item.id === Number(button.dataset.id)));
  });
}

function stockForm(type, item, cake = false) {
  if (cake) item = { ...item, unit: 'kotak', balance: item.stock };
  const move = type === 'in' || type === 'out';
  const titles = { new: 'Tambah Bahan', edit: 'Edit Bahan', in: 'Stok Masuk', out: 'Stok Keluar' };
  openModal(titles[type], `
    <form class="form-grid">
      ${move ? `
        <div class="summary-box"><strong>${escapeHtml(item.name)}</strong>
          <p class="item-meta">Tersedia ${stockNumber.format(item.balance)} ${escapeHtml(item.unit)}</p></div>
        <label class="field">Jumlah (${escapeHtml(item.unit)})
          <input type="number" name="amount" min="${cake ? 1 : 0.001}" step="${cake ? 1 : 0.001}" ${type === 'out' ? 'max="' + item.balance + '"' : ''} required>
        </label>
        ${cake ? '' : `<label class="field">Catatan (opsional)<input name="note" maxlength="180" placeholder="${type === 'in' ? 'Contoh: pembelian tepung' : 'Contoh: produksi nastar'}"></label>`}
      ` : `
        <label class="field">Nama bahan<input name="name" value="${escapeHtml(item?.name)}" maxlength="80" required></label>
        <label class="field">Satuan<input name="unit" value="${escapeHtml(item?.unit)}" maxlength="16" placeholder="kg, gram, liter, atau butir" ${item ? 'readonly' : ''} required></label>
        ${item ? '' : '<label class="field">Stok awal<input name="initial" type="number" min="0" step="0.001" value="0" required></label>'}
        <label class="field">Batas peringatan stok<input name="minimum" type="number" min="0" step="0.001" value="${item?.minimum ?? 0}" required>
          <span class="item-meta">Isi 0 untuk peringatan saat habis. Isi 1 jika ingin diingatkan saat stok tersisa 1 satuan atau kurang.</span>
        </label>
      `}
      <button class="btn" type="submit">${actions.save} Simpan</button>
    </form>`);
  modalBody.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    try {
      const path = cake ? `/api/products/${item.id}/stock` : '/api/stock' + (item ? '/' + item.id : '') + (move ? '/movements' : '');
      const data = Object.fromEntries(new FormData(form));
      if (cake) data.amount = Number(data.amount);
      await api(path, { method: type === 'edit' ? 'PUT' : 'POST', body: JSON.stringify({ ...data, type }) });
      closeModal();
      showToast('Stok diperbarui');
      if (cake) await route();
      else await renderStock();
    } catch (error) { button.disabled = false; showToast(error.message, 'error'); }
  };
}

async function renderBackups() {
  const { copies, lastError, recovered } = await api('/api/backups');
  if (location.hash !== '#cadangan') return;
  const labels = { auto: 'Otomatis', manual: 'Manual', before: 'Sebelum pemulihan' };
  app.innerHTML = `
    <header class="page-tools"><h1 class="page-title">Cadangan Data</h1>
      <button class="btn" id="backup-now">${actions.add} Buat Cadangan</button></header>
    <p class="page-subtitle">Hanya cadangan otomatis terbaru yang disimpan. File diperbarui saat server mulai dan sekitar 10 detik setelah perubahan. Cadangan manual dan salinan sebelum pemulihan disimpan terpisah.</p>
    ${lastError ? `<p class="due-label urgent">${escapeHtml(lastError)}</p>` : ''}
    ${recovered ? `<p class="summary-box">Database dipulihkan otomatis dari cadangan ${timeLabel.format(recovered.time)}.</p>` : ''}
    <section class="section card panel">
      <div class="section-header"><h2>Riwayat cadangan</h2></div>
      <div id="backup-list">
      ${copies.map((copy, i) => `
        <div class="list-item backup-row">
          <div><strong>${timeLabel.format(copy.time)}</strong>
            <p class="item-meta">${labels[copy.type]} · ${stockNumber.format(Math.ceil(copy.bytes / 1024))} KB</p></div>
          <button class="btn secondary" data-restore="${i}">Pulihkan</button>
        </div>`).join('') || emptyState('Belum ada cadangan.')}
      </div>
    </section>`;
  paginate(document.getElementById('backup-list'), '.backup-row');
  document.getElementById('backup-now').onclick = async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await api('/api/backups', { method: 'POST', body: '{}' });
      showToast('Cadangan berhasil dibuat');
      await renderBackups();
    } catch (error) { button.disabled = false; showToast(error.message, 'error'); }
  };
  app.querySelectorAll('[data-restore]').forEach(button => {
    button.onclick = () => {
      const copy = copies[Number(button.dataset.restore)];
      openModal('Pulihkan data?', `
        <form class="form-grid">
          <div>Semua data toko akan diganti dengan versi <strong>${timeLabel.format(copy.time)}</strong>. Data saat ini dicadangkan terlebih dahulu.</div>
          <label class="field">Ketik PULIHKAN untuk melanjutkan<input name="confirmation" required pattern="PULIHKAN" autocomplete="off"></label>
          <button class="btn danger" type="submit">Pulihkan data</button>
        </form>`);
      modalBody.querySelector('form').onsubmit = async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const submit = form.querySelector('button');
        if (submit.disabled) return;
        submit.disabled = true;
        try {
          await api('/api/backups/restore', { method: 'POST', body: JSON.stringify({ name: copy.name, time: copy.time, confirmation: form.elements.confirmation.value }) });
          closeModal();
          showToast('Data berhasil dipulihkan');
          await route();
        } catch (error) { submit.disabled = false; showToast(error.message, 'error'); }
      };
    };
  });
}
