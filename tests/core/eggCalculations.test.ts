import { describe, it, expect } from 'vitest';
import {
  calculateBoilTime,
  calculateEggTimings,
  getAdjustmentScale,
  getTotalTime,
  mergeCloseAddTimes,
  ADD_TIME_MERGE_SECONDS,
} from '../../src/core/eggCalculations';
import { Egg } from '../../src/types';

describe('getAdjustmentScale', () => {
  // Adjustments scale with the egg's minor diameter squared, ~ weight^(2/3),
  // relative to a 67.5 g reference egg
  it('is exactly 1 at the 67.5 g reference weight', () => {
    expect(getAdjustmentScale(67.5)).toBe(1);
  });

  it.each([
    [45, 0.76314],
    [50, 0.81867],
    [60, 0.92448],
    [70, 1.02454],
    [80, 1.11993],
  ])('scales a %i g egg by %f', (weight, expected) => {
    expect(getAdjustmentScale(weight)).toBeCloseTo(expected, 5);
  });

  it('grows slower than proportional to weight', () => {
    // Doubling the weight scales by 2^(2/3) ~ 1.587, not 2
    expect(getAdjustmentScale(90) / getAdjustmentScale(45)).toBeCloseTo(
      Math.pow(2, 2 / 3),
      10
    );
  });
});

describe('calculateBoilTime', () => {
  it('scales doneness and temperature adjustments with egg weight', () => {
    // 197 + 4.6 * 80 + (90 - 30) * 1.11993 = 632.20
    expect(
      calculateBoilTime({
        id: '1',
        weight: 80,
        doneness: 'hard',
        temperature: 'room',
      })
    ).toBe(632);

    // 197 + 4.6 * 45 - 30 * 0.76314 = 381.11
    expect(
      calculateBoilTime({
        id: '2',
        weight: 45,
        doneness: 'soft',
        temperature: 'refrigerated',
      })
    ).toBe(381);
  });

  it('should calculate base formula correctly for 50g medium refrigerated egg', () => {
    const egg: Egg = {
      id: '1',
      weight: 50,
      doneness: 'medium',
      temperature: 'refrigerated',
    };
    // 197 + 4.6 * 50 + 0 + 0 = 197 + 230 = 427
    expect(calculateBoilTime(egg)).toBe(427);
  });

  it('should calculate soft boiled egg correctly', () => {
    const egg: Egg = {
      id: '1',
      weight: 50,
      doneness: 'soft',
      temperature: 'refrigerated',
    };
    // 197 + 4.6 * 50 - 30 * 0.81867 = 402.44
    expect(calculateBoilTime(egg)).toBe(402);
  });

  it('should calculate medium-hard boiled egg correctly', () => {
    const egg: Egg = {
      id: '1',
      weight: 50,
      doneness: 'medium-hard',
      temperature: 'refrigerated',
    };
    // 197 + 4.6 * 50 + 45 * 0.81867 = 463.84
    expect(calculateBoilTime(egg)).toBe(464);
  });

  it('should calculate hard boiled egg correctly', () => {
    const egg: Egg = {
      id: '1',
      weight: 50,
      doneness: 'hard',
      temperature: 'refrigerated',
    };
    // 197 + 4.6 * 50 + 90 * 0.81867 = 500.68
    expect(calculateBoilTime(egg)).toBe(501);
  });

  it('should calculate room temperature egg correctly', () => {
    const egg: Egg = {
      id: '1',
      weight: 50,
      doneness: 'medium',
      temperature: 'room',
    };
    // 197 + 4.6 * 50 - 30 * 0.81867 = 402.44
    expect(calculateBoilTime(egg)).toBe(402);
  });

  it('should handle room temperature soft boiled egg', () => {
    const egg: Egg = {
      id: '1',
      weight: 50,
      doneness: 'soft',
      temperature: 'room',
    };
    // 197 + 4.6 * 50 - (30 + 30) * 0.81867 = 377.88
    expect(calculateBoilTime(egg)).toBe(378);
  });

  it('should handle small eggs (30g)', () => {
    const egg: Egg = {
      id: '1',
      weight: 30,
      doneness: 'medium',
      temperature: 'refrigerated',
    };
    // 197 + 4.6 * 30 = 197 + 138 = 335
    expect(calculateBoilTime(egg)).toBe(335);
  });

  it('should handle large eggs (80g)', () => {
    const egg: Egg = {
      id: '1',
      weight: 80,
      doneness: 'medium',
      temperature: 'refrigerated',
    };
    // 197 + 4.6 * 80 = 197 + 368 = 565
    expect(calculateBoilTime(egg)).toBe(565);
  });

  it('should round the result to nearest integer', () => {
    const egg: Egg = {
      id: '1',
      weight: 55,
      doneness: 'medium',
      temperature: 'refrigerated',
    };
    // 197 + 4.6 * 55 = 197 + 253 = 450
    expect(calculateBoilTime(egg)).toBe(450);
  });
});

