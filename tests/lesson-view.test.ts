/** The lesson pages of the Theory tab: how typed answers are read and how printed numbers are written. */
import { afterAll, describe, expect, it } from 'vitest';
import { formatNumber, parseNumber } from '../src/tabs/lesson';
import { setLang } from '../src/i18n';

describe('lesson pages', () => {
  afterAll(() => setLang('bg'));

  it('reads an answer typed with a decimal comma or point, with spaces between thousands', () => {
    expect(parseNumber('12,5')).toBe(12.5);
    expect(parseNumber(' 12.5 ')).toBe(12.5);
    expect(parseNumber('25 600')).toBe(25600);
    expect(parseNumber('')).toBeNaN();
    expect(parseNumber('abc')).toBeNaN();
  });

  it('prints a number with the decimals it was written with', () => {
    setLang('en');
    expect(formatNumber(58)).toBe('58');
    expect(formatNumber(0.15)).toBe('0.15');
    expect(formatNumber(1.23456789)).toBe('1.2346');
    setLang('bg');
    expect(formatNumber(0.15)).toBe('0,15');
  });
});
