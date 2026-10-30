import { randomInt } from 'node:crypto';
import type { Randomizer } from '../domain/ports.js';

const ADJECTIVES = [
  'Kódoví',
  'Rýchle',
  'Tichí',
  'Zlatí',
  'Noční',
  'Bledé',
  'Divoké',
  'Odvážni',
  'Šikovní',
  'Vtipní',
  'Hladní',
  'Sebavedomí',
  'Elektrickí',
  'Ostrí',
  'Bystré',
  'Nezastaviteľní',
  'Spanilí',
  'Zdatní',
];
const NOUNS = [
  'Vlci',
  'Šípy',
  'Sovy',
  'Orly',
  'Lišky',
  'Medvede',
  'Žraloky',
  'Jazvece',
  'Pandy',
  'Bobry',
  'Tigre',
  'Havrany',
  'Delfíny',
  'Vydry',
  'Kakadu',
  'Surikaty',
  'Chrobáky',
  'Pavúky',
];

/** Crypto-grade shuffling and generated Slovak team names such as "Kódoví Vlci". */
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
    for (let attempt = 0; attempt < 60; attempt++) {
      const name = `${pick(ADJECTIVES)} ${pick(NOUNS)}`;
      if (!used.has(name.toLocaleLowerCase('sk'))) return name;
    }
    let number = taken.length + 1;
    while (used.has(`tím ${number}`)) number++;
    return `Tím ${number}`;
  }
}

function pick(items: readonly string[]): string {
  return items[randomInt(0, items.length)] as string;
}