describe('calculateEggTimings', () => {
  it('should return empty array for empty egg list', () => {
    const timings = calculateEggTimings([]);
    expect(timings).toEqual([]);
  });

  it('should calculate timing for single egg', () => {
    const eggs: Egg[] = [
      {
        id: 'egg1',
        weight: 50,
        doneness: 'medium',
        temperature: 'refrigerated',
      },
    ];

    const timings = calculateEggTimings(eggs);

    expect(timings).toHaveLength(1);
    expect(timings[0]).toEqual({
      eggId: 'egg1',
      boilTime: 427,
      addAtSecond: 0, // Only egg, add immediately
    });
  });

  it('should calculate staggered timings for multiple eggs', () => {
    const eggs: Egg[] = [
      {
        id: 'egg-a',
        weight: 50,
        doneness: 'soft',
        temperature: 'refrigerated',
      }, // 197 + 230 - 30 * 0.81867 = 402s
      {
        id: 'egg-b',
        weight: 70,
        doneness: 'hard',
        temperature: 'refrigerated',
      }, // 197 + 322 + 90 * 1.02454 = 611s
      {
        id: 'egg-c',
        weight: 60,
        doneness: 'medium',
        temperature: 'refrigerated',
      }, // 197 + 276 = 473s
    ];

    const timings = calculateEggTimings(eggs);

    expect(timings).toHaveLength(3);

    // Find timings for each egg
    const timingA = timings.find((t) => t.eggId === 'egg-a');
    const timingB = timings.find((t) => t.eggId === 'egg-b');
    const timingC = timings.find((t) => t.eggId === 'egg-c');

    // Egg B has longest time (611s), should be added first
    expect(timingB?.boilTime).toBe(611);
    expect(timingB?.addAtSecond).toBe(0);

    // Egg C should be added after 138s (611 - 473)
    expect(timingC?.boilTime).toBe(473);
    expect(timingC?.addAtSecond).toBe(138);

    // Egg A should be added after 209s (611 - 402)
    expect(timingA?.boilTime).toBe(402);
    expect(timingA?.addAtSecond).toBe(209);
  });

  it('should handle eggs with same boil time', () => {
    const eggs: Egg[] = [
      {
        id: 'egg1',
        weight: 50,
        doneness: 'medium',
        temperature: 'refrigerated',
      },
      {
        id: 'egg2',
        weight: 50,
        doneness: 'medium',
        temperature: 'refrigerated',
      },
    ];

    const timings = calculateEggTimings(eggs);

    expect(timings).toHaveLength(2);
    // Both should have same boil time and be added at second 0
    expect(timings[0].boilTime).toBe(427);
    expect(timings[0].addAtSecond).toBe(0);
    expect(timings[1].boilTime).toBe(427);
    expect(timings[1].addAtSecond).toBe(0);
  });

  it('should maintain egg IDs in timings', () => {
    const eggs: Egg[] = [
      {
        id: 'unique-id-123',
        weight: 50,
        doneness: 'medium',
        temperature: 'refrigerated',
      },
      {
        id: 'unique-id-456',
        weight: 60,
        doneness: 'hard',
        temperature: 'refrigerated',
      },
    ];

    const timings = calculateEggTimings(eggs);

    const eggIds = timings.map((t) => t.eggId);
    expect(eggIds).toContain('unique-id-123');
    expect(eggIds).toContain('unique-id-456');
  });
});

