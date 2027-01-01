import { BellOff, CircleCheck, CircleExclamationPoint, Info } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { InfoModal } from '@/components/InfoModal';
import { useNotifications } from '@/contexts/NotificationContext';
import { useTheme } from '@/hooks/useTheme';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import { formatTicketTimestamp } from '@/utils/dateFormat';

interface NotificationCenterModalProps {
  visible: boolean;
  onClose: () => void;
}

export function NotificationCenterModal({
  visible,
  onClose,
}: NotificationCenterModalProps) {
  const { colors } = useTheme();
  const { history, clearHistory } = useNotifications();

  return (
    <InfoModal
      visible={visible}
      title="Notifications"
      subtitle="Local app alerts · Never sent to servers"
      onClose={onClose}
    >
      {history.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View style={[styles.emptyCircle, { backgroundColor: colors.surface }]}>
            <BellOff size={24} color={colors.textSecondary} strokeWidth={1.9} />
          </View>
          <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
            All caught up
          </Text>
          <Text
            style={[
              TYPOGRAPHY.body,
              { color: colors.textSecondary, textAlign: 'center', marginTop: 6 },
            ]}
          >
            Scan verification results, saved ticket alerts, and local status updates appear here.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {history.map((item) => {
            const palette =
              item.tone === 'success'
                ? { bg: colors.successSoft, fg: colors.success }
                : item.tone === 'warning'
                  ? { bg: colors.warningSoft, fg: colors.warning }
                  : item.tone === 'error'
                    ? { bg: colors.errorSoft, fg: colors.error }
                    : { bg: colors.primarySoft, fg: colors.primary };

            const Icon =
              item.tone === 'success'
                ? CircleCheck
                : item.tone === 'warning' || item.tone === 'error'
                  ? CircleExclamationPoint
                  : Info;

            return (
              <View
                key={item.id}
                style={[styles.row, { backgroundColor: colors.surface }]}
              >
                <View style={[styles.iconCircle, { backgroundColor: palette.bg }]}>
                  <Icon size={17} color={palette.fg} strokeWidth={2.2} />
                </View>
                <View style={styles.textWrap}>
                  <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                    {item.title}
                  </Text>
                  {item.message ? (
                    <Text
                      style={[
                        TYPOGRAPHY.caption,
                        { color: colors.textSecondary, marginTop: 2 },
                      ]}
                    >
                      {item.message}
                    </Text>
                  ) : null}
                  <Text
                    style={[
                      TYPOGRAPHY.caption,
                      { color: colors.textSecondary, marginTop: 4, fontSize: 11 },
                    ]}
                  >
                    {formatTicketTimestamp(item.createdAt)}
                  </Text>
                </View>
              </View>
            );
          })}

          <View style={{ marginTop: SPACING.sm }}>
            <AppButton
              label="Clear Alerts"
              variant="secondary"
              compact
              onPress={clearHistory}
            />
          </View>
        </View>
      )}
    </InfoModal>
  );
}

const styles = StyleSheet.create({
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
  },
  emptyCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  list: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACING.md - 2,
    borderRadius: RADIUS.card,
    gap: 12,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  textWrap: {
    flex: 1,
  },
});
