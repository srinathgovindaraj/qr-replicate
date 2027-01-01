import * as Brightness from 'expo-brightness';
import { Platform } from 'react-native';

/**
 * Safely reads the current screen brightness level (0.0 to 1.0), returning null if unavailable.
 */
export async function getCurrentBrightness(): Promise<number | null> {
  if (Platform.OS === 'web') return null;
  try {
    const available = await Brightness.isAvailableAsync();
    if (!available) return null;
    const value = await Brightness.getBrightnessAsync();
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1) {
      return value;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Sets the app window brightness (0.0 to 1.0) without requesting invasive system-write permissions.
 */
export async function setAppBrightness(level: number): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const available = await Brightness.isAvailableAsync();
    if (!available) return false;
    const clamped = Math.max(0.05, Math.min(1, level));
    await Brightness.setBrightnessAsync(clamped);
    return true;
  } catch {
    return false;
  }
}

/**
 * Restores a previously captured screen brightness level.
 * Falls back to resetting the Android window brightness override when no previous value is known.
 */
export async function restoreBrightness(previousLevel: number | null): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const available = await Brightness.isAvailableAsync();
    if (!available) return;
    if (previousLevel !== null && Number.isFinite(previousLevel)) {
      await Brightness.setBrightnessAsync(Math.max(0.05, Math.min(1, previousLevel)));
    } else if (Platform.OS === 'android') {
      await Brightness.restoreSystemBrightnessAsync();
    }
  } catch {
    // Never throw during screen teardown
  }
}
