import { describe, it, expect } from 'vitest';
import { calculateSM2 } from './srs';

describe('calculateSM2 (SM-2 algorithm)', () => {

  it('returns an interval of 1 day for a first successful review (q >= 3, repetition 0)', () => {
    const result = calculateSM2(4, 0, 0, 2.5);
    expect(result.interval).toBe(1);
    expect(result.repetition).toBe(1);
  });

  it('returns an interval of 6 days for a second successful review (q >= 3, repetition 1)', () => {
    const result = calculateSM2(4, 1, 1, 2.5);
    expect(result.interval).toBe(6);
    expect(result.repetition).toBe(2);
  });

  it('multiplies previous interval by ease factor for repetition >= 2', () => {
    const result = calculateSM2(4, 2, 10, 2.5);
    expect(result.interval).toBe(25); // 10 * 2.5
    expect(result.repetition).toBe(3);
  });

  it('resets repetition to 0 and interval to 1 on a failed review (q < 3)', () => {
    const result = calculateSM2(2, 5, 30, 2.5);
    expect(result.interval).toBe(1);
    expect(result.repetition).toBe(0);
  });

  it('clamps quality below 0 to 0', () => {
    const result = calculateSM2(-1, 0, 0, 2.5);
    expect(result.repetition).toBe(0);
    expect(result.interval).toBe(1);
  });

  it('clamps quality above 5 to 5', () => {
    const result = calculateSM2(10, 2, 10, 2.5);
    expect(result.interval).toBe(25);
    expect(result.repetition).toBe(3);
  });

  it('decreases ease factor more for low quality', () => {
    const highQuality = calculateSM2(5, 2, 10, 2.5).easeFactor;
    const lowQuality = calculateSM2(1, 2, 10, 2.5).easeFactor;
    expect(lowQuality).toBeLessThan(highQuality);
  });

  it('never lets ease factor drop below 1.3', () => {
    const result = calculateSM2(0, 2, 10, 1.4);
    expect(result.easeFactor).toBeGreaterThanOrEqual(1.3);
  });

  it('sets nextReview in the future based on interval', () => {
    const before = Date.now();
    const result = calculateSM2(4, 0, 0, 2.5);
    const after = Date.now();
    expect(result.nextReview).toBeGreaterThanOrEqual(before);
    expect(result.nextReview).toBeLessThanOrEqual(after + 24 * 60 * 60 * 1000 + 1000);
  });

  it('rounds ease factor to 2 decimal places after SM-2 calculation', () => {
    // With quality=3, the ease factor decreases by 0.14 (from SM-2 formula)
    // 2.512345 - 0.14 = 2.372345 -> rounded to 2.37
    const result = calculateSM2(3, 2, 10, 2.512345);
    expect(result.easeFactor).toBeCloseTo(2.37, 2);
    expect(String(result.easeFactor).split('.')[1]?.length).toBeLessThanOrEqual(2);
  });
});
