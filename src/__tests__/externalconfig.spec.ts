import { afterEach, describe, expect, it, vi } from 'vitest';

import { readExternalConfig } from '@/externalconfig';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('runtime configuration', () => {
  it.each(['http://localhost:8080', 'https://api.test.com', 'http://[::1]:8080'])(
    'accepts %s',
    (apiOrigin) => {
      vi.stubGlobal('config', { apiOrigin });
      expect(readExternalConfig()).toEqual({ valid: true, config: { apiOrigin } });
    },
  );

  it('normalizes the host and default port without adding a trailing slash', () => {
    vi.stubGlobal('config', { apiOrigin: 'https://API.Test.com:443' });
    expect(readExternalConfig()).toEqual({
      valid: true,
      config: { apiOrigin: 'https://api.test.com' },
    });
  });

  it.each([
    undefined,
    null,
    123,
    '',
    '/api',
    'ftp://example.com',
    'https://example.com/',
    'https://example.com/api',
    'https://example.com/..',
    'https://example.com?x=1',
    'https://example.com#fragment',
    'https://user:secret@example.com',
    'https://example.com:65536',
    'https://example.com:',
    'https://example.com\\api',
  ])('rejects invalid apiOrigin %s', (apiOrigin) => {
    vi.stubGlobal('config', { apiOrigin });
    expect(readExternalConfig()).toEqual({ valid: false, error: 'config.invalidApiOrigin' });
  });

  it('stops startup and shows a Czech error when the script is missing', async () => {
    const root = document.createElement('div');
    root.id = 'app';
    document.body.append(root);
    await import('@/main');
    expect(root.getAttribute('role')).toBe('alert');
    expect(root.textContent).toContain('Konfigurace aplikace chybí');
    expect(root.hasAttribute('data-v-app')).toBe(false);
  });
});
