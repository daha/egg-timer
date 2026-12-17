import { describe, it, expect } from 'vitest';
import { getCountdown, COUNTDOWN_SECONDS } from '../../src/core/countdown';
import { EggTiming } from '../../src/types';

// Egg numbers follow the order eggs were added (index in timings + 1),
// matching the "Add egg #N" notifications.
const timings: EggTiming[] = [
  { eggId: 'a', boilTime: 400, addAtSecond: 100 }, // egg #1
  { eggId: 'b', boilTime: 500, addAtSecond: 0 }, // egg #2, added at start
  { eggId: 'c', boilTime: 400, addAtSecond: 100 }, // egg #3, same moment as #1
  { eggId: 'd', boilTime: 300, addAtSecond: 200 }, // egg #4
];
const totalTime = 500;

describe('getCountdown', () => {
  it('counts down 5 seconds', () => {
    expect(COUNTDOWN_SECONDS).toBe(5);
  });

  it('returns null when no event is within 5 seconds', () => {
    expect(getCountdown(timings, totalTime, 94, 'running')).toBeNull();
  });

  it('counts down to adding eggs, grouping eggs due at the same moment', () => {
    expect(getCountdown(timings, totalTime, 95, 'running')).toEqual({
      type: 'add_egg',
      secondsUntil: 5,
      eggIds: ['a', 'c'],
      eggNumbers: [1, 3],
    });
    expect(getCountdown(timings, totalTime, 99, 'running')?.secondsUntil).toBe(
      1
    );
  });

  it('returns null at the moment of the event (the notification takes over)', () => {
    expect(getCountdown(timings, totalTime, 100, 'running')).toBeNull();
  });

  it('never counts down to the first egg(s) added when the timer starts', () => {
    // Egg #2 is added at 0s; before the start there is no countdown
    expect(getCountdown(timings, totalTime, 0, 'idle')).toBeNull();
    expect(getCountdown(timings, totalTime, 0, 'running')).toBeNull();
  });

  it('counts down to the end of boiling', () => {
    expect(getCountdown(timings, totalTime, 497, 'running')).toEqual({
      type: 'boiling_done',
      secondsUntil: 3,
      eggIds: [],
      eggNumbers: [],
    });
  });

  it('shows the frozen countdown while paused', () => {
    expect(getCountdown(timings, totalTime, 197, 'paused')).toMatchObject({
      type: 'add_egg',
      secondsUntil: 3,
      eggIds: ['d'],
    });
  });

  it('has no countdown while idle, cooling or complete', () => {
    expect(getCountdown(timings, totalTime, 497, 'idle')).toBeNull();
    expect(getCountdown(timings, totalTime, 500, 'cooling')).toBeNull();
    expect(getCountdown(timings, totalTime, 500, 'complete')).toBeNull();
  });

  it('counts down to an egg due less than 5 seconds after the start', () => {
    const early: EggTiming[] = [
      { eggId: 'x', boilTime: 400, addAtSecond: 0 },
      { eggId: 'y', boilTime: 396, addAtSecond: 4 },
    ];
    expect(getCountdown(early, 400, 0, 'running')).toMatchObject({
      type: 'add_egg',
      secondsUntil: 4,
      eggIds: ['y'],
      eggNumbers: [2],
    });
  });
});
