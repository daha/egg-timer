import { useEffect, useRef } from 'react';
import { TimerState } from '../types';

/**
 * Play a short tick for each new countdown second while the timer runs.
 * `secondsUntil` is the countdown value (null when no countdown is shown).
 */
export function useCountdownTicks(
  secondsUntil: number | null,
  status: TimerState['status'],
  playTick: () => void
): void {
  // Keep the latest callback without re-running the effect when it changes
  const playTickRef = useRef(playTick);
  useEffect(() => {
    playTickRef.current = playTick;
  }, [playTick]);

  useEffect(() => {
    if (status === 'running' && secondsUntil !== null) {
      playTickRef.current();
    }
  }, [secondsUntil, status]);
}
