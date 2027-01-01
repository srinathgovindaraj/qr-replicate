import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  getCurrentBrightness,
  restoreBrightness,
  setAppBrightness,
} from '@/services/brightnessService';

/**
 * Raises screen brightness to 100% while displaying a full-screen QR code,
 * restores the user's previous brightness when leaving the screen or
 * backgrounding the app, and re-applies maximum brightness when returning.
 */
export function useFullscreenBrightness(enabled: boolean): void {
  const previousBrightnessRef = useRef<number | null>(null);
  const boostedRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;

    let mounted = true;

    const applyBoost = async () => {
      const current = await getCurrentBrightness();
      if (!mounted) return;
      if (previousBrightnessRef.current === null && current !== null) {
        previousBrightnessRef.current = current;
      }
      const ok = await setAppBrightness(1.0);
      if (mounted && ok) {
        boostedRef.current = true;
      }
    };

    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void applyBoost();
      } else if (boostedRef.current) {
        boostedRef.current = false;
        void restoreBrightness(previousBrightnessRef.current);
      }
    };

    void applyBoost();
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      mounted = false;
      subscription.remove();
      if (boostedRef.current) {
        boostedRef.current = false;
        void restoreBrightness(previousBrightnessRef.current);
      }
    };
  }, [enabled]);
}
