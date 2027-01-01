import { useRouter } from 'expo-router';
import {
  CircleCheck,
  CircleExclamationPoint,
  Image as ImageIcon,
  Maximize2,
  RotateCcw,
  RotateCw,
  ScanLine,
  SlidersHorizontal,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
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
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { NOTICES } from '@/constants/legal';
import { useTheme } from '@/hooks/useTheme';
import { runSampleComparisonBenchmark } from '@/services/comparisonBenchmark';
import { prepareOriginalImageCopy } from '@/services/originalImageService';
import { replicateAndVerifyPayload } from '@/services/qrService';
import {
  getActiveScanSession,
  setFullscreenOriginalImage,
  setFullscreenPayload,
} from '@/services/scanSession';
import { PALETTE, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import type {
  BenchmarkSampleResult,
  ImageClarityMetrics,
  OriginalImageCopyResult,
} from '@/types/comparison';

export default function CompareScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();

  const session = getActiveScanSession();
  const [extraRotation, setExtraRotation] = useState(0);
  const [autoStraighten, setAutoStraighten] = useState(true);
  const [originalLoading, setOriginalLoading] = useState(false);
  const [originalResult, setOriginalResult] = useState<OriginalImageCopyResult | null>(null);

  const [benchmarkRunning, setBenchmarkRunning] = useState(false);
  const [benchmarkResults, setBenchmarkResults] = useState<BenchmarkSampleResult[] | null>(null);

  // Scenario 2: Regenerated QR with strict byte-for-byte jsQR verification
  const regenOutcome = useMemo(() => {
    if (!session) return null;
    return replicateAndVerifyPayload(session.payload);
  }, [session]);

  // Scenario 1: Original Image Copy (crop + straighten + lossless PNG + clarity + jsQR check)
  const processOriginal = useCallback(async () => {
    if (!session?.originalImage?.uri) {
      setOriginalResult({
        status: 'unavailable',
        rotationDeg: 0,
        autoRotationDeg: 0,
        cropped: false,
        straightened: false,
        scanSuccess: false,
        scanTimeMs: 0,
        payloadMatch: false,
        byteMatch: false,
        error: 'No original image was captured for this scan.',
      });
      return;
    }

    setOriginalLoading(true);
    try {
      const processed = await prepareOriginalImageCopy({
        meta: session.originalImage,
        expectedPayload: session.payload,
        extraRotationDeg: extraRotation,
        disableAutoStraighten: !autoStraighten,
      });
      setOriginalResult(processed);
    } finally {
      setOriginalLoading(false);
    }
  }, [session, extraRotation, autoStraighten]);

  useEffect(() => {
    void processOriginal();
  }, [processOriginal]);

  const handleOpenOriginalFullscreen = () => {
    if (!originalResult?.imageUri) return;
    setFullscreenOriginalImage(
      originalResult.imageUri,
      'Original Image Copy',
      originalResult.rotationDeg
    );
    router.push('/fullscreen');
  };

  const handleOpenRegenFullscreen = () => {
    if (!regenOutcome || !regenOutcome.ok) return;
    setFullscreenPayload(regenOutcome.payload, 'Regenerated QR');
    router.push('/fullscreen');
  };

  const handleRunBenchmark = () => {
    setBenchmarkRunning(true);
    // Defer to next frame so spinner paints smoothly before local CPU work
    setTimeout(() => {
      try {
        const results = runSampleComparisonBenchmark(session?.payload);
        setBenchmarkResults(results);
      } finally {
        setBenchmarkRunning(false);
      }
    }, 30);
  };

  if (!session || !regenOutcome) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <ScreenHeader title="QR Comparison Test" onBack={() => router.back()} />
        <View style={styles.emptyWrap}>
          <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
            No scan to compare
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
            Scan a QR code or import an image to compare Original Image Copy vs Regenerated QR side by side.
          </Text>
          <View style={styles.emptyBtn}>
            <AppButton
              label="Scan QR"
              onPress={() => router.replace('/scanner')}
              icon={<ScanLine size={18} color={colors.onPrimary} strokeWidth={2.2} />}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // Fit both cards comfortably side-by-side even on compact mobile widths
  const sideGap = SPACING.sm + 2;
  const cardInnerWidth = Math.max(118, Math.floor((width - SPACING.md * 2 - sideGap) / 2) - 24);
  const qrPreviewSize = Math.min(132, Math.max(94, cardInnerWidth - 20));

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title="QR Comparison Test"
        subtitle="Local only · Not uploaded or shared"
        onBack={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Side-by-side Comparison */}
        <View style={[styles.sideBySide, { gap: sideGap }]}>
          {/* Scenario 1: Original Image Copy */}
          <AppCard style={styles.colCard} padded={false}>
            <View style={styles.colHeader}>
              <Text style={[TYPOGRAPHY.captionMedium, { color: colors.primary }]}>
                Scenario 1
              </Text>
              <Text
                style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                Original Copy
              </Text>
            </View>

            <Pressable
              onPress={handleOpenOriginalFullscreen}
              disabled={!originalResult?.imageUri}
              accessibilityRole="button"
              accessibilityLabel="View original image copy full-screen"
              style={styles.previewBox}
            >
              {originalLoading ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : originalResult?.imageUri ? (
                <Image
                  source={{ uri: originalResult.imageUri }}
                  style={{ width: qrPreviewSize + 16, height: qrPreviewSize + 16 }}
                  resizeMode="contain"
                />
              ) : (
                <View style={styles.unavailableBox}>
                  <ImageIcon size={24} color={colors.textSecondary} strokeWidth={1.8} />
                  <Text
                    style={[
                      TYPOGRAPHY.caption,
                      { color: colors.textSecondary, textAlign: 'center', marginTop: 6 },
                    ]}
                  >
                    No image captured
                  </Text>
                </View>
              )}
            </Pressable>

            <View style={styles.metricsBlock}>
              <MetricLine
                label="Scan"
                value={
                  originalLoading
                    ? '…'
                    : originalResult?.scanSuccess
                      ? `Pass · ${originalResult.scanTimeMs} ms`
                      : originalResult?.status === 'unavailable'
                        ? 'N/A'
                        : `Fail · ${originalResult?.scanTimeMs ?? 0} ms`
                }
                tone={
                  originalResult?.scanSuccess
                    ? 'success'
                    : originalResult?.status === 'unavailable'
                      ? 'neutral'
                      : 'error'
                }
              />
              <MetricLine
                label="Payload"
                value={
                  originalLoading
                    ? '…'
                    : originalResult?.payloadMatch && originalResult?.byteMatch
                      ? 'Exact match'
                      : originalResult?.status === 'unavailable'
                        ? 'N/A'
                        : 'Not matched'
                }
                tone={
                  originalResult?.payloadMatch && originalResult?.byteMatch
                    ? 'success'
                    : originalResult?.status === 'unavailable'
                      ? 'neutral'
                      : 'warning'
                }
              />
              <MetricLine
                label="Clarity"
                value={
                  originalResult?.clarity
                    ? `${originalResult.clarity.score}/100 · ${originalResult.clarity.rating}`
                    : '—'
                }
                tone={clarityTone(originalResult?.clarity)}
              />
              {originalResult?.clarity?.isLowLight ? (
                <Text style={[styles.microTag, { color: colors.warning }]}>
                  Low light ({originalResult.clarity.brightness}/255)
                </Text>
              ) : null}
              {originalResult?.imageUri ? (
                <Text style={[styles.microTag, { color: colors.textSecondary }]}>
                  {originalResult.cropped ? 'Cropped' : 'Full frame'} ·{' '}
                  {originalResult.rotationDeg !== 0
                    ? `${originalResult.rotationDeg}°`
                    : '0°'}
                </Text>
              ) : null}
            </View>

            <View style={styles.colFooter}>
              <AppButton
                label="Full-screen"
                variant="outline"
                compact
                disabled={!originalResult?.imageUri}
                onPress={handleOpenOriginalFullscreen}
                icon={<Maximize2 size={14} color={colors.textPrimary} strokeWidth={2} />}
              />
            </View>
          </AppCard>

          {/* Scenario 2: Regenerated QR */}
          <AppCard style={styles.colCard} padded={false}>
            <View style={styles.colHeader}>
              <Text style={[TYPOGRAPHY.captionMedium, { color: colors.primary }]}>
                Scenario 2
              </Text>
              <Text
                style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                Regenerated QR
              </Text>
            </View>

            <Pressable
              onPress={handleOpenRegenFullscreen}
              disabled={!regenOutcome.ok}
              accessibilityRole="button"
              accessibilityLabel="View regenerated QR full-screen"
              style={styles.previewBox}
            >
              {regenOutcome.ok ? (
                <QRCodeDisplay
                  value={regenOutcome.payload}
                  size={qrPreviewSize}
                  errorCorrectionLevel={regenOutcome.errorCorrection}
                  quietZoneModules={3}
                />
              ) : (
                <View style={styles.unavailableBox}>
                  <CircleExclamationPoint size={24} color={colors.error} strokeWidth={2} />
                  <Text
                    style={[
                      TYPOGRAPHY.caption,
                      { color: colors.error, textAlign: 'center', marginTop: 6 },
                    ]}
                  >
                    {regenOutcome.error.title}
                  </Text>
                </View>
              )}
            </Pressable>

            <View style={styles.metricsBlock}>
              <MetricLine
                label="Scan"
                value={regenOutcome.ok ? `Pass · ${regenOutcome.scanTimeMs} ms` : 'Failed'}
                tone={regenOutcome.ok ? 'success' : 'error'}
              />
              <MetricLine
                label="Payload"
                value={regenOutcome.ok ? 'Exact bytes' : 'Rejected'}
                tone={regenOutcome.ok ? 'success' : 'error'}
              />
              <MetricLine
                label="Clarity"
                value={
                  regenOutcome.ok
                    ? `${regenOutcome.clarity.score}/100 · ${regenOutcome.clarity.rating}`
                    : '—'
                }
                tone={regenOutcome.ok ? clarityTone(regenOutcome.clarity) : 'error'}
              />
              {regenOutcome.ok ? (
                <Text style={[styles.microTag, { color: colors.textSecondary }]}>
                  v{regenOutcome.qrVersion} · {regenOutcome.byteLength}B · ECC {regenOutcome.errorCorrection}
                </Text>
              ) : null}
            </View>

            <View style={styles.colFooter}>
              <AppButton
                label="Full-screen"
                variant="primary"
                compact
                disabled={!regenOutcome.ok}
                onPress={handleOpenRegenFullscreen}
                icon={<Maximize2 size={14} color={colors.onPrimary} strokeWidth={2} />}
              />
            </View>
          </AppCard>
        </View>

        {/* Scenario 2 verification error details */}
        {!regenOutcome.ok ? (
          <AppCard style={{ ...styles.alertCard, borderColor: colors.error }}>
            <Text style={[TYPOGRAPHY.captionMedium, { color: colors.error }]}>
              {regenOutcome.error.title}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 4 }]}>
              {regenOutcome.error.message}
            </Text>
          </AppCard>
        ) : null}

        {/* Straighten & Rotate controls for Scenario 1 (Original Image Copy) */}
        {session.originalImage?.uri ? (
          <AppCard style={styles.controlsCard}>
            <View style={styles.controlsHeader}>
              <SlidersHorizontal size={16} color={colors.textSecondary} strokeWidth={2} />
              <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textPrimary }]}>
                Original Image Copy Controls (Lossless PNG)
              </Text>
            </View>
            <View style={styles.controlsRow}>
              <ControlChip
                label="-90°"
                icon={<RotateCcw size={14} color={colors.textPrimary} strokeWidth={2} />}
                onPress={() => setExtraRotation((r) => ((r - 90) % 360))}
              />
              <ControlChip
                label={autoStraighten ? 'Auto: On' : 'Auto: Off'}
                active={autoStraighten}
                onPress={() => setAutoStraighten((prev) => !prev)}
              />
              <ControlChip
                label="+90°"
                icon={<RotateCw size={14} color={colors.textPrimary} strokeWidth={2} />}
                onPress={() => setExtraRotation((r) => ((r + 90) % 360))}
              />
            </View>
            {originalResult?.error ? (
              <Text style={[TYPOGRAPHY.caption, { color: colors.warning, marginTop: 8 }]}>
                {originalResult.error}
              </Text>
            ) : null}
          </AppCard>
        ) : null}

        {/* Clarity Breakdown */}
        {originalResult?.clarity && regenOutcome.ok ? (
          <AppCard style={styles.detailCard}>
            <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary, marginBottom: SPACING.sm }]}>
              Clarity Breakdown
            </Text>
            <ComparisonDetailRow
              label="Sharpness (Laplacian)"
              original={`${originalResult.clarity.sharpness}`}
              regen={`${regenOutcome.clarity.sharpness}`}
            />
            <ComparisonDetailRow
              label="Contrast (0–100)"
              original={`${originalResult.clarity.contrast}`}
              regen={`${regenOutcome.clarity.contrast}`}
            />
            <ComparisonDetailRow
              label="Brightness (0–255)"
              original={`${originalResult.clarity.brightness}${originalResult.clarity.isLowLight ? ' (dim)' : ''}`}
              regen={`${regenOutcome.clarity.brightness}`}
              isLast
            />
          </AppCard>
        ) : null}

        {/* On-device Sample Benchmark (Clean / Folded / Blurry / Low-Light) */}
        <AppCard style={styles.detailCard}>
          <View style={styles.benchHeader}>
            <View style={styles.benchTitleWrap}>
              <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
                Sample Condition Tests
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                Measures scan success, time, and clarity on synthetic clean, folded, blurry, and low-light QRs locally.
              </Text>
            </View>
          </View>

          <View style={{ marginTop: SPACING.md }}>
            <AppButton
              label={benchmarkResults ? 'Re-run Sample Tests' : 'Run Sample Tests'}
              variant="outline"
              compact
              loading={benchmarkRunning}
              onPress={handleRunBenchmark}
            />
          </View>

          {benchmarkResults ? (
            <View style={styles.benchList}>
              {benchmarkResults.map((row) => (
                <View
                  key={row.condition}
                  style={[styles.benchRow, { borderTopColor: colors.border }]}
                >
                  <View style={styles.benchRowTop}>
                    <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                      {row.label}
                    </Text>
                    <StatusBadge
                      tone={row.originalCopy.scanSuccess && row.regenerated.byteMatch ? 'success' : 'warning'}
                      label={
                        row.originalCopy.scanSuccess && row.regenerated.byteMatch
                          ? 'Both Verified'
                          : row.originalCopy.scanSuccess
                            ? 'Orig Only'
                            : 'Decode Failed'
                      }
                      icon={
                        row.originalCopy.scanSuccess && row.regenerated.byteMatch ? (
                          <CircleCheck size={12} color={colors.success} strokeWidth={2.4} />
                        ) : (
                          <CircleExclamationPoint size={12} color={colors.warning} strokeWidth={2.4} />
                        )
                      }
                    />
                  </View>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                    {row.description}
                  </Text>
                  <View style={styles.benchStatsGrid}>
                    <View style={styles.benchStatCol}>
                      <Text style={[styles.microTag, { color: colors.textSecondary }]}>
                        Original Copy
                      </Text>
                      <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textPrimary }]}>
                        {row.originalCopy.scanSuccess
                          ? `Pass · ${row.originalCopy.scanTimeMs} ms`
                          : `Fail · ${row.originalCopy.scanTimeMs} ms`}
                      </Text>
                      <Text style={[styles.microTag, { color: colors.textSecondary }]}>
                        Clarity {row.originalCopy.clarity.score}/100 ({row.originalCopy.clarity.rating})
                      </Text>
                    </View>
                    <View style={styles.benchStatCol}>
                      <Text style={[styles.microTag, { color: colors.textSecondary }]}>
                        Regenerated QR
                      </Text>
                      <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textPrimary }]}>
                        {row.regenerated.scanSuccess
                          ? `Pass · ${row.regenerated.scanTimeMs} ms`
                          : 'Not generated'}
                      </Text>
                      <Text style={[styles.microTag, { color: colors.textSecondary }]}>
                        {row.regenerated.scanSuccess
                          ? `Clarity ${row.regenerated.clarity.score}/100 (${row.regenerated.clarity.rating})`
                          : 'Source unreadable'}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </AppCard>

        <View style={styles.noticeWrap}>
          <NoticeBanner
            message={NOTICES.operatorCompatibility}
            secondary={`${NOTICES.retainPhysicalTicket} Ticket images and payloads stay strictly on this device.`}
            tone="warning"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function clarityTone(clarity?: ImageClarityMetrics): 'success' | 'info' | 'warning' | 'error' | 'neutral' {
  if (!clarity) return 'neutral';
  if (clarity.score >= 75) return 'success';
  if (clarity.score >= 50) return 'info';
  if (clarity.score >= 25) return 'warning';
  return 'error';
}

