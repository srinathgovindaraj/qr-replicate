import { useRouter } from 'expo-router';
import {
  ArrowUpDown,
  ArrowUpRight,
  Bell,
  Columns2,
  ImagePlus,
  Info,
  ScanLine,
  ShieldCheck,
  Ticket as TicketIcon,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppCard } from '@/components/AppCard';
import { BrandLogo } from '@/components/BrandLogo';
import { InfoModal } from '@/components/InfoModal';
import { NotificationCenterModal } from '@/components/NotificationCenterModal';
import { APP_INFO } from '@/constants/app';
import { NOTICES } from '@/constants/legal';
import { useNotifications } from '@/contexts/NotificationContext';
import { TicketRow } from '@/features/tickets/TicketRow';
import { useGalleryImport } from '@/hooks/useGalleryImport';
import { useTheme } from '@/hooks/useTheme';
import { useTickets } from '@/hooks/useTickets';
import {
  FLOATING_TAB_CLEARANCE,
  FONT_FAMILY,
  RADIUS,
  SPACING,
  TOUCH_TARGET,
  TYPOGRAPHY,
} from '@/theme/tokens';
import type { Ticket } from '@/types/ticket';

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { tickets, loading } = useTickets();
  const { importing, importFromGallery } = useGalleryImport();
  const { unreadCount, markAllRead } = useNotifications();
  const [infoOpen, setInfoOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const verifiedCount = tickets.filter((t) => t.verified).length;
  const recentTickets = tickets.slice(0, 2);
  const quickListTickets = tickets.slice(0, 4);

  const handleOpenScanner = () => {
    router.push('/scanner');
  };

  const handleOpenAlerts = () => {
    markAllRead();
    setAlertsOpen(true);
  };

  const handleOpenTicket = (ticket: Ticket) => {
    router.push({ pathname: '/ticket/[id]', params: { id: ticket.id } });
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Minimal Top Header */}
        <View style={styles.topBar}>
          <BrandLogo size={38} />
          <View style={styles.topActions}>
            <Pressable
              onPress={handleOpenAlerts}
              accessibilityRole="button"
              accessibilityLabel="Open notifications"
              hitSlop={6}
              style={({ pressed }) => [
                styles.headerIconBtn,
                { opacity: pressed ? 0.55 : 1 },
              ]}
            >
              <Bell size={21} color={colors.textPrimary} strokeWidth={2} />
              {unreadCount > 0 ? (
                <View
                  style={[
                    styles.unreadDot,
                    { backgroundColor: colors.success, borderColor: colors.background },
                  ]}
                />
              ) : null}
            </Pressable>
            <Pressable
              onPress={() => setInfoOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="About and CMRL notice"
              hitSlop={6}
              style={({ pressed }) => [
                styles.headerIconBtn,
                { opacity: pressed ? 0.55 : 1 },
              ]}
            >
              <Info size={21} color={colors.textPrimary} strokeWidth={2} />
            </Pressable>
          </View>
        </View>

        {/* Flat Hero Summary (direct on clean white canvas) */}
        <View style={styles.heroBlock}>
          <Pressable
            onPress={() => setInfoOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Local ticket storage details"
            style={styles.eyebrowRow}
          >
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              {APP_INFO.name} · Saved tickets
            </Text>
            <Info size={14} color={colors.textSecondary} strokeWidth={2} />
          </Pressable>

          <Text style={[TYPOGRAPHY.heroNumber, { color: colors.textPrimary }]}>
            {tickets.length === 1 ? '1 Ticket' : `${tickets.length} Tickets`}
          </Text>

          <View style={styles.statusLine}>
            <ArrowUpRight size={15} color={colors.success} strokeWidth={2.4} />
            <Text style={[styles.statusCaption, { color: colors.success }]}>
              {tickets.length === 0
                ? 'Ready offline · 100% local'
                : `${verifiedCount} verified · Ready offline`}
            </Text>
          </View>
        </View>

        {/* 4-Tile Quick Action Row */}
        <View style={styles.quickGrid}>
          <QuickActionTile
            label="Scan"
            icon={<ScanLine size={21} color={colors.textPrimary} strokeWidth={2} />}
            onPress={handleOpenScanner}
          />
          <QuickActionTile
            label={importing ? 'Loading…' : 'Import'}
            icon={
              importing ? (
                <ActivityIndicator size="small" color={colors.textPrimary} />
              ) : (
                <ImagePlus size={21} color={colors.textPrimary} strokeWidth={2} />
              )
            }
            onPress={() => void importFromGallery()}
            disabled={importing}
          />
          <QuickActionTile
            label="Compare"
            icon={<Columns2 size={21} color={colors.textPrimary} strokeWidth={2} />}
            onPress={() => router.push('/compare')}
          />
          <QuickActionTile
            label="Tickets"
            icon={<TicketIcon size={21} color={colors.textPrimary} strokeWidth={2} />}
            onPress={() => router.push('/(tabs)/tickets')}
          />
        </View>

        {/* Recent Activity Section */}
        <View style={styles.sectionHeader}>
          <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
            Recent
          </Text>
          <Pressable
            onPress={() => router.push('/(tabs)/tickets')}
            accessibilityRole="button"
            accessibilityLabel="View all tickets"
            hitSlop={8}
            style={styles.sectionLinkBtn}
          >
            <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary, fontSize: 14 }]}>
              View all
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={colors.textSecondary} />
          </View>
        ) : recentTickets.length === 0 ? (
          <Pressable
            onPress={handleOpenScanner}
            accessibilityRole="button"
            accessibilityLabel="Scan your first QR ticket"
            style={({ pressed }) => [
              styles.emptyActivityCard,
              { backgroundColor: pressed ? colors.surfaceMuted : colors.surface },
            ]}
          >
            <View
              style={[
                styles.emptyIconCircle,
                { backgroundColor: colors.surfaceElevated },
              ]}
            >
              <ScanLine size={19} color={colors.textPrimary} strokeWidth={2} />
            </View>
            <View style={styles.emptyTextWrap}>
              <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                No scans yet
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                Tap Scan to create a crisp digital copy
              </Text>
            </View>
            <Text style={[styles.emptyCtaText, { color: colors.success }]}>Start</Text>
          </Pressable>
        ) : (
          <View style={styles.recentStack}>
            {recentTickets.map((ticket) => (
              <TicketRow
                key={ticket.id}
                ticket={ticket}
                onPress={handleOpenTicket}
              />
            ))}
          </View>
        )}

        {/* Saved Tickets / Quick List Grouped Container */}
        <View style={[styles.sectionHeader, { marginTop: SPACING.lg + 4 }]}>
          <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
            {tickets.length > 0 ? 'Quick Access' : 'Tools'}
          </Text>
          <Pressable
            onPress={() => router.push('/(tabs)/tickets')}
            accessibilityRole="button"
            accessibilityLabel="Sort tickets"
            hitSlop={8}
            style={styles.sortBtn}
          >
            <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textSecondary }]}>
              {tickets.length > 0 ? 'Recent' : 'Offline'}
            </Text>
            <ArrowUpDown size={13} color={colors.textSecondary} strokeWidth={2} />
          </Pressable>
        </View>

        <AppCard padded={false} style={styles.groupCard}>
          {quickListTickets.length > 0 ? (
            quickListTickets.map((ticket, index) => (
              <TicketRow
                key={`q_${ticket.id}`}
                ticket={ticket}
                onPress={handleOpenTicket}
                grouped
                isLast={index === quickListTickets.length - 1}
              />
            ))
          ) : (
            <>
              <ToolGroupRow
                icon={<Columns2 size={19} color={colors.textPrimary} strokeWidth={2} />}
                iconBg={colors.surfaceElevated}
                title="QR Comparison Test"
                subtitle="Original Copy vs Regenerated QR"
                rightLabel="Open"
                rightColor={colors.primary}
                onPress={() => router.push('/compare')}
              />
              <ToolGroupRow
                icon={<ShieldCheck size={19} color={colors.success} strokeWidth={2} />}
                iconBg={colors.successSoft}
                title="Local-Only Privacy"
                subtitle="No cloud upload · Works offline"
                rightLabel="Verified"
                rightColor={colors.success}
                onPress={() => setInfoOpen(true)}
                isLast
              />
            </>
          )}
        </AppCard>

        <Pressable
          onPress={() => setInfoOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Read CMRL compatibility notice"
          style={styles.footerNotice}
        >
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, textAlign: 'center' }]}>
            {APP_INFO.tagline} · Gate compatibility requires CMRL validation.
          </Text>
        </Pressable>
      </ScrollView>

      <NotificationCenterModal
        visible={alertsOpen}
        onClose={() => setAlertsOpen(false)}
      />

      <InfoModal
        visible={infoOpen}
        title="About & Notice"
        subtitle={`${APP_INFO.name} v${APP_INFO.version}`}
        onClose={() => setInfoOpen(false)}
      >
        <View style={styles.infoList}>
          <View>
            <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
              Compatibility Notice
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, marginTop: 6 }]}>
              {NOTICES.operatorCompatibility}
            </Text>
          </View>
          <View>
            <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
              Keep Your Paper Ticket
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, marginTop: 6 }]}>
              {NOTICES.retainPhysicalTicket}
            </Text>
          </View>
          <View>
            <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
              Verification
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, marginTop: 6 }]}>
              {NOTICES.verificationDisclaimer}
            </Text>
          </View>
        </View>
      </InfoModal>
    </SafeAreaView>
  );
}

