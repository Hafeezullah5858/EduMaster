const fs = require('node:fs');
const path = require('node:path');
const ts = require(require.resolve('typescript', { paths: [process.cwd()] }));
const sourcePath = path.resolve(__dirname, '../../apps/api/src/modules/auth/mfa.service.ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const compiled = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, experimentalDecorators: true });
const moduleObject = { exports: {} };
const fakeRequire = (name) => name === '@nestjs/common'
  ? { Injectable: () => (target) => target, InternalServerErrorException: class extends Error {} }
  : require(name);
new Function('require', 'module', 'exports', compiled)(fakeRequire, moduleObject, moduleObject.exports);
const { generateTotp, base32Encode, base32Decode, verifyTotp, MfaService } = moduleObject.exports;
const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
if (generateTotp(rfcSecret, 59000, 8) !== '94287082') throw new Error('RFC 6238 SHA-1 test vector failed');
const bytes = Buffer.from('EduMaster authenticator secret');
if (!base32Decode(base32Encode(bytes)).equals(bytes)) throw new Error('Base32 roundtrip failed');
const sixDigit = generateTotp(rfcSecret, 59000);
if (!/^\d{6}$/.test(sixDigit) || !verifyTotp(rfcSecret, sixDigit, 59000)) throw new Error('Six-digit TOTP verification failed');
process.env.MFA_ENCRYPTION_KEY = 'a'.repeat(64);
const service = new MfaService();
const encrypted = service.encryptSecret(rfcSecret);
if (service.decryptSecret(encrypted) !== rfcSecret) throw new Error('AES-256-GCM roundtrip failed');
const recoveryCodes = service.generateRecoveryCodes();
if (recoveryCodes.length !== 8 || recoveryCodes.some((code) => code.length !== 39) || new Set(recoveryCodes).size !== 8) throw new Error('Recovery code strength/uniqueness failed');
if (service.hashRecoveryCode(recoveryCodes[0]) !== service.hashRecoveryCode(recoveryCodes[0].replace(/-/g, ''))) throw new Error('Recovery code normalization failed');
console.log('PASS MFA crypto runtime: RFC TOTP vector, Base32, six-digit verification, AES-256-GCM, 128-bit one-time recovery codes');
