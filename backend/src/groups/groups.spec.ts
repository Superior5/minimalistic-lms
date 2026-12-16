import { normalizeCode } from './groups.dto';
describe('Group code', () => {
  it('trims, normalizes NFC and uppercases without replacing punctuation', () => {
    expect(normalizeCode('  и\u0306-т  1 ')).toBe('Й-Т  1');
  });
});
