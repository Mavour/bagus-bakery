const express = require('express');
const { db } = require('../database/db');
const backups = require('../database/backups');
const router = express.Router();

router.use((req, res, next) => {
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
    || !['localhost', '127.0.0.1', '[::1]'].includes(req.hostname)
    || (req.method === 'POST' && (!req.is('application/json') || req.get('origin') !== 'http://' + req.get('host')))) {
    return res.status(403).json({ error: 'Kelola cadangan dari localhost di komputer server.' });
  }
  next();
});
router.get('/', (_req, res) => res.json(backups.status()));
router.post('/', (_req, res) => res.status(201).json({ name: backups.save(db, 'manual') }));
router.post('/restore', (req, res) => {
  if (req.body.confirmation !== 'PULIHKAN') return res.status(400).json({ error: 'Konfirmasi pemulihan diperlukan.' });
  backups.restore(db, req.body.name, req.body.time);
  res.json({ ok: true });
});
module.exports = router;
