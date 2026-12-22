import * as v from 'valibot';

import { accessTokenSchema, maximumLifetimeSeconds } from '@/model/dto/token.response';
import { parseDto } from '@/helpers/result.helper';

/** localStorage key shared by all tabs for the access token record. */
export const accessTokenStorageKey = 'library.accessToken';

const recordSchema = v.strictObject({
  accessToken: accessTokenSchema,
  expiresAt: v.pipe(v.number(), v.safeInteger()),
});

/** Stored access token with its absolute expiry in epoch milliseconds. */
export type AccessTokenRecord = v.InferOutput<typeof recordSchema>;

function parseRecord(value: unknown, now: number): AccessTokenRecord | null {
  const result = parseDto(recordSchema, value);

  if (!result.success) {
    return null;
  }

  const remaining = result.data.expiresAt - now;

  return remaining > 0 && remaining <= maximumLifetimeSeconds * 1000 ? result.data : null;
}

/** Removes the stored token; returns `false` when storage is unavailable. */
export function clearAccessToken(): boolean {
  try {
    localStorage.removeItem(accessTokenStorageKey);

    return true;
  } catch {
    return false;
  }
}

/** Pass the request start as issuedAt so network latency never extends the absolute expiry. */
export function saveAccessToken(
  accessToken: string,
  expiresIn: number,
  issuedAt = Date.now(),
): AccessTokenRecord | null {
  const now = Date.now();
  const record = Number.isInteger(expiresIn)
    ? parseRecord({ accessToken, expiresAt: Math.min(issuedAt, now) + expiresIn * 1000 }, now)
    : null;

  if (!record) {
    clearAccessToken();

    return null;
  }

  try {
    localStorage.setItem(accessTokenStorageKey, JSON.stringify(record));
  } catch {
    // Drop any previous token and let the caller keep the new record in memory.
    clearAccessToken();
  }

  return record;
}

/** Reads the stored token, or `null` when it is missing, malformed or expired. */
export function readAccessToken(): AccessTokenRecord | null {
  try {
    const stored = localStorage.getItem(accessTokenStorageKey);
    if (stored === null) {
      return null;
    }

    const record = parseRecord(JSON.parse(stored), Date.now());
    if (!record) {
      clearAccessToken();
    }

    return record;
  } catch (error) {
    if (error instanceof SyntaxError) {
      clearAccessToken();
    }

    return null;
  }
}
