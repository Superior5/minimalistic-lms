import { allowedOrigins } from './cors';
describe('CORS allowlist', () => {
  it('defaults to no cross-origin access', () => {
    expect(allowedOrigins()).toEqual([]);
    expect(allowedOrigins('  ')).toEqual([]);
  });
  it('trims and deduplicates exact origins', () => {
    const local = 'http://127.0.0.1:5174';
    const prod = 'https://lms.its-403.ru';
    expect(allowedOrigins([local, prod, local].join(', '))).toEqual([
      local,
      prod,
    ]);
  });
  it.each([
    '*',
    'null',
    'https://*.example.org',
    'https://user@example.org',
    'https://example.org/',
    'https://example.org?x',
    'file:///test',
    'https://example.org,',
    'localhost:5174',
  ])('rejects %s', (origin) => {
    expect(() => allowedOrigins(origin)).toThrow('CORS_ALLOWED_ORIGINS');
  });
});
