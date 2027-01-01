import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowDownLeft, Pencil, QrCode, Trash } from 'lucide-react-native';

import { useTheme } from '@/hooks/useTheme';
import { FONT_FAMILY, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import type { Ticket } from '@/types/ticket';
import { formatTicketTimestamp } from '@/utils/dateFormat';

interface TicketRowProps {
  ticket: Ticket;
  onPress: (ticket: Ticket) => void;
  onRename?: (ticket: Ticket) => void;
  onDelete?: (ticket: Ticket) => void;
  /** When true, renders flat inside a grouped soft container with no outer radius. */
  grouped?: boolean;
  isLast?: boolean;
}

export const TicketRow = React.memo(function TicketRow({
  ticket,
  onPress,
  onRename,
  onDelete,
  grouped = false,
  isLast = false,
}: TicketRowProps) {
  const { colors } = useTheme();
  const isVerified = ticket.verified;

  return (
    <Pressable
      onPress={() => onPress(ticket)}
      accessibilityRole="button"
      accessibilityLabel={`Open ticket ${ticket.label}`}
      style={({ pressed }) => [
        styles.row,
        grouped ? styles.groupedRow : styles.cardRow,
        {
          backgroundColor: grouped
            ? pressed
              ? colors.surfaceMuted
              : 'transparent'
            : pressed
              ? colors.surfaceMuted
              : colors.surface,
          borderBottomWidth: grouped && !isLast ? StyleSheet.hairlineWidth : 0,
          borderBottomColor: colors.border,
        },
      ]}
    >
      {/* Circular emblem matching reference row icon style */}
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: isVerified ? colors.successSoft : colors.surfaceElevated,
          },
        ]}
      >
        {isVerified ? (
          <ArrowDownLeft size={19} color={colors.success} strokeWidth={2.2} />
        ) : (
          <QrCode size={18} color={colors.textPrimary} strokeWidth={2} />
        )}
      </View>

      <View style={styles.meta}>
        <Text
          style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}
          numberOfLines={1}
        >
          {ticket.label}
        </Text>
        <Text
          style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}
          numberOfLines={1}
        >
          {ticket.source === 'gallery' ? 'Imported' : 'Scanned'} ·{' '}
          {formatTicketTimestamp(ticket.scannedAt)}
        </Text>
      </View>

      {onRename || onDelete ? (
        <View style={styles.actions}>
          {onRename ? (
            <Pressable
              onPress={() => onRename(ticket)}
              accessibilityRole="button"
              accessibilityLabel={`Rename ${ticket.label}`}
              hitSlop={4}
              style={({ pressed }) => [
                styles.iconAction,
                { backgroundColor: pressed ? colors.border : colors.surfaceElevated },
              ]}
            >
              <Pencil size={15} color={colors.textSecondary} strokeWidth={2} />
            </Pressable>
          ) : null}
          {onDelete ? (
            <Pressable
              onPress={() => onDelete(ticket)}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${ticket.label}`}
              hitSlop={4}
              style={({ pressed }) => [
                styles.iconAction,
                { backgroundColor: pressed ? colors.errorSoft : colors.surfaceElevated },
              ]}
            >
              <Trash size={15} color={colors.error} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={styles.rightMeta}>
          <Text
            style={[
              styles.statusText,
              { color: isVerified ? colors.success : colors.textPrimary },
            ]}
          >
            {isVerified ? 'Verified' : 'Saved'}
          </Text>
          {ticket.qrVersion ? (
            <Text style={[styles.subRight, { color: colors.textSecondary }]}>
              v{ticket.qrVersion} · {ticket.byteLength}B
            </Text>
          ) : null}
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    minHeight: 70,
  },
  cardRow: {
    borderRadius: RADIUS.card,
    paddingVertical: SPACING.sm + 4,
  },
  groupedRow: {
    paddingVertical: SPACING.sm + 6,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm + 4,
  },
  meta: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  rightMeta: {
    alignItems: 'flex-end',
  },
  statusText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  subRight: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconAction: {
    width: TOUCH_TARGET.min - 6,
    height: TOUCH_TARGET.min - 6,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
