import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  accessTokenStorageKey,
  clearAccessToken,
  readAccessToken,
  saveAccessToken,
} from '@/helpers/access-token.helper';

const token = 'a'.repeat(64);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_800_000_000_000);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.removeItem(accessTokenStorageKey);
  vi.useRealTimers();
});

describe('access token storage', () => {
  it('stores only the token and absolute expiry, without extending it on read', () => {
    expect(readAccessToken()).toBeNull();
    const record = { accessToken: token, expiresAt: Date.now() + 900_000 };
    expect(saveAccessToken(token, 900)).toEqual(record);
    expect(JSON.parse(localStorage.getItem(accessTokenStorageKey)!)).toEqual(record);
    vi.advanceTimersByTime(899_999);
    expect(readAccessToken()).toEqual(record);
    vi.advanceTimersByTime(1);
    expect(readAccessToken()).toBeNull();
    expect(localStorage.getItem(accessTokenStorageKey)).toBeNull();
  });

  it('replaces the full record and clears it on logout', () => {
    saveAccessToken(token, 900);
    const replacement = saveAccessToken('b'.repeat(64), 30);
    expect(readAccessToken()).toEqual(replacement);
    expect(clearAccessToken()).toBe(true);
    expect(readAccessToken()).toBeNull();
  });

  it.each([0, -1, 0.5, 901])('discards the previous token for invalid lifetime %s', (seconds) => {
    saveAccessToken(token, 900);
    expect(saveAccessToken(token, seconds)).toBeNull();
    expect(readAccessToken()).toBeNull();
  });

  it('discards malformed or unexpected records', () => {
    const record = { accessToken: token, expiresAt: Date.now() + 1000 };
    for (const stored of [
      '{',
      JSON.stringify({ ...record, accessToken: 'invalid' }),
      JSON.stringify({ ...record, expiresAt: Date.now() + 901_000 }),
      JSON.stringify({ ...record, refreshToken: 'unexpected' }),
    ]) {
      localStorage.setItem(accessTokenStorageKey, stored);
      expect(readAccessToken()).toBeNull();
      expect(localStorage.getItem(accessTokenStorageKey)).toBeNull();
    }
  });

  it('does not delete a record when reading temporarily fails', () => {
    const record = saveAccessToken(token, 30);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementationOnce(() => {
      throw new DOMException('Unavailable', 'SecurityError');
    });
    expect(readAccessToken()).toBeNull();
    expect(readAccessToken()).toEqual(record);
  });

  it('returns a usable record when storage is unavailable', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(saveAccessToken(token, 30)).toEqual({
      accessToken: token,
      expiresAt: Date.now() + 30_000,
    });
    expect(readAccessToken()).toBeNull();
    expect(clearAccessToken()).toBe(false);
  });
});

describe('absolute expiry', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts the lifetime from the request start, not from the slow response', () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const issuedAt = Date.now();
    vi.advanceTimersByTime(5_000);
    expect(saveAccessToken(token, 900, issuedAt)?.expiresAt).toBe(issuedAt + 900_000);
  });

  it('rejects a token that already expired in transit', () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const issuedAt = Date.now();
    vi.advanceTimersByTime(31_000);
    expect(saveAccessToken(token, 30, issuedAt)).toBeNull();
  });
});
