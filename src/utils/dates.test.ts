import { describe, expect, it } from 'vitest';
import { formatCompactPrintTime } from './dates';

describe('formatCompactPrintTime', () => {
  it('returns empty string for empty or undefined inputs', () => {
    expect(formatCompactPrintTime(undefined)).toBe('');
    expect(formatCompactPrintTime('')).toBe('');
    expect(formatCompactPrintTime('   ')).toBe('');
    expect(formatCompactPrintTime('cca')).toBe('');
  });

  it('strips cca/approximate prefixes and leading zero from hours', () => {
    expect(formatCompactPrintTime('cca 06:45')).toBe('6:45');
    expect(formatCompactPrintTime('cca 07:05')).toBe('7:05');
    expect(formatCompactPrintTime('CCA. 09:00')).toBe('9:00');
    expect(formatCompactPrintTime('~ 08:30')).toBe('8:30');
    expect(formatCompactPrintTime('approx. 07:15')).toBe('7:15');
    expect(formatCompactPrintTime('asi 06:55')).toBe('6:55');
    expect(formatCompactPrintTime('06:45')).toBe('6:45');
    expect(formatCompactPrintTime('6:45')).toBe('6:45');
    expect(formatCompactPrintTime('00:15')).toBe('0:15');
    expect(formatCompactPrintTime('17.30')).toBe('17:30');
  });

  it('collapses time ranges to start time only', () => {
    expect(formatCompactPrintTime('cca 15:00–15:15')).toBe('15:00');
    expect(formatCompactPrintTime('cca 15:40–16:40')).toBe('15:40');
    expect(formatCompactPrintTime('cca 07:30-07:45')).toBe('7:30');
    expect(formatCompactPrintTime('08:00 - 09:00')).toBe('8:00');
    expect(formatCompactPrintTime('16:40—17:10')).toBe('16:40');
  });

  it('preserves non-time free text after stripping cca prefix', () => {
    expect(formatCompactPrintTime('po škole')).toBe('po škole');
    expect(formatCompactPrintTime('cca po obědě')).toBe('po obědě');
    expect(formatCompactPrintTime('cca 08:00 škola')).toBe('8:00 škola');
  });
});
