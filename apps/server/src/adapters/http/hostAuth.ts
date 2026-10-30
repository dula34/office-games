import { randomBytes, timingSafeEqual } from 'node:crypto';

/** Single shared host password; a successful login hands out an in-memory bearer token. */
export class HostAuth {
  private readonly tokens = new Set<string>();

  constructor(private readonly password: string) {}

  login(candidate: string): string | null {
    const expected = Buffer.from(this.password);
    const given = Buffer.from(candidate);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

    const token = randomBytes(24).toString('hex');
    this.tokens.add(token);
    return token;
  }

  verify(authorizationHeader: string | undefined): boolean {
    const token = authorizationHeader?.replace(/^Bearer\s+/i, '');
    return token !== undefined && this.tokens.has(token);
  }
}
