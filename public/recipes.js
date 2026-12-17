async function renderRecipes(production = false) {
  const [{ items }, recipes] = await Promise.all([api('/api/stock'), api('/api/stock/recipes')]);
  if (location.hash !== (production ? '#stok' : '#resep')) return;
  const materials = new Map(items.map(item => [item.id, item]));
  const display = (amount, item) => stockNumber.format(amount) + ' ' + escapeHtml(item.unit);
  if (production) {
    if (!items.length) return showToast('Tambahkan bahan di Stok Bahan terlebih dahulu.', 'error');
    openModal('Catat Produksi', `
        <form class="form-grid" id="production">
          <label class="field">Kue yang dibuat
            <select name="recipe">
              ${recipes.map(r => `<option value="${r.id}">${escapeHtml(r.name)}</option>`).join('')}
              <option value="">Lainnya</option>
            </select>
          </label>
          <div id="production-fields" class="form-grid"></div>
          <div id="usage" aria-live="polite"></div>
          <button class="btn" type="submit">${actions.outgoing} Simpan &amp; Kurangi Stok Bahan</button>
          <p class="item-meta">Pemakaian masuk ke riwayat Stok Bahan. Catat hasil siap jual secara terpisah di Stok Kue.</p>
        </form>`);
  } else {
    app.innerHTML = `
    <header class="page-tools"><h1 class="page-title">Resep</h1>
      <button class="btn" id="new-recipe" ${items.length ? '' : 'disabled'}>${actions.add} Buat Resep</button>
    </header>
    <p class="page-subtitle">Simpan takaran bahan untuk satu resep. Untuk membuat kue, buka Stok Bahan lalu pilih Catat Produksi.</p>
    ${!items.length ? '<a class="btn secondary" href="#stok">Tambahkan bahan di Stok Bahan dulu</a>' : `
      <section class="catalog">
        <div class="section-header"><h2>Resep saya <span class="section-count">${recipes.length}</span></h2></div>
        <div class="catalog-grid">${recipes.map(r => `
          <article class="catalog-card recipe-note">
            <div class="note-heading">
              <span class="note-icon">${navItems.find(item => item.hash === '#resep').icon}</span>
              <div><h3 class="item-title">${escapeHtml(r.name)}</h3>
                <p class="item-meta">${r.ingredients.length} bahan</p></div>
            </div>
            <div class="button-row">
              <button class="btn compact" data-view="${r.id}">${buttonIcon('M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0')} Lihat</button>
              <button class="btn compact secondary" data-edit="${r.id}">${actions.edit} Edit</button>
              <button class="btn compact danger" data-delete="${r.id}">${actions.remove} Hapus</button>
            </div>
          </article>`).join('') || emptyState('Buat resep untuk menyimpan takaran yang sering dipakai.')}</div>
      </section>
    `}`;
    if (!items.length) return;
    bindRecipes();
    return;
  }

  function ingredientEditor(container, initial = [{}], onChange = () => {}) {
    container.innerHTML = `<div class="form-grid"></div>
      <button class="btn secondary" type="button">${actions.add} Tambah Bahan</button>`;
    const list = container.firstElementChild;
    function add(row = {}) {
      const line = document.createElement('div');
      line.className = 'ingredient-row cake-row';
      line.innerHTML = `
        <label class="field cake-choice">Bahan<select required>
          <option value="">Pilih bahan</option>
          ${items.map(item => `<option value="${item.id}">${escapeHtml(item.name)}</option>`).join('')}
        </select></label>
        <label class="field cake-quantity"><span>Jumlah</span>
          <input type="number" min="0.001" step="0.001" required value="${row.amount ? row.amount / 1000 : ''}">
        </label>
        <button type="button" class="icon-button" aria-label="Hapus bahan">${actions.remove}</button>
        <p class="item-meta cake-unit-cost"></p>`;
      const select = line.querySelector('select');
      select.value = row.id || '';
      function showUnit() {
        const item = materials.get(Number(select.value));
        line.querySelector('span').textContent = item?.unit || 'Jumlah';
        line.querySelector('p').textContent = item ? 'Tersedia ' + stockNumber.format(item.balance) + ' ' + item.unit : '';
      }
      showUnit();
      select.onchange = () => { showUnit(); onChange(); };
      line.querySelector('input').oninput = onChange;
      line.querySelector('button').onclick = () => {
        line.remove();
        if (!list.children.length) add();
        onChange();
      };
      list.append(line);
    }
    initial.forEach(add);
    container.lastElementChild.onclick = () => { add(); onChange(); };
    return () => Array.from(list.children, line => ({
      id: Number(line.querySelector('select').value), amount: line.querySelector('input').value
    }));
  }

  async function save(button, path, method, body, message) {
    if (button.disabled) return;
    button.disabled = true;
    try {
      await api('/api/stock/' + path, { method, body: JSON.stringify(body) });
      closeModal();
      showToast(message);
      if (production) await renderStock();
      else await renderRecipes();
    } catch (error) {
      button.disabled = false;
      showToast(error.message, 'error');
    }
  }

  function edit(recipe) {
    openModal(recipe ? 'Edit Resep' : 'Buat Resep', `
      <form class="form-grid">
        <label class="field">Nama dan hasil satu resep
          <input name="title" maxlength="80" required placeholder="Contoh: Nastar 1 kg" value="${escapeHtml(recipe?.name || '')}">
        </label>
        <p class="item-meta">Isi takaran untuk satu resep sesuai satuan stok. Menyimpan resep tidak mengurangi bahan.</p>
        <div class="form-grid" data-ingredients></div>
        <button class="btn" type="submit">${actions.save} Simpan Resep</button>
      </form>`);
    const form = modalBody.querySelector('form');
    const read = ingredientEditor(form.querySelector('[data-ingredients]'), recipe?.ingredients);
    form.onsubmit = event => {
      event.preventDefault();
      save(form.querySelector('[type=submit]'), recipe ? 'recipes/' + recipe.id : 'recipes', recipe ? 'PUT' : 'POST',
        { name: form.elements.title.value, ingredients: read(), revision: recipe?.revision }, 'Resep tersimpan');
    };
  }
  function bindRecipes() {
    paginate(app.querySelector('.catalog-grid'), '.recipe-note');
    app.querySelector('#new-recipe').onclick = () => edit();
    app.querySelectorAll('[data-view]').forEach(button => {
      button.onclick = () => {
        const recipe = recipes.find(r => r.id === Number(button.dataset.view));
        openModal(recipe.name, `
          <div class="measurements">
            <table aria-label="Takaran satu resep">
              <thead><tr><th>Bahan</th><th>Takaran</th></tr></thead>
              <tbody>${recipe.ingredients.map(row => {
                const item = materials.get(row.id);
                return `<tr><td>${escapeHtml(item.name)}</td><td>${display(row.amount / 1000, item)}</td></tr>`;
              }).join('')}</tbody>
            </table>
          </div>`);
      };
    });
    app.querySelectorAll('[data-edit]').forEach(button => {
      button.onclick = () => edit(recipes.find(r => r.id === Number(button.dataset.edit)));
    });
    app.querySelectorAll('[data-delete]').forEach(button => {
      button.onclick = () => {
        if (confirm('Hapus resep ini? Riwayat pemakaian bahan tetap tersimpan.')) {
          save(button, 'recipes/' + button.dataset.delete, 'DELETE', undefined, 'Resep dihapus');
        }
      };
    });
  }

  const form = modalBody.querySelector('#production');
  const fields = form.querySelector('#production-fields');
  const submit = form.querySelector('[type=submit]');
  let recipe, read;
  function preview() {
    const factor = recipe ? Math.round(Number(form.elements.multiplier.value) * 1000) : 1000;
    const rows = recipe ? recipe.ingredients : read();
    const used = new Set();
    let error = '';
    const lines = rows.map(row => {
      const item = materials.get(row.id);
      const scaled = (recipe ? row.amount : Math.round(Number(row.amount) * 1000)) * factor;
      if (!item || !scaled || scaled < 0) {
        error = 'Lengkapi bahan dan jumlahnya.';
        return '';
      }
      if (used.has(row.id)) error = 'Gabungkan bahan yang sama dalam satu baris.';
      used.add(row.id);
      if (!Number.isSafeInteger(scaled) || scaled % 1000) {
        error = 'Sesuaikan takaran hingga maksimal 3 desimal.';
        return '';
      }
      const remaining = Math.round(item.balance * 1000) - scaled / 1000;
      if (remaining < 0) error = 'Stok belum cukup untuk produksi ini.';
      return `<tr><td>${escapeHtml(item.name)}</td><td>${display(scaled / 1000000, item)}</td>
        <td class="${remaining < 0 ? 'shortage' : ''}">${remaining < 0 ? 'Kurang ' : ''}${display(Math.abs(remaining) / 1000, item)}</td></tr>`;
    }).join('');
    form.querySelector('#usage').innerHTML = `
      ${lines ? `<div class="measurements"><table aria-label="Pemakaian bahan">
        <thead><tr><th>Bahan</th><th>Diambil</th><th>Sisa stok</th></tr></thead>
        <tbody>${lines}</tbody></table></div>` : ''}
      ${error ? `<p class="item-meta ${lines ? 'shortage' : ''}">${error}</p>` : ''}`;
    submit.disabled = Boolean(error);
  }
  function choose() {
    recipe = recipes.find(r => r.id === Number(form.elements.recipe.value));
    if (recipe) {
      fields.innerHTML = `<label class="field">Berapa kali resep?
        <input name="multiplier" type="number" min="0.001" step="0.001" required value="1"></label>
        <p class="item-meta">Isi 0,5 untuk setengah resep atau 2 untuk dua kali resep.</p>`;
      form.elements.multiplier.oninput = preview;
    } else {
      fields.innerHTML = `<label class="field">Nama kue / kegiatan (opsional)
        <input name="activity" maxlength="80" placeholder="Contoh: Coba bolu pisang"></label>
        <div class="form-grid" data-ingredients></div>`;
      read = ingredientEditor(fields.querySelector('[data-ingredients]'), undefined, preview);
    }
    preview();
  }
  form.elements.recipe.onchange = choose;
  choose();
  form.onsubmit = event => {
    event.preventDefault();
    const body = recipe
      ? { recipe_id: recipe.id, revision: recipe.revision, multiplier: form.elements.multiplier.value }
      : { recipe_id: null, name: form.elements.activity.value, ingredients: read() };
    save(submit, 'production', 'POST', body, 'Pemakaian bahan tersimpan');
  };
}
