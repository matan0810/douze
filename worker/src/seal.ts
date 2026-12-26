import type { Env } from './env';
import { keyed } from './pepper';

/**
 * A text only this Worker can read again: AES-GCM under a key made of the pepper and of what
 * the text is for, so one group's text never opens as another's. The database alone tells nothing.
 */
const ALGORITHM = 'AES-GCM';
const IV_BYTES = 12;

const encode = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));
const decode = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function keyOf(env: Env, purpose: string): Promise<CryptoKey> {
  const hex = await keyed(env, `seal:${purpose}`);
  const raw = Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16));
  return crypto.subtle.importKey('raw', raw, ALGORITHM, false, ['encrypt', 'decrypt']);
}

export async function seal(env: Env, purpose: string, text: string): Promise<string> {
  // The same key seals every link a group ever has, so each gets a nonce of its own.
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await keyOf(env, purpose);
  const sealed = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    new TextEncoder().encode(text),
  );
  return `${encode(iv)}.${encode(new Uint8Array(sealed))}`;
}

/** The sealed text, or undefined when it was changed or sealed for something else. */
export async function unseal(
  env: Env,
  purpose: string,
  sealed: string,
): Promise<string | undefined> {
  const key = await keyOf(env, purpose);
  const [iv = '', body = ''] = sealed.split('.');
  try {
    const plain = await crypto.subtle.decrypt(
      { name: ALGORITHM, iv: decode(iv) },
      key,
      decode(body),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return undefined;
  }
}
