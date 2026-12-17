const express = require('express');
const crypto = require('crypto');
const path = require('path');
const password = require('../scripts/backup-password');

const router = express.Router();
const sessions = new Map();
const attempts = new Map();
const lifetime = 12 * 60 * 60 * 1000;
const login = path.resolve(__dirname, '../public/login.html');

setInterval(() => {
  for (const [token, until] of sessions) if (until <= Date.now()) sessions.delete(token);
  for (const [ip, entry] of attempts) if (entry.until <= Date.now()) attempts.delete(ip);
}, 60000).unref();

router.use((req, res, next) => {
  const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
  const secure = req.secure || (local && req.get('x-forwarded-proto') === 'https');
  const localhost = local && ['localhost', '127.0.0.1', '[::1]'].includes(req.hostname);
  const cookie = secure ? '__Host-bakery' : 'bakery-local';
  const token = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(cookie + '='))?.slice(cookie.length + 1);
  res.locals.auth = {
    ip: (local && req.get('x-real-ip')) || req.socket.remoteAddress,
    cookie, token, secure, active: sessions.get(token) > Date.now()
  };
  if (req.path.startsWith('/api/') || ['/', '/login.html', '/index.html'].includes(req.path)) {
    res.set('Cache-Control', 'no-store');
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = (secure ? 'https://' : 'http://') + req.get('host');
    if ((!secure && !localhost) || req.get('origin') !== origin || (req.method !== 'DELETE' && !req.is('application/json'))) {
      return res.status(403).json({ error: 'Gunakan alamat HTTPS Bagus Bakery untuk masuk.' });
    }
  }
  next();
});

router.post('/api/login', async (req, res, next) => {
  const { ip, cookie, secure, token } = res.locals.auth;
  if (!password.loginConfigured()) return res.status(503).json({ error: 'Kata sandi login belum diatur di server.' });
  let entry = attempts.get(ip);
  if (!entry || entry.until <= Date.now()) {
    entry = { count: 0, until: Date.now() + 60000 };
    attempts.set(ip, entry);
  }
  if (++entry.count > 5) return res.status(429).json({ error: 'Tunggu satu menit sebelum mencoba lagi.' });
  try {
    if (!await password.verifyLogin(req.body.password) || req.body.username !== 'bakery') {
      return res.status(401).json({ error: 'Nama pengguna atau kata sandi salah.' });
    }
    attempts.delete(ip);
    sessions.delete(token);
    const key = crypto.randomBytes(32).toString('hex');
    sessions.set(key, Date.now() + lifetime);
    res.cookie(cookie, key, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: lifetime });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

router.post('/api/logout', (req, res) => {
  const { token, cookie, secure } = res.locals.auth;
  sessions.delete(token);
  res.clearCookie(cookie, { secure, httpOnly: true, sameSite: 'lax', path: '/' });
  res.json({ ok: true });
});

router.use('/api', (_req, res, next) => {
  if (!res.locals.auth.active) return res.status(401).json({ code: 'LOGIN_REQUIRED', error: 'Silakan masuk kembali.' });
  next();
});
router.get(['/', '/index.html'], (_req, res, next) => {
  if (!res.locals.auth.active) return res.sendFile(login);
  next();
});
module.exports = router;
