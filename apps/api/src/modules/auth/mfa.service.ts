import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHmac, createHash, randomBytes, timingSafeEqual } from 'crypto';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(input: Buffer): string {
  let bits = 0; let value = 0; let output = '';
  for (const byte of input) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { output += BASE32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) output += BASE32[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/g, '').replace(/\s/g, '');
  let bits = 0; let value = 0; const bytes: number[] = [];
  for (const char of clean) {
    const index = BASE32.indexOf(char);
    if (index < 0) throw new Error('Invalid Base32 secret');
    value = (value << 5) | index; bits += 5;
    if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(bytes);
}

export function generateTotp(secret: string, timestampMs = Date.now(), digits = 6): string {
  const counter = BigInt(Math.floor(timestampMs / 30000));
  const message = Buffer.alloc(8); message.writeBigUInt64BE(counter);
  const digest = createHmac('sha1', base32Decode(secret)).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = ((digest[offset] & 0x7f) << 24) | ((digest[offset + 1] & 0xff) << 16) | ((digest[offset + 2] & 0xff) << 8) | (digest[offset + 3] & 0xff);
  return String(binary % (10 ** digits)).padStart(digits, '0');
}

export function verifyTotp(secret: string, code: string, timestampMs = Date.now(), window = 1): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  const supplied = Buffer.from(code);
  for (let step = -window; step <= window; step++) {
    const expected = Buffer.from(generateTotp(secret, timestampMs + step * 30000));
    if (expected.length === supplied.length && timingSafeEqual(expected, supplied)) return true;
  }
  return false;
}

@Injectable()
export class MfaService {
  private encryptionKey(): Buffer {
    const raw = process.env.MFA_ENCRYPTION_KEY || '';
    if (!/^[a-fA-F0-9]{64}$/.test(raw)) throw new InternalServerErrorException('MFA_ENCRYPTION_KEY must be configured as 64 hexadecimal characters before enabling MFA');
    return Buffer.from(raw, 'hex');
  }

  generateSecret(): string { return base32Encode(randomBytes(20)); }

  encryptSecret(secret: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
    return [iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.');
  }

  decryptSecret(value: string): string {
    const [ivText, tagText, dataText] = value.split('.');
    if (!ivText || !tagText || !dataText) throw new InternalServerErrorException('Stored MFA secret is invalid');
    const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), Buffer.from(ivText, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(dataText, 'base64url')), decipher.final()]).toString('utf8');
  }

  verifyEncryptedSecret(encrypted: string | null, code: string): boolean {
    if (!encrypted) return false;
    return verifyTotp(this.decryptSecret(encrypted), code);
  }

  generateRecoveryCodes(count = 8): string[] {
    return Array.from({ length: count }, () => randomBytes(16).toString('hex').toUpperCase().match(/.{4}/g)!.join('-'));
  }

  hashRecoveryCode(code: string): string {
    return createHash('sha256').update(code.replace(/-/g, '').toUpperCase()).digest('hex');
  }
}
