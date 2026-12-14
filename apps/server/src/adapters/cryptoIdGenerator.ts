import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import type { IdGenerator } from '../domain/ports.js';

export class CryptoIdGenerator implements IdGenerator {
  newId(): string {
    return randomUUID();
  }

  newPin(): string {
    return String(randomInt(0, 1_000_000)).padStart(6, '0');
  }

  newToken(): string {
    return randomBytes(24).toString('hex');
  }
}
