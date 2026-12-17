import { Egg, DonenessLevel, TemperatureLevel, EggTiming } from '../types';

const DONENESS_ADJUSTMENTS: Record<DonenessLevel, number> = {
  soft: -30,
  medium: 0,
  'medium-hard': 45,
  hard: 90,
};

const TEMPERATURE_ADJUSTMENTS: Record<TemperatureLevel, number> = {
  refrigerated: 0,
  room: -30,
};

// Egg weight (grams) at which the adjustments above apply unscaled
const ADJUSTMENT_REFERENCE_WEIGHT = 67.5;

/**
 * Factor to scale the doneness and temperature adjustments for an egg's size.
 *
 * Heat reaches the yolk by conduction, so the time difference between two
 * yolk temperatures (or two starting temperatures) is proportional to the
 * egg's minor diameter squared. For eggs of similar shape the diameter
 * grows with weight^(1/3), so the adjustments scale with weight^(2/3).
 */
export function getAdjustmentScale(weight: number): number {
  return Math.pow(weight / ADJUSTMENT_REFERENCE_WEIGHT, 2 / 3);
}

export function calculateBoilTime(egg: Egg): number {
  const baseTime = 197 + 4.6 * egg.weight;
  const adjustment =
    DONENESS_ADJUSTMENTS[egg.doneness] +
    TEMPERATURE_ADJUSTMENTS[egg.temperature];

  return Math.round(baseTime + adjustment * getAdjustmentScale(egg.weight));
}

// Eggs due within this many seconds of each other are added together
export const ADD_TIME_MERGE_SECONDS = 3;

/**
 * Give eggs that are due within ADD_TIME_MERGE_SECONDS of each other the
 * same add time, so they get one countdown and one "add" moment.
 *
 * Each group is anchored at its earliest egg (no chaining), so an egg is
 * moved earlier by at most ADD_TIME_MERGE_SECONDS. It then boils that much
 * longer, which is negligible next to the 30-90 s doneness steps.
 */
export function mergeCloseAddTimes(timings: EggTiming[]): EggTiming[] {
  const sortedTimes = [...new Set(timings.map((t) => t.addAtSecond))].sort(
    (a, b) => a - b
  );

  const mergedTime = new Map<number, number>();
  let groupStart = -Infinity;
  for (const time of sortedTimes) {
    if (time - groupStart > ADD_TIME_MERGE_SECONDS) {
      groupStart = time;
    }
    mergedTime.set(time, groupStart);
  }

  return timings.map((timing) => ({
    ...timing,
    addAtSecond: mergedTime.get(timing.addAtSecond) ?? timing.addAtSecond,
  }));
}

export function calculateEggTimings(eggs: Egg[]): EggTiming[] {
  if (eggs.length === 0) return [];

  const timings: EggTiming[] = eggs.map((egg) => ({
    eggId: egg.id,
    boilTime: calculateBoilTime(egg),
    addAtSecond: 0, // Will be calculated next
  }));

  const maxBoilTime = Math.max(...timings.map((t) => t.boilTime));

  return mergeCloseAddTimes(
    timings.map((timing) => ({
      ...timing,
      addAtSecond: maxBoilTime - timing.boilTime,
    }))
  );
}

export function getTotalTime(eggs: Egg[]): number {
  if (eggs.length === 0) return 0;
  const timings = calculateEggTimings(eggs);
  return Math.max(...timings.map((t) => t.boilTime));
}
