import { useEffect, useState, useRef } from 'react';
import './App.css';
import { useEggTimer } from './hooks/useEggTimer';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useNotifications } from './hooks/useNotifications';
import { useWakeLock } from './hooks/useWakeLock';
import { getActiveNotifications } from './core/notificationScheduler';
import { getCountdown } from './core/countdown';
import { useCountdownTicks } from './hooks/useCountdownTicks';
import { EggForm } from './components/EggForm';
import { EggList } from './components/EggList';
import { TimerDisplay } from './components/TimerDisplay';
import { TimerControls } from './components/TimerControls';
import {
  NotificationBanner,
  NotificationBannerRef,
} from './components/NotificationBanner';

function App() {
  const {
    state,
    addEgg,
    removeEgg,
    removeAllEggs,
    startTimer,
    pauseTimer,
    resetTimer,
    restoreEggs,
    restoreTimerState,
  } = useEggTimer();

  const {
    permission,
    requestPermission,
    sendNotification,
    playTick,
    initializeAudio,
    audioReady,
    isIOS,
  } = useNotifications();

  // Keep screen awake when timer is running or cooling
  const shouldStayAwake =
    state.status === 'running' || state.status === 'cooling';
  useWakeLock(shouldStayAwake);

  // Persist banner dismissal in localStorage
  const [dismissedPermissionBanner, setDismissedPermissionBanner] = useState(
    () => {
      try {
        const stored = localStorage.getItem('notification-banner-dismissed');
        return stored === 'true';
      } catch {
        return false;
      }
    }
  );

  // Save dismissal state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        'notification-banner-dismissed',
        String(dismissedPermissionBanner)
      );
    } catch (error) {
      console.error('Failed to save banner dismissal state:', error);
    }
  }, [dismissedPermissionBanner]);

  const notificationBannerRef = useRef<NotificationBannerRef>(null);

  // Integrate localStorage persistence
  useLocalStorage({
    eggs: state.eggs,
    status: state.status,
    elapsedSeconds: state.elapsedSeconds,
    coolingElapsed: state.coolingElapsed,
    boilingEndTime: state.boilingEndTime,
    coolingEndTime: state.coolingEndTime,
    restoreEggs,
    restoreTimerState,
  });

  // Calculate active notifications based on current state
  // Called once per render - getActiveNotifications maintains internal state
  // to ensure each notification is only returned once
  const notifications = getActiveNotifications(
    state.timings,
    state.elapsedSeconds,
    state.totalTime,
    state.coolingElapsed,
    state.status
  );

  // 5-second countdown before adding eggs and before boiling ends
  const countdown = getCountdown(
    state.timings,
    state.totalTime,
    state.elapsedSeconds,
    state.status
  );
  useCountdownTicks(countdown?.secondsUntil ?? null, state.status, playTick);

  // Send browser notifications and play sounds when new notifications arrive
  // Include all state that affects notifications in dependencies
  useEffect(() => {
    if (notifications.length > 0) {
      console.log('[Egg Timer] Sending notifications:', notifications);
      notifications.forEach((notification) => {
        sendNotification(notification);
      });
    }
  }, [
    state.timings,
    state.elapsedSeconds,
    state.totalTime,
    state.coolingElapsed,
    state.status,
    notifications,
    sendNotification,
  ]);

  // Auto-dismiss banner if permission is granted or denied
  useEffect(() => {
    if (permission !== 'default') {
      // This is intentional - we want to auto-dismiss when permission changes
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDismissedPermissionBanner(true);
    }
  }, [permission]);

  // Show permission banner if permission is default and not dismissed
  const showPermissionBanner =
    permission === 'default' && !dismissedPermissionBanner;

  const handleRequestPermission = async () => {
    await requestPermission();
    // Banner will be auto-dismissed when permission changes
  };

  const handleDismissPermissionBanner = () => {
    setDismissedPermissionBanner(true);
  };

  const handleRemoveAllEggs = () => {
    removeAllEggs();
    notificationBannerRef.current?.clearAll();
  };

  const handleStartTimer = () => {
    // Initialize audio context on iOS before starting timer
    // This ensures audio can play during timer events
    initializeAudio();
    startTimer();
  };

  // Determine if controls should be disabled
  const isTimerActive =
    state.status === 'running' || state.status === 'cooling';

  return (
    <div className="app">
      <header className="app-header">
        <h1>🥚 Egg Timer</h1>
        <p className="app-subtitle">Perfect eggs every time</p>

        {showPermissionBanner && permission === 'default' && (
          <div className="permission-banner">
            <p>Enable notifications to be alerted when to add eggs!</p>
            {isIOS && (
              <p className="warning-text" style={{ fontSize: '0.9em' }}>
                📱 On iPhone: For best results, add this app to your home
                screen. Tap the Share button{' '}
                <span style={{ fontSize: '1.2em' }}>⎋</span> and select
                &quot;Add to Home Screen&quot;.
              </p>
            )}
            {!isIOS && !window.isSecureContext && (
              <p className="warning-text" style={{ fontSize: '0.9em' }}>
                ⚠️ Notifications may not work over HTTP. For full support, use
                HTTPS.
              </p>
            )}
            <div className="permission-buttons">
              <button onClick={handleRequestPermission} className="btn-primary">
                Enable Notifications
              </button>
              <button
                onClick={handleDismissPermissionBanner}
                className="btn-secondary"
              >
                Not Now
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="app-main">
        <NotificationBanner
          ref={notificationBannerRef}
          notifications={notifications}
        />

        <div className="app-layout">
          <section className="input-section">
            <EggForm onAddEgg={addEgg} disabled={isTimerActive} />

            <EggList
              eggs={state.eggs}
              timings={state.timings}
              totalTime={state.totalTime}
              onRemoveEgg={removeEgg}
              disabled={isTimerActive}
              elapsedSeconds={state.elapsedSeconds}
              countdown={countdown}
            />
          </section>

          <section className="timer-section">
            <TimerDisplay state={state} countdown={countdown} />

            <TimerControls
              state={state}
              onStart={handleStartTimer}
              onPause={pauseTimer}
              onReset={resetTimer}
              onRemoveAllEggs={handleRemoveAllEggs}
            />
          </section>
        </div>
      </main>

      <footer className="app-footer">
        <p>
          Notification permission:{' '}
          <strong>
            {permission === 'granted'
              ? '✓ Enabled'
              : permission === 'denied'
                ? '✗ Denied'
                : '○ Not set'}
          </strong>
          {isIOS && (
            <>
              {' | '}
              Audio: <strong>{audioReady ? '✓ Ready' : '○ Not ready'}</strong>
            </>
          )}
        </p>
        <p className="app-version">
          Version:{' '}
          {import.meta.env.VITE_GIT_COMMIT_SHA?.substring(0, 7) || 'dev'}
        </p>
      </footer>
    </div>
  );
}

export default App;
