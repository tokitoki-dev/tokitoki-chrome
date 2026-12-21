import { describe, expect, it } from 'vitest';
import {
  DEVELOPMENT_BASE_URL,
  PRODUCTION_BASE_URL,
  resolveBaseUrl,
} from './base-url';

describe('resolveBaseUrl', () => {
  it('defaults by mode', () => {
    expect(resolveBaseUrl('development')).toBe(DEVELOPMENT_BASE_URL);
    expect(resolveBaseUrl('production')).toBe(PRODUCTION_BASE_URL);
  });

  it('prefers the override, reduced to its origin', () => {
    expect(resolveBaseUrl('production', ' http://localhost:9093/api/ ')).toBe(
      'http://localhost:9093',
    );
  });

  it('ignores an empty override', () => {
    expect(resolveBaseUrl('production', '  ')).toBe(PRODUCTION_BASE_URL);
  });

  it('rejects what is not an http(s) URL', () => {
    expect(() => resolveBaseUrl('production', 'tokitoki.dev')).toThrow();
    expect(() => resolveBaseUrl('production', 'ftp://tokitoki.dev')).toThrow();
  });
});