function MetricLine({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'success' | 'info' | 'warning' | 'error' | 'neutral';
}) {
  const { colors } = useTheme();
  const color =
    tone === 'success'
      ? colors.success
      : tone === 'error'
        ? colors.error
        : tone === 'warning'
          ? colors.warning
          : tone === 'info'
            ? colors.primary
            : colors.textSecondary;

  return (
    <View style={styles.metricLine}>
      <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text
        style={[styles.metricValue, { color }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
    </View>
  );
}

function ComparisonDetailRow({
  label,
  original,
  regen,
  isLast = false,
}: {
  label: string;
  original: string;
  regen: string;
  isLast?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.detailRow,
        {
          borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, flex: 1.4 }]}>
        {label}
      </Text>
      <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textPrimary, flex: 0.9, textAlign: 'right' }]}>
        {original}
      </Text>
      <Text style={[TYPOGRAPHY.captionMedium, { color: colors.primary, flex: 0.9, textAlign: 'right' }]}>
        {regen}
      </Text>
    </View>
  );
}

function ControlChip({
  label,
  icon,
  active = false,
  onPress,
}: {
  label: string;
  icon?: React.ReactNode;
  active?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.controlChip,
        {
          backgroundColor: active ? colors.primarySoft : pressed ? colors.border : colors.surfaceMuted,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}
    >
      {icon}
      <Text
        style={[
          TYPOGRAPHY.captionMedium,
          { color: active ? colors.primary : colors.textPrimary },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.xxl,
    gap: SPACING.md,
  },
  sideBySide: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  colCard: {
    flex: 1,
    padding: SPACING.sm + 4,
    justifyContent: 'space-between',
  },
  colHeader: {
    marginBottom: SPACING.sm,
  },
  previewBox: {
    backgroundColor: PALETTE.pureWhite,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: PALETTE.lightBorder,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 6,
  },
  unavailableBox: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  metricsBlock: {
    marginTop: SPACING.sm + 2,
    gap: 5,
  },
  metricLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  metricLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 15,
  },
  metricValue: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    lineHeight: 15,
    flexShrink: 1,
    textAlign: 'right',
  },
  microTag: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 15,
  },
  colFooter: {
    marginTop: SPACING.sm + 4,
  },
  alertCard: {
    borderWidth: 1,
    padding: SPACING.md - 2,
  },
  controlsCard: {
    padding: SPACING.md,
  },
  controlsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.sm + 4,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  controlChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: TOUCH_TARGET.min - 4,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    paddingHorizontal: SPACING.sm,
  },
  detailCard: {
    padding: SPACING.md,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm + 2,
  },
  benchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  benchTitleWrap: {
    flex: 1,
  },
  benchList: {
    marginTop: SPACING.md,
  },
  benchRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACING.md - 2,
    marginTop: SPACING.md - 2,
  },
  benchRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  benchStatsGrid: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.sm,
  },
  benchStatCol: {
    flex: 1,
    gap: 2,
  },
  noticeWrap: {
    marginTop: 2,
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
});
