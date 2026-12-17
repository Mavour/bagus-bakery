const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const derive = promisify(crypto.scrypt);
const backupFile = path.resolve(__dirname, '../.backup-password');
const loginFile = path.resolve(__dirname, '../.login-password');

if (require.main === module) {
  const file = process.argv[2] === '--login' ? loginFile : backupFile;
  if (process.stdin.isTTY) {
    console.error('Masukkan kata sandi lewat stdin dari perintah read -s agar tidak terlihat.');
    process.exit(1);
  }
  const password = fs.readFileSync(0, 'utf8').replace(/\r?\n$/, '');
  if (password.trim().length < 12 || password.length > 256) {
    console.error('Gunakan kata sandi sepanjang 12 sampai 256 karakter.');
    process.exit(1);
  }
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 32);
  fs.writeFileSync(file + '.tmp', Buffer.concat([salt, key]), { mode: 0o600 });
  fs.renameSync(file + '.tmp', file);
  console.log('Kata sandi ' + (file === loginFile ? 'login' : 'cadangan') + ' disimpan dalam bentuk hash.');
}

async function verify(password, file = backupFile) {
  if (typeof password !== 'string' || !password || password.length > 256) return false;
  const stored = fs.readFileSync(file);
  if (stored.length !== 48) return false;
  const key = await derive(password, stored.subarray(0, 16), 32);
  return crypto.timingSafeEqual(key, stored.subarray(16));
}

module.exports = {
  verify, configured: () => fs.existsSync(backupFile),
  verifyLogin: password => verify(password, loginFile),
  loginConfigured: () => fs.existsSync(loginFile)
};
