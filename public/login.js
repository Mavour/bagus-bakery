const form = document.querySelector('form');
const reveal = document.getElementById('reveal');
const password = form.elements.password;
const error = document.getElementById('error');
const submit = form.querySelector('[type=submit]');

reveal.onclick = () => {
  const show = password.type === 'password';
  password.type = show ? 'text' : 'password';
  reveal.setAttribute('aria-pressed', String(show));
  reveal.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
};

form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  error.textContent = '';
  submit.disabled = true;
  try {
    const response = await fetch('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: form.elements.username.value.trim(), password: password.value })
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      error.textContent = result.error || 'Gagal masuk. Coba lagi.';
      password.select();
      return;
    }
    if (location.pathname === '/') location.reload();
    else location.replace('/');
  } catch {
    error.textContent = 'Tidak bisa terhubung ke server. Coba lagi.';
  } finally {
    submit.disabled = false;
  }
};