function QuickActionTile({
  label,
  icon,
  onPress,
  disabled = false,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
          opacity: disabled ? 0.6 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
      ]}
    >
      <View style={styles.tileIcon}>{icon}</View>
      <Text
        numberOfLines={1}
        style={[styles.tileLabel, { color: colors.textPrimary }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ToolGroupRow({
  icon,
  iconBg,
  title,
  subtitle,
  rightLabel,
  rightColor,
  onPress,
  isLast = false,
}: {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  subtitle: string;
  rightLabel: string;
  rightColor: string;
  onPress: () => void;
  isLast?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.toolRow,
        {
          backgroundColor: pressed ? colors.surfaceMuted : 'transparent',
          borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <View style={[styles.toolIconCircle, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.toolTextWrap}>
        <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
          {subtitle}
        </Text>
      </View>
      <Text style={[styles.toolRightLabel, { color: rightColor }]}>{rightLabel}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SPACING.md + 2,
    paddingTop: SPACING.sm,
    paddingBottom: FLOATING_TAB_CLEARANCE,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: TOUCH_TARGET.min,
    marginBottom: SPACING.lg - 4,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIconBtn: {
    width: TOUCH_TARGET.min,
    height: TOUCH_TARGET.min,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1.5,
  },
  heroBlock: {
    marginBottom: SPACING.md + 4,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
    alignSelf: 'flex-start',
  },
  statusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  statusCaption: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: SPACING.lg,
  },
  tile: {
    flex: 1,
    minHeight: 72,
    borderRadius: RADIUS.tile,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    paddingHorizontal: 4,
    gap: 6,
  },
  tileIcon: {
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tileLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    lineHeight: 15,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm + 2,
  },
  sectionLinkBtn: {
    minHeight: TOUCH_TARGET.min - 10,
    justifyContent: 'center',
    paddingLeft: 8,
  },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: TOUCH_TARGET.min - 10,
    paddingLeft: 8,
  },
  loadingWrap: {
    paddingVertical: SPACING.lg,
    alignItems: 'center',
  },
  emptyActivityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md - 2,
    borderRadius: RADIUS.card,
    minHeight: 68,
  },
  emptyIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm + 4,
  },
  emptyTextWrap: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  emptyCtaText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 14,
  },
  recentStack: {
    gap: 10,
  },
  groupCard: {
    borderRadius: RADIUS.group,
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 5,
    minHeight: 66,
  },
  toolIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm + 4,
  },
  toolTextWrap: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  toolRightLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 14,
  },
  footerNotice: {
    marginTop: SPACING.sm + 4,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
  },
  infoList: {
    gap: SPACING.lg,
  },
});