describe('mergeCloseAddTimes', () => {
  const timing = (eggId: string, addAtSecond: number) => ({
    eggId,
    boilTime: 500 - addAtSecond,
    addAtSecond,
  });

  it('merges eggs due within 3 seconds into one add moment', () => {
    expect(ADD_TIME_MERGE_SECONDS).toBe(3);
    const merged = mergeCloseAddTimes([
      timing('a', 100),
      timing('b', 103),
      timing('c', 104),
    ]);
    expect(merged.map((t) => t.addAtSecond)).toEqual([100, 100, 104]);
  });

  it('anchors each group at its earliest egg instead of chaining', () => {
    // 0, 2, 4, 6: a chain would merge all four and shift the last by 6s
    const merged = mergeCloseAddTimes([
      timing('a', 6),
      timing('b', 0),
      timing('c', 4),
      timing('d', 2),
    ]);
    expect(merged.map((t) => [t.eggId, t.addAtSecond])).toEqual([
      ['a', 4],
      ['b', 0],
      ['c', 4],
      ['d', 0],
    ]);
  });

  it('keeps boil times and egg order unchanged', () => {
    const input = [timing('a', 10), timing('b', 12)];
    const merged = mergeCloseAddTimes(input);
    expect(merged.map((t) => t.eggId)).toEqual(['a', 'b']);
    expect(merged.map((t) => t.boilTime)).toEqual([490, 488]);
  });
});

describe('calculateEggTimings add-time merging', () => {
  it('adds eggs due within 3 seconds of each other at the same moment', () => {
    const eggs: Egg[] = [
      {
        id: 'big',
        weight: 61.5,
        doneness: 'medium',
        temperature: 'refrigerated',
      }, // 480s
      {
        id: 'mid',
        weight: 60.5,
        doneness: 'medium',
        temperature: 'refrigerated',
      }, // 475s -> add at 5
      {
        id: 'small',
        weight: 60,
        doneness: 'medium',
        temperature: 'refrigerated',
      }, // 473s -> 7, merged to 5
    ];
    const timings = calculateEggTimings(eggs);
    expect(timings.map((t) => [t.eggId, t.addAtSecond])).toEqual([
      ['big', 0],
      ['mid', 5],
      ['small', 5],
    ]);
  });
});

describe('getTotalTime', () => {
  it('should return 0 for empty egg list', () => {
    expect(getTotalTime([])).toBe(0);
  });

  it('should return boil time for single egg', () => {
    const eggs: Egg[] = [
      {
        id: 'egg1',
        weight: 50,
        doneness: 'medium',
        temperature: 'refrigerated',
      },
    ];

    expect(getTotalTime(eggs)).toBe(427);
  });

  it('should return longest boil time for multiple eggs', () => {
    const eggs: Egg[] = [
      {
        id: 'egg1',
        weight: 50,
        doneness: 'soft',
        temperature: 'refrigerated',
      }, // 402s
      {
        id: 'egg2',
        weight: 70,
        doneness: 'hard',
        temperature: 'refrigerated',
      }, // 611s
      {
        id: 'egg3',
        weight: 60,
        doneness: 'medium',
        temperature: 'refrigerated',
      }, // 473s
    ];

    // Should return 611s (longest time)
    expect(getTotalTime(eggs)).toBe(611);
  });

  it('should handle all eggs with same boil time', () => {
    const eggs: Egg[] = [
      {
        id: 'egg1',
        weight: 50,
        doneness: 'medium',
        temperature: 'refrigerated',
      },
      {
        id: 'egg2',
        weight: 50,
        doneness: 'medium',
        temperature: 'refrigerated',
      },
      {
        id: 'egg3',
        weight: 50,
        doneness: 'medium',
        temperature: 'refrigerated',
      },
    ];

    expect(getTotalTime(eggs)).toBe(427);
  });
});

describe('integration: full calculation flow', () => {
  it('should calculate complete timing schedule correctly', () => {
    // Real-world scenario: cooking 3 different eggs
    const eggs: Egg[] = [
      {
        id: 'breakfast-soft',
        weight: 55,
        doneness: 'soft',
        temperature: 'refrigerated',
      },
      {
        id: 'salad-medium',
        weight: 60,
        doneness: 'medium',
        temperature: 'room',
      },
      {
        id: 'deviled-hard',
        weight: 65,
        doneness: 'hard',
        temperature: 'refrigerated',
      },
    ];

    const timings = calculateEggTimings(eggs);
    const totalTime = getTotalTime(eggs);

    // Verify all eggs finish at the same time
    timings.forEach((timing) => {
      expect(timing.addAtSecond + timing.boilTime).toBe(totalTime);
    });

    // Verify we have timing for each egg
    expect(timings).toHaveLength(3);

    // Verify timings are sorted logically (could add at different times)
    const addTimes = timings.map((t) => t.addAtSecond);
    expect(Math.min(...addTimes)).toBe(0); // At least one egg starts at 0
  });
});
