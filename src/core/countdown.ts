import { EggTiming, TimerState } from '../types';

// Seconds of warning before adding an egg or the end of boiling
export const COUNTDOWN_SECONDS = 5;

export interface Countdown {
  type: 'add_egg' | 'boiling_done';
  secondsUntil: number; // 1..COUNTDOWN_SECONDS
  eggIds: string[]; // eggs to add (empty for boiling_done)
  eggNumbers: number[]; // 1-based, in the order the eggs were added
}

/**
 * The next event within COUNTDOWN_SECONDS, if any.
 *
 * Covers adding eggs (except those added when the timer starts) and the end
 * of boiling. Shown while running, and frozen while paused. Returns null at
 * the event itself, where the regular notification takes over.
 */
export function getCountdown(
  timings: EggTiming[],
  totalTime: number,
  elapsedSeconds: number,
  status: TimerState['status']
): Countdown | null {
  if (status !== 'running' && status !== 'paused') return null;

  const upcomingAddTimes = timings
    .map((t) => t.addAtSecond)
    .filter((t) => t > 0 && t > elapsedSeconds);
  const nextAddTime = Math.min(...upcomingAddTimes); // Infinity if none

  if (nextAddTime < totalTime) {
    const secondsUntil = nextAddTime - elapsedSeconds;
    if (secondsUntil > COUNTDOWN_SECONDS) return null;

    const eggIds: string[] = [];
    const eggNumbers: number[] = [];
    timings.forEach((timing, index) => {
      if (timing.addAtSecond === nextAddTime) {
        eggIds.push(timing.eggId);
        eggNumbers.push(index + 1);
      }
    });
    return { type: 'add_egg', secondsUntil, eggIds, eggNumbers };
  }

  const secondsUntil = totalTime - elapsedSeconds;
  if (secondsUntil <= 0 || secondsUntil > COUNTDOWN_SECONDS) return null;
  return { type: 'boiling_done', secondsUntil, eggIds: [], eggNumbers: [] };
}
