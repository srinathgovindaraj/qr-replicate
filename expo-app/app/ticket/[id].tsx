import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  CircleCheck,
  Maximize2,
  Pencil,
  ShieldCheck,
  Trash,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { AppCard } from '@/components/AppCard';
import { NoticeBanner } from '@/components/NoticeBanner';
import { QRCodeDisplay } from '@/components/QRCodeDisplay';
import { RenameModal } from '@/components/RenameModal';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { NOTICES } from '@/constants/legal';
import {
  deleteTicket,
  findTicketById,
  renameTicket,
} from '@/database/ticketRepository';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { triggerSelectionHaptic } from '@/services/hapticsService';
import { detectPayloadFormat, getPayloadFormatLabel } from '@/services/qrService';
import { setFullscreenPayload } from '@/services/scanSession';
import { SPACING, TYPOGRAPHY } from '@/theme/tokens';
import type { Ticket } from '@/types/ticket';
import { formatScanDateTime } from '@/utils/dateFormat';

export default function TicketDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const ticketId = typeof params.id === 'string' ? params.id : '';
  const { colors } = useTheme();
  const { settings } = useSettings();
  const { width } = useWindowDimensions();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [renameOpen, setRenameOpen] = useState(false);

  const load = useCallback(async () => {
    if (!ticketId) {
      setLoading(false);
      return;
    }
    try {
      const found = await findTicketById(ticketId);
      setTicket(found);
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleFullscreen = () => {
    if (!ticket) return;
    setFullscreenPayload(ticket.payload, ticket.label);
    router.push('/fullscreen');
  };

  const handleRename = async (newName: string) => {
    if (!ticket) return;
    await renameTicket(ticket.id, newName);
    setTicket({ ...ticket, label: newName, updatedAt: Date.now() });
    setRenameOpen(false);
  };

  const handleDelete = () => {
    if (!ticket) return;
    Alert.alert(
      'Delete Ticket',
      `Remove "${ticket.label}" from this device? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              await triggerSelectionHaptic(settings.hapticsEnabled);
              await deleteTicket(ticket.id);
              router.back();
            })();
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Ticket" onBack={() => router.back()} />
        <View style={styles.center}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!ticket) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Ticket" onBack={() => router.back()} />
        <View style={styles.center}>
          <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
            Ticket not found
          </Text>
          <Text
            style={[
              TYPOGRAPHY.body,
              { color: colors.textSecondary, marginTop: SPACING.xs + 2 },
            ]}
          >
            It may have been deleted from this device.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const qrSize = Math.min(232, Math.max(188, width - 128));
  const formatLabel = getPayloadFormatLabel(detectPayloadFormat(ticket.payload));

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title={ticket.label}
        subtitle={`Saved ${formatScanDateTime(ticket.scannedAt)}`}
        onBack={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {ticket.verified ? (
          <View style={styles.badgeWrap}>
            <StatusBadge
              tone="success"
              label="Verified Exact Copy"
              icon={<CircleCheck size={14} color={colors.success} strokeWidth={2.4} />}
            />
          </View>
        ) : null}

        <AppCard style={styles.qrCard}>
          <QRCodeDisplay
            value={ticket.payload}
            size={qrSize}
            errorCorrectionLevel={ticket.errorCorrection}
            showFrame
          />
          <View style={styles.verifyRow}>
            <ShieldCheck size={16} color={colors.success} strokeWidth={2.2} />
            <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textPrimary }]}>
              Original payload preserved verbatim
            </Text>
          </View>
        </AppCard>

        <View style={styles.actions}>
          <AppButton
            label="Full-screen QR"
            onPress={handleFullscreen}
            icon={<Maximize2 size={18} color={colors.onPrimary} strokeWidth={2.2} />}
          />
          <View style={styles.secondaryRow}>
            <View style={styles.halfBtn}>
              <AppButton
                label="Rename"
                variant="outline"
                compact
                onPress={() => setRenameOpen(true)}
                icon={<Pencil size={16} color={colors.textPrimary} strokeWidth={2} />}
              />
            </View>
            <View style={styles.halfBtn}>
              <AppButton
                label="Delete"
                variant="outline"
                compact
                onPress={handleDelete}
                icon={<Trash size={16} color={colors.error} strokeWidth={2} />}
              />
            </View>
          </View>
        </View>

        <AppCard style={styles.metaCard}>
          <MetaRow label="Scanned" value={formatScanDateTime(ticket.scannedAt)} />
          <MetaRow
            label="Source"
            value={ticket.source === 'gallery' ? 'Gallery Import' : 'Camera Scan'}
          />
          <MetaRow label="Format" value={formatLabel} />
          <MetaRow
            label="Payload Size"
            value={`${ticket.byteLength} bytes (${ticket.payloadLength} chars)`}
          />
          {ticket.qrVersion ? (
            <MetaRow
              label="QR Spec"
              value={`Version ${ticket.qrVersion} · ECC ${ticket.errorCorrection}`}
              isLast
            />
          ) : (
            <MetaRow
              label="Error Correction"
              value={`Level ${ticket.errorCorrection}`}
              isLast
            />
          )}
        </AppCard>

        <View style={styles.noticeWrap}>
          <NoticeBanner
            message={NOTICES.operatorCompatibility}
            secondary={NOTICES.retainPhysicalTicket}
          />
        </View>
      </ScrollView>

      <RenameModal
        visible={renameOpen}
        initialName={ticket.label}
        onCancel={() => setRenameOpen(false)}
        onSave={handleRename}
      />
    </SafeAreaView>
  );
}

function MetaRow({
  label,
  value,
  isLast = false,
}: {
  label: string;
  value: string;
  isLast?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.metaRow,
        {
          borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>{label}</Text>
      <Text
        style={[TYPOGRAPHY.captionMedium, { color: colors.textPrimary, flexShrink: 1, textAlign: 'right' }]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  content: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.xl,
  },
  badgeWrap: {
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
  },
  actions: {
    marginTop: SPACING.lg - 4,
    gap: SPACING.sm + 4,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: SPACING.sm + 4,
  },
  halfBtn: {
    flex: 1,
  },
  metaCard: {
    marginTop: SPACING.lg,
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.md,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm + 4,
    gap: SPACING.md,
  },
  noticeWrap: {
    marginTop: SPACING.lg,
  },
});
