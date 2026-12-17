import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useCountdownTicks } from '../../src/hooks/useCountdownTicks';
import { TimerState } from '../../src/types';

type Props = { seconds: number | null; status: TimerState['status'] };

function setup(initial: Props) {
  const playTick = vi.fn();
  const hook = renderHook(
    ({ seconds, status }: Props) =>
      useCountdownTicks(seconds, status, playTick),
    { initialProps: initial }
  );
  return { playTick, ...hook };
}

describe('useCountdownTicks', () => {
  it('ticks once for each countdown second while running', () => {
    const { playTick, rerender } = setup({ seconds: null, status: 'running' });
    expect(playTick).not.toHaveBeenCalled();

    for (const seconds of [5, 4, 3, 2, 1]) {
      rerender({ seconds, status: 'running' });
    }
    rerender({ seconds: null, status: 'running' }); // event reached

    expect(playTick).toHaveBeenCalledTimes(5);
  });

  it('does not tick twice for the same second on re-render', () => {
    const { playTick, rerender } = setup({ seconds: 3, status: 'running' });
    rerender({ seconds: 3, status: 'running' });
    expect(playTick).toHaveBeenCalledTimes(1);
  });

  it('does not tick while paused', () => {
    const { playTick } = setup({ seconds: 3, status: 'paused' });
    expect(playTick).not.toHaveBeenCalled();
  });
});
