import { describe, expect, it } from 'vitest';
import { projectFor, recordedAddress } from './address';

describe('recordedAddress', () => {
  const url = 'https://www.github.com/acme/api/pull/42?token=secret#files';

  it('sends the site alone by default', () => {
    expect(recordedAddress(url, 'domain')).toBe('github.com');
  });

  it('sends the path but never the query or fragment', () => {
    expect(recordedAddress(url, 'full')).toBe('https://github.com/acme/api/pull/42');
    expect(recordedAddress('http://localhost:3000/', 'full')).toBe('http://localhost:3000/');
  });

  it('sends nothing for browser pages', () => {
    expect(recordedAddress('chrome://settings/', 'full')).toBeNull();
    expect(recordedAddress(undefined, 'domain')).toBeNull();
  });
});

describe('projectFor', () => {
  const rules = [
    { match: 'github.com/acme/api', project: 'api' },
    { match: 'github.com/acme', project: 'acme' },
    { match: 'localhost:3000', project: 'web' },
    { match: '', project: 'half-written' },
  ];

  it('takes the first rule the address contains', () => {
    expect(projectFor('https://www.github.com/Acme/API/pull/42', rules)).toBe('api');
    expect(projectFor('https://github.com/acme/web', rules)).toBe('acme');
    expect(projectFor('http://localhost:3000/login', rules)).toBe('web');
  });

  it('ignores the scheme and www. in a rule, and incomplete rules', () => {
    expect(projectFor('https://github.com/acme/api', [{ match: 'https://www.github.com/acme', project: ' acme ' }])).toBe(
      'acme',
    );
    expect(projectFor('https://example.com/', rules)).toBeNull();
  });
});
