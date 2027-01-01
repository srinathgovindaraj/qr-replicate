import { useRouter } from 'expo-router';
import {
  Check,
  CircleCheck,
  CircleExclamationPoint,
  Clock,
  Columns2,
  Maximize2,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { AppCard } from '@/components/AppCard';
import { NoticeBanner } from '@/components/NoticeBanner';
import { QRCodeDisplay } from '@/components/QRCodeDisplay';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { NOTICES } from '@/constants/legal';
import { useNotifications } from '@/contexts/NotificationContext';
import { findTicketByPayloadHash, saveTicket } from '@/database/ticketRepository';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { triggerErrorHaptic, triggerScanSuccessHaptic } from '@/services/hapticsService';
import { getPayloadFormatLabel, replicateAndVerifyPayload } from '@/services/qrService';
import { getActiveScanSession, setFullscreenPayload } from '@/services/scanSession';
import { SPACING, TYPOGRAPHY } from '@/theme/tokens';
import type { Ticket } from '@/types/ticket';
import { buildDefaultTicketLabel, formatScanDateTime } from '@/utils/dateFormat';

export default function PreviewScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const { notify } = useNotifications();
  const { width } = useWindowDimensions();

  const session = getActiveScanSession();
  const [saving, setSaving] = useState(false);
  const [savedTicket, setSavedTicket] = useState<Ticket | null>(null);
  const [isDuplicate, setIsDuplicate] = useState(false);

  const outcome = useMemo(() => {
    if (!session) return null;
    return replicateAndVerifyPayload(session.payload);
  }, [session]);

  useEffect(() => {
    if (!outcome || !outcome.ok) {
      if (session) {
        void triggerErrorHaptic(settings.hapticsEnabled);
      }
      return;
    }
    let active = true;
    findTicketByPayloadHash(outcome.payloadHash)
      .then((existing) => {
        if (active && existing) {
          setSavedTicket(existing);
          setIsDuplicate(true);
        }
      })
      .catch(() => {
        // Ignore lookup error; save will re-check safely
      });
    return () => {
      active = false;
    };
  }, [outcome, session, settings.hapticsEnabled]);

  const handleScanAgain = () => {
    router.replace('/scanner');
  };

  const handleOpenCompare = () => {
    router.push('/compare');
  };

  const handleOpenFullscreen = () => {
    if (!outcome || !outcome.ok) return;
    setFullscreenPayload(outcome.payload, savedTicket?.label);
    router.push('/fullscreen');
  };

  const handleSaveTicket = async () => {
    if (!outcome || !outcome.ok || !session) return;

    if (savedTicket) {
      router.push({ pathname: '/ticket/[id]', params: { id: savedTicket.id } });
      return;
    }

    setSaving(true);
    try {
      const result = await saveTicket({
        label: buildDefaultTicketLabel(session.scannedAt),
        payload: outcome.payload,
        payloadHash: outcome.payloadHash,
        payloadLength: outcome.payloadLength,
        byteLength: outcome.byteLength,
        qrVersion: outcome.qrVersion,
        errorCorrection: outcome.errorCorrection,
        verified: outcome.verified,
        source: session.source,
        scannedAt: session.scannedAt,
      });

      setSavedTicket(result.ticket);
      if (result.status === 'duplicate') {
        setIsDuplicate(true);
        notify({
          title: 'Duplicate ticket skipped',
          message: `Already saved as "${result.ticket.label}".`,
          tone: 'warning',
          category: 'scan',
        });
      } else {
        setIsDuplicate(false);
        void triggerScanSuccessHaptic(settings.hapticsEnabled);
        notify({
          title: 'Ticket saved offline',
          message: `${result.ticket.label} · Exact byte match verified.`,
          tone: 'success',
          category: 'scan',
        });
      }
    } catch {
      void triggerErrorHaptic(settings.hapticsEnabled);
      Alert.alert(
        'Save Failed',
        'Could not save this ticket to local storage. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!session || !outcome) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Digital QR" onBack={() => router.back()} />
        <View style={styles.emptyWrap}>
          <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
            No scanned QR code
          </Text>
          <Text
            style={[
              TYPOGRAPHY.body,
              {
                color: colors.textSecondary,
                textAlign: 'center',
                marginTop: SPACING.sm,
              },
            ]}
          >
            Scan a physical metro ticket QR code or import an image to preview and compare both versions here.
          </Text>
          <View style={styles.emptyBtn}>
            <AppButton label="Scan QR" onPress={handleScanAgain} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (!outcome.ok) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Cannot Replicate" onBack={() => router.replace('/(tabs)')} />
        <View style={styles.errorWrap}>
          <View style={[styles.errorIconBox, { backgroundColor: colors.errorSoft }]}>
            <CircleExclamationPoint size={30} color={colors.error} strokeWidth={2} />
          </View>
          <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary, textAlign: 'center' }]}>
            {outcome.error.title}
          </Text>
          <Text
            style={[
              TYPOGRAPHY.body,
              {
                color: colors.textSecondary,
                textAlign: 'center',
                marginTop: SPACING.sm,
              },
            ]}
          >
            {outcome.error.message}
          </Text>
          <View style={styles.errorActions}>
            {session.originalImage?.uri ? (
              <AppButton
                label="Compare Original Image"
                onPress={handleOpenCompare}
                icon={<Columns2 size={18} color={colors.onPrimary} strokeWidth={2.2} />}
              />
            ) : null}
            <AppButton
              label="Scan Again"
              variant={session.originalImage?.uri ? 'outline' : 'primary'}
              onPress={handleScanAgain}
              icon={
                <RotateCcw
                  size={18}
                  color={session.originalImage?.uri ? colors.textPrimary : colors.onPrimary}
                  strokeWidth={2.2}
                />
              }
            />
            <AppButton
              label="Back to Home"
              variant="ghost"
              onPress={() => router.replace('/(tabs)')}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const qrSize = Math.min(220, Math.max(180, width - 136));

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title="Digital QR Preview"
        onBack={() => router.replace('/(tabs)')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.badgeRow}>
          <StatusBadge
            tone="success"
            label="Byte Match Verified"
            icon={<CircleCheck size={14} color={colors.success} strokeWidth={2.4} />}
          />
          {isDuplicate ? (
            <StatusBadge
              tone="info"
              label="Already in My Tickets"
              icon={<Check size={14} color={colors.primary} strokeWidth={2.4} />}
            />
          ) : null}
        </View>

        <AppCard style={styles.qrCard}>
          <QRCodeDisplay
            value={outcome.payload}
            size={qrSize}
            errorCorrectionLevel={outcome.errorCorrection}
            showFrame
          />
          <View style={styles.verifyRow}>
            <ShieldCheck size={16} color={colors.success} strokeWidth={2.2} />
            <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textPrimary }]}>
              Exact byte-for-byte payload match ({outcome.scanTimeMs} ms)
            </Text>
          </View>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, textAlign: 'center' }]}>
            {outcome.byteLength} bytes · Version {outcome.qrVersion} ·{' '}
            {getPayloadFormatLabel(outcome.payloadFormat)} · Clarity {outcome.clarity.score}/100 ({outcome.clarity.rating})
          </Text>
        </AppCard>

        <AppCard style={styles.metaCard}>
          <View style={styles.metaRow}>
            <Clock size={16} color={colors.textSecondary} strokeWidth={2} />
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              Scanned {formatScanDateTime(session.scannedAt)} ·{' '}
              {session.source === 'gallery' ? 'Gallery' : 'Camera'}
            </Text>
          </View>
        </AppCard>

        {/* Two clear options after scan: Compare Both (Original vs Regenerated) + Regenerated Full-screen */}
        <View style={styles.actions}>
          <AppButton
            label="Compare Original vs Regenerated"
            onPress={handleOpenCompare}
            icon={<Columns2 size={18} color={colors.onPrimary} strokeWidth={2.2} />}
          />
          <AppButton
            label="Full-screen Regenerated QR"
            variant="outline"
            onPress={handleOpenFullscreen}
            icon={<Maximize2 size={18} color={colors.textPrimary} strokeWidth={2} />}
          />
          <AppButton
            label={
              savedTicket
                ? isDuplicate
                  ? 'View Saved Ticket'
                  : 'Saved · View Ticket'
                : 'Save Ticket'
            }
            variant={savedTicket ? 'secondary' : 'outline'}
            loading={saving}
            onPress={() => void handleSaveTicket()}
            icon={
              savedTicket ? (
                <Check size={18} color={colors.success} strokeWidth={2.4} />
              ) : (
                <Save size={18} color={colors.textPrimary} strokeWidth={2} />
              )
            }
          />
          <AppButton
            label="Scan Again"
            variant="ghost"
            compact
            onPress={handleScanAgain}
            icon={<RotateCcw size={16} color={colors.primary} strokeWidth={2.2} />}
          />
        </View>

        <View style={styles.noticeWrap}>
          <NoticeBanner
            message={NOTICES.verificationDisclaimer}
            secondary={`${NOTICES.operatorCompatibility} ${NOTICES.retainPhysicalTicket}`}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.xl,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.md - 2,
  },
  qrCard: {
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.md,
  },
  verifyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.md,
    marginBottom: 4,
  },
  metaCard: {
    marginTop: SPACING.sm + 4,
    paddingVertical: SPACING.sm + 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actions: {
    marginTop: SPACING.lg - 4,
    gap: SPACING.sm + 4,
  },
  noticeWrap: {
    marginTop: SPACING.lg,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  emptyBtn: {
    width: '100%',
    marginTop: SPACING.lg,
  },
  errorWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  errorIconBox: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md + 4,
  },
  errorActions: {
    width: '100%',
    marginTop: SPACING.lg + 4,
    gap: SPACING.sm + 4,
  },
});
