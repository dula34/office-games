import { randomInt } from 'node:crypto';
import type { Randomizer } from '../domain/ports.js';

/** Crypto-grade shuffling; teams nobody named get a plain number, such as "Tím 3". */
export class CryptoRandomizer implements Randomizer {
  shuffle<T>(items: readonly T[]): T[] {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = randomInt(0, i + 1);
      [result[i], result[j]] = [result[j] as T, result[i] as T];
    }
    return result;
  }

  teamName(taken: readonly string[]): string {
    const used = new Set(taken.map((name) => name.toLocaleLowerCase('sk')));
    let number = taken.length + 1;
    while (used.has(`tím ${number}`)) number++;
    return `Tím ${number}`;
  }
}
