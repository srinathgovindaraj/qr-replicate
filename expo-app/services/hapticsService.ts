import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Fires gentle tactile feedback on supported devices when haptics are enabled.
 * Safely no-ops on web or unsupported hardware.
 */
export async function triggerScanSuccessHaptic(enabled: boolean): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Ignore haptic errors on devices without a taptic engine
  }
}

export async function triggerErrorHaptic(enabled: boolean): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  } catch {
    // Ignore
  }
}

export async function triggerSelectionHaptic(enabled: boolean): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.selectionAsync();
  } catch {
    // Ignore
  }
}
