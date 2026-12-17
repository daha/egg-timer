import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TimerDisplay } from '../../src/components/TimerDisplay';
import { EggItem } from '../../src/components/EggItem';
import { Countdown } from '../../src/core/countdown';
import { TimerState } from '../../src/types';

const runningState: TimerState = {
  eggs: [],
  timings: [],
  totalTime: 300,
  status: 'running',
  elapsedSeconds: 97,
  coolingElapsed: 0,
  boilingEndTime: null,
  coolingEndTime: null,
};

describe('TimerDisplay countdown', () => {
  it('shows no countdown when there is none', () => {
    render(<TimerDisplay state={runningState} countdown={null} />);
    expect(screen.queryByTestId('timer-countdown')).not.toBeInTheDocument();
  });

  it('shows the seconds left and which egg to add', () => {
    const countdown: Countdown = {
      type: 'add_egg',
      secondsUntil: 3,
      eggIds: ['b'],
      eggNumbers: [2],
    };
    render(<TimerDisplay state={runningState} countdown={countdown} />);

    const box = screen.getByTestId('timer-countdown');
    expect(box).toHaveTextContent('Add egg #2 in');
    expect(box).toHaveTextContent('3');
  });

  it('names all eggs to add together', () => {
    const countdown: Countdown = {
      type: 'add_egg',
      secondsUntil: 5,
      eggIds: ['a', 'c', 'd'],
      eggNumbers: [1, 3, 4],
    };
    render(<TimerDisplay state={runningState} countdown={countdown} />);
    expect(screen.getByTestId('timer-countdown')).toHaveTextContent(
      'Add eggs #1, #3 and #4 in'
    );
  });

  it('counts down to the end of boiling', () => {
    const countdown: Countdown = {
      type: 'boiling_done',
      secondsUntil: 1,
      eggIds: [],
      eggNumbers: [],
    };
    render(<TimerDisplay state={runningState} countdown={countdown} />);
    expect(screen.getByTestId('timer-countdown')).toHaveTextContent(
      'Boiling done in'
    );
  });
});

describe('EggItem countdown', () => {
  const egg = {
    id: 'b',
    weight: 60,
    doneness: 'medium' as const,
    temperature: 'refrigerated' as const,
  };
  const timing = { eggId: 'b', boilTime: 473, addAtSecond: 100 };

  it('marks the egg as upcoming with the seconds left', () => {
    const { container } = render(
      <EggItem
        egg={egg}
        timing={timing}
        onRemove={() => {}}
        disabled
        isTimeToAdd={false}
        countdownSeconds={3}
      />
    );
    expect(screen.getByText('Add in 3 s')).toBeInTheDocument();
    expect(container.querySelector('.egg-item')).toHaveClass('upcoming');
  });

  it('is not marked without a countdown', () => {
    const { container } = render(
      <EggItem
        egg={egg}
        timing={timing}
        onRemove={() => {}}
        disabled
        isTimeToAdd={false}
      />
    );
    expect(screen.queryByText(/Add in/)).not.toBeInTheDocument();
    expect(container.querySelector('.egg-item')).not.toHaveClass('upcoming');
  });
});
