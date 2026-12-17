const express = require('express');
const { db } = require('../database/db');
const backups = require('../database/backups');
const password = require('../scripts/backup-password');
const router = express.Router();
const attempts = new Map();
setInterval(() => {
  for (const [ip, entry] of attempts) if (entry.until <= Date.now()) attempts.delete(ip);
}, 60000).unref();

router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
router.get('/', (_req, res) => res.json({ ...backups.status(), configured: password.configured() }));

router.use(async (req, res, next) => {
  const ip = req.socket.remoteAddress;
  const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip);
  const secure = req.secure || (local && req.get('x-forwarded-proto') === 'https');
  const localhost = local && ['localhost', '127.0.0.1', '[::1]'].includes(req.hostname);
  if (!secure && !localhost) return res.status(403).json({ error: 'Gunakan HTTPS atau localhost untuk mengelola cadangan.' });
  if (!req.is('application/json') || req.get('origin') !== (secure ? 'https://' : 'http://') + req.get('host')) {
    return res.status(403).json({ error: 'Asal permintaan tidak valid.' });
  }
  if (!password.configured()) return res.status(503).json({ error: 'Atur kata sandi cadangan di server terlebih dahulu.' });
  let entry = attempts.get(ip);
  if (!entry || entry.until <= Date.now()) {
    entry = { count: 0, until: Date.now() + 60000 };
    attempts.set(ip, entry);
  }
  if (entry.count >= 5) return res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi dalam satu menit.' });
  entry.count++;
  try {
    if (!await password.verify(req.body.password)) return res.status(401).json({ error: 'Kata sandi cadangan salah.' });
    attempts.delete(ip);
    next();
  } catch (error) {
    next(error);
  }
});
router.post('/', (_req, res) => res.status(201).json({ name: backups.save(db, 'manual') }));
router.post('/download', (req, res) => {
  const { name, time } = req.body;
  const file = backups.resolveCopy(name, time);
  res.download(file, 'bagus-bakery-' + (name === 'auto.sqlite' ? 'auto-' + time + '.sqlite' : name));
});
router.post('/restore', (req, res) => {
  if (req.body.confirmation !== 'PULIHKAN') return res.status(400).json({ error: 'Konfirmasi pemulihan diperlukan.' });
  backups.restore(db, req.body.name, req.body.time);
  res.json({ ok: true });
});
module.exports = router;
