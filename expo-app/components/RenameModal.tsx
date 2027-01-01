import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/AppButton';
import { APP_INFO } from '@/constants/app';
import { useTheme } from '@/hooks/useTheme';
import { RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import { validateTicketLabel } from '@/utils/validation';

interface RenameModalProps {
  visible: boolean;
  initialName: string;
  onCancel: () => void;
  onSave: (newName: string) => void | Promise<void>;
}

export function RenameModal({ visible, initialName, onCancel, onSave }: RenameModalProps) {
  const { colors } = useTheme();
  const [value, setValue] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setValue(initialName);
      setError(null);
      setSaving(false);
    }
  }, [visible, initialName]);

  const handleConfirm = async () => {
    const validated = validateTicketLabel(value);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    try {
      await onSave(validated.value);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
            Rename Ticket
          </Text>
          <Text
            style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 4 }]}
          >
            Renaming only updates your label. The QR payload is never changed.
          </Text>

          <TextInput
            value={value}
            onChangeText={(text) => {
              setValue(text);
              if (error) setError(null);
            }}
            maxLength={APP_INFO.maxLabelLength}
            placeholder="e.g. Central to Airport"
            placeholderTextColor={colors.textSecondary}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => void handleConfirm()}
            accessibilityLabel="Ticket name"
            style={[
              styles.input,
              TYPOGRAPHY.body,
              {
                color: colors.textPrimary,
                backgroundColor: colors.background,
                borderColor: error ? colors.error : colors.border,
              },
            ]}
          />

          {error ? (
            <Text style={[TYPOGRAPHY.caption, { color: colors.error, marginTop: 6 }]}>
              {error}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <View style={styles.actionBtn}>
              <AppButton label="Cancel" variant="secondary" compact onPress={onCancel} />
            </View>
            <View style={styles.actionBtn}>
              <AppButton
                label="Save"
                variant="primary"
                compact
                loading={saving}
                onPress={() => void handleConfirm()}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  sheet: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: SPACING.lg,
  },
  input: {
    marginTop: SPACING.md,
    borderWidth: 1,
    borderRadius: RADIUS.button,
    paddingHorizontal: SPACING.md,
    minHeight: TOUCH_TARGET.min + 4,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.sm + 4,
    marginTop: SPACING.lg,
  },
  actionBtn: {
    flex: 1,
  },
});
