import {
  Bell,
  BellOff,
  BellRing,
  FileText,
  Info,
  Moon,
  Send,
  Shield,
  Smartphone,
  Sun,
  Trash,
  Vibrate,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppCard } from '@/components/AppCard';
import { BrandLogo } from '@/components/BrandLogo';
import { InfoModal } from '@/components/InfoModal';
import { NotificationCenterModal } from '@/components/NotificationCenterModal';
import { APP_INFO } from '@/constants/app';
import { ABOUT_INFO, NOTICES, PRIVACY_POLICY } from '@/constants/legal';
import { useNotifications } from '@/contexts/NotificationContext';
import { SettingRow } from '@/features/settings/SettingRow';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useTickets } from '@/hooks/useTickets';
import { triggerSelectionHaptic } from '@/services/hapticsService';
import {
  FLOATING_TAB_CLEARANCE,
  FONT_FAMILY,
  RADIUS,
  SPACING,
  TOUCH_TARGET,
  TYPOGRAPHY,
} from '@/theme/tokens';
import type { ThemePreference } from '@/types/settings';

const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  Icon: typeof Sun;
}[] = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Smartphone },
];

export default function SettingsScreen() {
  const { colors, themePreference, setTheme } = useTheme();
  const {
    settings,
    setHapticsEnabled,
    setAutoBrightness,
    setNotificationsEnabled,
    setScanAlertsEnabled,
  } = useSettings();
  const { tickets, clearAll } = useTickets();
  const { history, unreadCount, notify, markAllRead } = useNotifications();

  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const handleOpenAlerts = () => {
    markAllRead();
    setAlertsOpen(true);
  };

  const handleSelectTheme = (next: ThemePreference) => {
    void triggerSelectionHaptic(settings.hapticsEnabled);
    void setTheme(next);
    notify({
      title: `Theme set to ${next.charAt(0).toUpperCase() + next.slice(1)}`,
      message: 'Full-screen QR stays pure white for gate scanning.',
      tone: 'info',
      category: 'system',
    });
  };

  const handleToggleNotifications = (next: boolean) => {
    void triggerSelectionHaptic(settings.hapticsEnabled);
    void setNotificationsEnabled(next);
    if (next) {
      // Directly toast on enable (state update flushes next tick, so keep message clear)
      setTimeout(() => {
        notify({
          title: 'Notifications enabled',
          message: 'Local scan & ticket alerts are active.',
          tone: 'success',
          category: 'system',
        });
      }, 60);
    }
  };

  const handleTestNotification = () => {
    if (!settings.notificationsEnabled) {
      Alert.alert(
        'Notifications Paused',
        'Enable App Notifications above to preview local alerts.'
      );
      return;
    }
    void triggerSelectionHaptic(settings.hapticsEnabled);
    notify({
      title: 'ReQR Alert Preview',
      message: 'Local notifications are working · 100% offline.',
      tone: 'success',
      category: 'system',
    });
  };

  const handleClearAll = () => {
    if (tickets.length === 0) {
      notify({
        title: 'No saved tickets',
        message: 'Your local library is already empty.',
        tone: 'info',
        category: 'ticket',
      });
      return;
    }

    Alert.alert(
      'Clear All Tickets',
      `Permanently delete all ${tickets.length} saved ticket${tickets.length === 1 ? '' : 's'} from this device?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            void triggerSelectionHaptic(settings.hapticsEnabled);
            void clearAll();
            notify({
              title: 'All tickets cleared',
              message: 'Local ticket storage has been emptied.',
              tone: 'info',
              category: 'ticket',
            });
          },
        },
      ]
    );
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
        {/* Top Header */}
        <View style={styles.topBar}>
          <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary, fontSize: 28 }]}>
            Settings
          </Text>
          <Pressable
            onPress={handleOpenAlerts}
            accessibilityRole="button"
            accessibilityLabel="Open notifications"
            hitSlop={6}
            style={({ pressed }) => [
              styles.bellBtn,
              { backgroundColor: pressed ? colors.surfaceMuted : colors.surface },
            ]}
          >
            <Bell size={20} color={colors.textPrimary} strokeWidth={2} />
            {unreadCount > 0 ? (
              <View
                style={[
                  styles.unreadDot,
                  { backgroundColor: colors.success, borderColor: colors.surface },
                ]}
              />
            ) : null}
          </Pressable>
        </View>

        {/* Minimal App Identity Card */}
        <AppCard style={styles.identityCard}>
          <BrandLogo size={50} />
          <View style={styles.identityText}>
            <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
              {APP_INFO.name}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
              {APP_INFO.tagline} · {tickets.length} saved
            </Text>
          </View>
          <View style={[styles.statusPill, { backgroundColor: colors.successSoft }]}>
            <Text style={[styles.statusPillText, { color: colors.success }]}>
              Offline
            </Text>
          </View>
        </AppCard>

        {/* Appearance */}
        <Text style={[TYPOGRAPHY.label, styles.sectionLabel, { color: colors.textSecondary }]}>
          APPEARANCE
        </Text>
        <AppCard style={styles.themeCard}>
          <View style={[styles.segmentTrack, { backgroundColor: colors.surfaceElevated }]}>
            {THEME_OPTIONS.map(({ value, label, Icon }) => {
              const selected = themePreference === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => handleSelectTheme(value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${label} theme`}
                  style={[
                    styles.segmentBtn,
                    selected ? { backgroundColor: colors.surface } : null,
                  ]}
                >
                  <Icon
                    size={16}
                    color={selected ? colors.textPrimary : colors.textSecondary}
                    strokeWidth={selected ? 2.2 : 1.9}
                  />
                  <Text
                    style={[
                      TYPOGRAPHY.captionMedium,
                      {
                        color: selected ? colors.textPrimary : colors.textSecondary,
                        fontFamily: selected ? FONT_FAMILY.semiBold : FONT_FAMILY.medium,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text
            style={[
              TYPOGRAPHY.caption,
              { color: colors.textSecondary, marginTop: 10, paddingHorizontal: 4 },
            ]}
          >
            Full-screen QR codes always display pure black on white for optical scanning.
          </Text>
        </AppCard>

        {/* Notifications */}
        <Text style={[TYPOGRAPHY.label, styles.sectionLabel, { color: colors.textSecondary }]}>
          NOTIFICATIONS
        </Text>
        <AppCard padded={false} style={styles.groupCard}>
          <SettingRow
            icon={
              settings.notificationsEnabled ? (
                <Bell size={18} color={colors.success} strokeWidth={2} />
              ) : (
                <BellOff size={18} color={colors.textSecondary} strokeWidth={2} />
              )
            }
            title="App Notifications"
            description="Local frosted toast alerts inside ReQR"
            toggleValue={settings.notificationsEnabled}
            onToggle={handleToggleNotifications}
          />
          <SettingRow
            icon={<BellRing size={18} color={colors.textPrimary} strokeWidth={2} />}
            title="Scan & Save Alerts"
            description="Notify on verification, save, and duplicates"
            toggleValue={settings.scanAlertsEnabled}
            onToggle={(next) => void setScanAlertsEnabled(next)}
            disabled={!settings.notificationsEnabled}
          />
          <SettingRow
            icon={<Send size={17} color={colors.textPrimary} strokeWidth={2} />}
            title="Preview Notification"
            description="Show a sample local alert banner"
            onPress={handleTestNotification}
          />
          <SettingRow
            icon={<Info size={18} color={colors.textPrimary} strokeWidth={2} />}
            title="Recent Alerts"
            description="Stored locally for this session only"
            trailingBadge={
              unreadCount > 0
                ? `${unreadCount} new`
                : history.length > 0
                  ? `${history.length}`
                  : undefined
            }
            onPress={handleOpenAlerts}
            isLast
          />
        </AppCard>

        {/* Scanning & Display */}
        <Text style={[TYPOGRAPHY.label, styles.sectionLabel, { color: colors.textSecondary }]}>
          SCANNING & DISPLAY
        </Text>
        <AppCard padded={false} style={styles.groupCard}>
          <SettingRow
            icon={<Vibrate size={18} color={colors.textPrimary} strokeWidth={2} />}
            title="Haptic Feedback"
            description="Subtle vibration on scan and key actions"
            toggleValue={settings.hapticsEnabled}
            onToggle={(next) => void setHapticsEnabled(next)}
          />
          <SettingRow
            icon={<Sun size={18} color={colors.textPrimary} strokeWidth={2} />}
            title="Automatic Brightness"
            description="Boost in full-screen QR and restore on exit"
            toggleValue={settings.autoBrightness}
            onToggle={(next) => void setAutoBrightness(next)}
            isLast
          />
        </AppCard>

        {/* Data & About */}
        <Text style={[TYPOGRAPHY.label, styles.sectionLabel, { color: colors.textSecondary }]}>
          DATA & ABOUT
        </Text>
        <AppCard padded={false} style={styles.groupCard}>
          <SettingRow
            icon={<Trash size={18} color={colors.error} strokeWidth={2} />}
            title="Clear All Saved Tickets"
            description={
              tickets.length === 0
                ? 'No tickets stored on this device'
                : `${tickets.length} ticket${tickets.length === 1 ? '' : 's'} stored locally`
            }
            onPress={handleClearAll}
            destructive
          />
          <SettingRow
            icon={<Shield size={18} color={colors.textPrimary} strokeWidth={2} />}
            title="Privacy Policy"
            description="100% offline · zero tracking"
            onPress={() => setPrivacyOpen(true)}
          />
          <SettingRow
            icon={<Info size={18} color={colors.textPrimary} strokeWidth={2} />}
            title={`About ${APP_INFO.name}`}
            onPress={() => setAboutOpen(true)}
          />
          <SettingRow
            icon={<FileText size={18} color={colors.textPrimary} strokeWidth={2} />}
            title="App Version"
            trailingText={`v${APP_INFO.version}`}
            isLast
          />
        </AppCard>
      </ScrollView>

      {/* Recent Alerts Modal */}
      <NotificationCenterModal
        visible={alertsOpen}
        onClose={() => setAlertsOpen(false)}
      />

      {/* Privacy Policy Modal */}
      <InfoModal
        visible={privacyOpen}
        title={PRIVACY_POLICY.title}
        subtitle={PRIVACY_POLICY.updated}
        onClose={() => setPrivacyOpen(false)}
      >
        <View style={styles.modalList}>
          {PRIVACY_POLICY.sections.map((section) => (
            <View key={section.heading}>
              <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
                {section.heading}
              </Text>
              <Text
                style={[
                  TYPOGRAPHY.body,
                  { color: colors.textSecondary, marginTop: SPACING.xs + 2 },
                ]}
              >
                {section.body}
              </Text>
            </View>
          ))}
        </View>
      </InfoModal>

      {/* About Modal */}
      <InfoModal
        visible={aboutOpen}
        title={ABOUT_INFO.title}
        subtitle={`Version ${APP_INFO.version}`}
        onClose={() => setAboutOpen(false)}
      >
        <View style={styles.aboutHeader}>
          <BrandLogo size={54} />
          <View style={styles.aboutBrand}>
            <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary }]}>
              {APP_INFO.name}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              {APP_INFO.tagline}
            </Text>
          </View>
        </View>

        <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary, marginTop: SPACING.md }]}>
          {ABOUT_INFO.summary}
        </Text>

        <View style={styles.highlightList}>
          {ABOUT_INFO.highlights.map((item) => (
            <View key={item} style={styles.highlightRow}>
              <View style={[styles.bullet, { backgroundColor: colors.success }]} />
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, flex: 1 }]}>
                {item}
              </Text>
            </View>
          ))}
        </View>

        <View style={[styles.disclaimerBox, { backgroundColor: colors.surface }]}>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
            {NOTICES.operatorCompatibility}
          </Text>
        </View>
      </InfoModal>
    </SafeAreaView>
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
    marginBottom: SPACING.md + 2,
    minHeight: TOUCH_TARGET.min,
  },
  bellBtn: {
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
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.group,
    gap: 14,
  },
  identityText: {
    flex: 1,
  },
  statusPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  statusPillText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12,
    lineHeight: 15,
  },
  sectionLabel: {
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
    marginLeft: 6,
  },
  themeCard: {
    padding: SPACING.sm + 4,
    borderRadius: RADIUS.group,
  },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: RADIUS.pill,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: TOUCH_TARGET.min - 4,
    borderRadius: RADIUS.pill,
  },
  groupCard: {
    borderRadius: RADIUS.group,
  },
  modalList: {
    gap: SPACING.lg,
  },
  aboutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  aboutBrand: {
    marginLeft: SPACING.md - 2,
  },
  highlightList: {
    marginTop: SPACING.lg,
    gap: SPACING.sm + 2,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm + 4,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 8,
  },
  disclaimerBox: {
    marginTop: SPACING.lg,
    padding: SPACING.md,
    borderRadius: RADIUS.card,
  },
});
