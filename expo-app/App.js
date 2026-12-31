import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Brightness from 'expo-brightness';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import AsyncStorage from '@react-native-async-storage/async-storage';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const TICKETS_KEY = 'reqr_tickets_v1';
const SETTINGS_KEY = 'reqr_settings_v1';
const PRIMARY = '#F94A1E';
const INK = '#111318';
const MUTED = '#6E7683';
const SURFACE = '#F6F7F9';

function isToday(ts) {
  return new Date(ts || Date.now()).toDateString() === new Date().toDateString();
}

function formatTime(ts) {
  const d = new Date(ts || Date.now());
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return isToday(ts)
    ? `${hh}:${mm}`
    : `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${hh}:${mm}`;
}

function ReQRApp() {
  const [permission, requestPermission] = useCameraPermissions();
  const [view, setView] = useState('home'); // home | ticket | scan | history | settings
  const [historyTab, setHistoryTab] = useState('active'); // active | archived
  const [tickets, setTickets] = useState([]);
  const [current, setCurrent] = useState(null);
  const [autoGate, setAutoGate] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [gateLarge, setGateLarge] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [torch, setTorch] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteName, setPasteName] = useState('');
  const [clearArmed, setClearArmed] = useState(false);
  const [toast, setToast] = useState(null);

  const scanLockRef = useRef(false);
  const prevBrightnessRef = useRef(null);
  const toastTimerRef = useRef(null);
  const undoFnRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const [rawT, rawS] = await Promise.all([
          AsyncStorage.getItem(TICKETS_KEY),
          AsyncStorage.getItem(SETTINGS_KEY),
        ]);
        if (rawT) {
          const parsed = JSON.parse(rawT);
          if (Array.isArray(parsed)) {
            setTickets(parsed);
            const first = parsed.find((t) => !t.archived);
            if (first) {
              setCurrent(first);
              setView('ticket');
            }
          }
        }
        if (rawS) {
          const s = JSON.parse(rawS);
          setAutoGate(Boolean(s.autoGate));
        }
      } catch {
        // Ignore storage errors
      }
    })();
  }, []);

  const persistTickets = (next) => {
    setTickets(next);
    AsyncStorage.setItem(TICKETS_KEY, JSON.stringify(next.slice(0, 30))).catch(() => {});
  };

  const persistSettings = (nextAutoGate) => {
    setAutoGate(nextAutoGate);
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ autoGate: nextAutoGate })).catch(() => {});
  };

  const showToast = (msg, undoFn = null) => {
    undoFnRef.current = undoFn;
    setToast({ msg, hasUndo: Boolean(undoFn) });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      undoFnRef.current = null;
    }, undoFn ? 4000 : 2100);
  };

  const openGateMode = async () => {
    setGateOpen(true);
    try { await activateKeepAwakeAsync('reqr-gate'); } catch {}
    try {
      const { status } = await Brightness.requestPermissionsAsync();
      if (status === 'granted') {
        prevBrightnessRef.current = await Brightness.getBrightnessAsync();
        await Brightness.setBrightnessAsync(1);
      }
    } catch {}
  };

  const closeGateMode = async () => {
    setGateOpen(false);
    try { deactivateKeepAwake('reqr-gate'); } catch {}
    try {
      if (prevBrightnessRef.current !== null) {
        await Brightness.setBrightnessAsync(prevBrightnessRef.current);
        prevBrightnessRef.current = null;
      }
    } catch {}
  };

  const startScanning = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        showToast('Allow camera access to scan QR');
        return;
      }
    }
    scanLockRef.current = false;
    setTorch(false);
    setZoom(0);
    setView('scan');
  };

  const saveTicket = (value, label = 'Metro Ticket', method = 'Camera', isSample = false) => {
    const trimmed = String(value || '');
    if (!trimmed) return;
    const item = {
      id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      value: trimmed,
      method,
      isSample,
      archived: false,
      createdAt: Date.now(),
    };
    const next = [item, ...tickets.filter((t) => t.value !== trimmed)].slice(0, 30);
    persistTickets(next);
    setCurrent(item);
    setView('ticket');
    showToast(isSample ? 'Sample ticket ready' : 'QR ready');
    if (autoGate && !isSample) setTimeout(openGateMode, 120);
  };

  const handleBarcodeScanned = ({ data }) => {
    if (scanLockRef.current || !data) return;
    scanLockRef.current = true;
    setTorch(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    saveTicket(data, 'Metro Ticket', 'Camera', false);
  };

  const toggleArchive = (id) => {
    const target = tickets.find((t) => t.id === id);
    if (!target) return;
    const prevArchived = Boolean(target.archived);
    const next = tickets.map((t) => (t.id === id ? { ...t, archived: !prevArchived } : t));
    persistTickets(next);
    if (current?.id === id) {
      const updated = { ...current, archived: !prevArchived };
      setCurrent(updated);
      if (updated.archived && view === 'ticket') setView('home');
    }
    showToast(!prevArchived ? 'Archived' : 'Restored', () => {
      const reverted = next.map((t) => (t.id === id ? { ...t, archived: prevArchived } : t));
      persistTickets(reverted);
      if (current?.id === id) setCurrent({ ...current, archived: prevArchived });
    });
  };

  const deleteTicket = (id) => {
    const idx = tickets.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const removed = tickets[idx];
    const next = tickets.filter((t) => t.id !== id);
    persistTickets(next);
    if (current?.id === id) {
      setCurrent(null);
      if (view === 'ticket') setView('home');
    }
    showToast('Deleted', () => {
      const copy = [...next];
      copy.splice(Math.min(idx, copy.length), 0, removed);
      persistTickets(copy);
    });
  };

  const updateCurrentLabel = (text) => {
    if (!current) return;
    const nextCurrent = { ...current, label: text };
    setCurrent(nextCurrent);
    persistTickets(tickets.map((t) => (t.id === current.id ? { ...t, label: text } : t)));
  };

  const handleClearAll = () => {
    if (!clearArmed) {
      setClearArmed(true);
      setTimeout(() => setClearArmed(false), 3800);
      return;
    }
    const backup = [...tickets];
    setClearArmed(false);
    persistTickets([]);
    setCurrent(null);
    showToast('All tickets deleted', () => persistTickets(backup));
  };

  const activeTickets = tickets.filter((t) => !t.archived);
  const archivedTickets = tickets.filter((t) => t.archived);
  const displayedHistory = historyTab === 'archived' ? archivedTickets : activeTickets;
  const todayItems = displayedHistory.filter((t) => isToday(t.createdAt));
  const earlierItems = displayedHistory.filter((t) => !isToday(t.createdAt));
  const isScanTab = view === 'home' || view === 'ticket' || view === 'scan';

  const renderGroup = (label, items) => (
    <View key={label}>
      <Text style={styles.sectionLabel}>{label.toUpperCase()}</Text>
      <View style={styles.card}>
        {items.map((item, idx) => (
          <View key={item.id} style={[styles.row, idx === items.length - 1 && styles.rowLast]}>
            <Pressable
              style={styles.rowCopy}
              onPress={() => {
                setCurrent(item);
                setView('ticket');
              }}
            >
              <Text style={styles.rowTitle} numberOfLines={1}>{item.label || 'Metro Ticket'}</Text>
              <Text style={styles.rowSub}>
                {item.isSample ? 'Sample' : (item.method || 'Scan')} · {formatTime(item.createdAt)}
              </Text>
            </Pressable>
            <View style={styles.rowActions}>
              <Pressable style={styles.miniBtn} onPress={() => toggleArchive(item.id)}>
                <Text style={styles.miniBtnText}>{item.archived ? 'Restore' : 'Archive'}</Text>
              </Pressable>
              <Pressable style={styles.miniBtn} onPress={() => deleteTicket(item.id)}>
                <Text style={styles.miniBtnText}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />

      {/* Minimal Header */}
      <View style={styles.header}>
        <Pressable
          style={styles.brand}
          onPress={() => setView(current && !current.archived ? 'ticket' : 'home')}
        >
          <Image source={require('./assets/icon.png')} style={styles.brandIcon} />
          <Text style={styles.brandName}>ReQR</Text>
        </Pressable>
      </View>

      {/* HOME */}
      {view === 'home' && (
        <ScrollView contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <Text style={styles.heroTitle}>Scan your ticket</Text>
            <Text style={styles.heroSub}>Turn folded paper into a crisp digital QR.</Text>
          </View>

          <Pressable style={({ pressed }) => [styles.btnPrimary, pressed && styles.pressed]} onPress={startScanning}>
            <Text style={styles.btnPrimaryText}>Scan QR</Text>
          </Pressable>

          <Pressable
            style={styles.sampleLink}
            onPress={() => saveTicket('METRO-SAMPLE|NDLS-TO-HUDA|SJT|ADULT-1|20261231|REF-482910', 'Sample Ticket', 'Sample', true)}
          >
            <Text style={styles.sampleLinkText}>Try sample ticket</Text>
          </Pressable>
        </ScrollView>
      )}

      {/* ACTIVE TICKET */}
      {view === 'ticket' && current && (
        <ScrollView contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
          <TextInput
            style={styles.ticketTitleInput}
            value={current.label}
            onChangeText={updateCurrentLabel}
            maxLength={36}
            placeholder="Metro Ticket"
            placeholderTextColor={MUTED}
          />

          <Pressable style={({ pressed }) => [styles.qrCard, pressed && styles.pressed]} onPress={openGateMode}>
            <View style={styles.qrInner}>
              <QRCode
                value={current.value}
                size={232}
                color="#000000"
                backgroundColor="#FFFFFF"
                quietZone={16}
                ecl="M"
              />
            </View>
            <Text style={styles.qrHint}>Tap for full screen & max brightness</Text>
          </Pressable>

          <Pressable style={({ pressed }) => [styles.btnPrimary, pressed && styles.pressed]} onPress={openGateMode}>
            <Text style={styles.btnPrimaryText}>Full Screen</Text>
          </Pressable>

          <Pressable style={({ pressed }) => [styles.btnSoft, pressed && styles.pressed]} onPress={startScanning}>
            <Text style={styles.btnSoftText}>Scan New Ticket</Text>
          </Pressable>

          <View style={styles.quietRow}>
            <Pressable style={styles.quietBtn} onPress={() => toggleArchive(current.id)}>
              <Text style={styles.quietBtnText}>{current.archived ? 'Restore' : 'Archive'}</Text>
            </Pressable>
            <Pressable style={styles.quietBtn} onPress={() => deleteTicket(current.id)}>
              <Text style={styles.quietBtnText}>Delete</Text>
            </Pressable>
          </View>
        </ScrollView>
      )}

      {/* LIVE NATIVE CAMERA */}
      {view === 'scan' && (
        <View style={styles.scanWrap}>
          <View style={styles.cameraBox}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              zoom={zoom}
              enableTorch={torch}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={handleBarcodeScanned}
            />

            <View style={styles.zoomPill}>
              {[
                { label: '1×', val: 0 },
                { label: '2×', val: 0.25 },
              ].map((opt) => (
                <Pressable
                  key={opt.label}
                  style={[styles.zoomOpt, zoom === opt.val && styles.zoomOptActive]}
                  onPress={() => setZoom(opt.val)}
                >
                  <Text style={[styles.zoomText, zoom === opt.val && styles.zoomTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.reticleZone} pointerEvents="none">
              <View style={styles.reticle}>
                <View style={[styles.corner, styles.tl]} />
                <View style={[styles.corner, styles.tr]} />
                <View style={[styles.corner, styles.bl]} />
                <View style={[styles.corner, styles.br]} />
                <View style={styles.laser} />
              </View>
              <Text style={styles.scanHint}>Point at ticket QR</Text>
            </View>

            <View style={styles.camBar}>
              <Pressable
                style={[styles.camCircle, torch && styles.camCircleActive]}
                onPress={() => setTorch((t) => !t)}
              >
                <Text style={styles.camCircleText}>{torch ? 'On' : 'Light'}</Text>
              </Pressable>
              <Pressable
                style={styles.camCircle}
                onPress={() => {
                  setTorch(false);
                  setView(current && !current.archived ? 'ticket' : 'home');
                }}
              >
                <Text style={styles.camCircleText}>✕</Text>
              </Pressable>
            </View>
          </View>
          <Text style={styles.scanTip}>Hold 15–20 cm back · Native iOS auto-focus</Text>
        </View>
      )}

      {/* HISTORY */}
      {view === 'history' && (
        <ScrollView contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
          <View style={styles.sheetHead}>
            <View>
              <Text style={styles.sheetTitle}>History</Text>
              <Text style={styles.sheetSub}>
                {tickets.length === 1 ? '1 ticket saved' : `${tickets.length} tickets saved`}
              </Text>
            </View>
            <Pressable
              style={styles.headerBtn}
              onPress={() => saveTicket('METRO-SAMPLE|NDLS-TO-HUDA|SJT|ADULT-1|20261231|REF-482910', 'Sample Ticket', 'Sample', true)}
            >
              <Text style={styles.headerBtnText}>+ Sample</Text>
            </Pressable>
          </View>

          <View style={styles.segTrack}>
            <Pressable
              style={[styles.segOpt, historyTab === 'active' && styles.segOptActive]}
              onPress={() => setHistoryTab('active')}
            >
              <Text style={[styles.segText, historyTab === 'active' && styles.segTextActive]}>
                Active ({activeTickets.length})
              </Text>
            </Pressable>
            <Pressable
              style={[styles.segOpt, historyTab === 'archived' && styles.segOptActive]}
              onPress={() => setHistoryTab('archived')}
            >
              <Text style={[styles.segText, historyTab === 'archived' && styles.segTextActive]}>
                Archived ({archivedTickets.length})
              </Text>
            </Pressable>
          </View>

          {displayedHistory.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>
                {historyTab === 'archived' ? 'No archived tickets' : 'No scan history yet'}
              </Text>
              <Text style={styles.emptySub}>
                {historyTab === 'archived'
                  ? 'Archived tickets will show up here.'
                  : 'Scanned metro tickets appear here automatically.'}
              </Text>
            </View>
          ) : (
            <>
              {todayItems.length > 0 && renderGroup('Today', todayItems)}
              {earlierItems.length > 0 && renderGroup('Earlier', earlierItems)}
            </>
          )}
        </ScrollView>
      )}

      {/* SETTINGS */}
      {view === 'settings' && (
        <ScrollView contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
          <Text style={styles.sheetTitle}>Settings</Text>

          <Text style={styles.sectionLabel}>PREFERENCES</Text>
          <View style={styles.card}>
            <View style={[styles.row, styles.rowLast]}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Auto full screen</Text>
                <Text style={styles.rowSub}>Open max-brightness gate view after scan</Text>
              </View>
              <Switch
                value={autoGate}
                onValueChange={persistSettings}
                trackColor={{ false: '#D8DCE3', true: PRIMARY }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          <Text style={styles.sectionLabel}>TOOLS</Text>
          <View style={styles.card}>
            <Pressable style={styles.row} onPress={() => setShowPaste((v) => !v)}>
              <Text style={styles.rowTitle}>Create from text</Text>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
            <Pressable style={[styles.row, styles.rowLast]} onPress={handleClearAll}>
              <Text style={styles.rowTitle}>{clearArmed ? 'Tap again to confirm' : 'Delete all tickets'}</Text>
              <Text style={[styles.miniTag, clearArmed && styles.miniTagArmed]}>
                {clearArmed ? 'Confirm' : 'Reset'}
              </Text>
            </Pressable>
          </View>

          {showPaste && (
            <View style={styles.pasteForm}>
              <TextInput
                style={[styles.field, styles.textArea]}
                value={pasteText}
                onChangeText={setPasteText}
                multiline
                placeholder="Paste ticket text or link..."
                placeholderTextColor={MUTED}
              />
              <TextInput
                style={styles.field}
                value={pasteName}
                onChangeText={setPasteName}
                maxLength={36}
                placeholder="Name (optional)"
                placeholderTextColor={MUTED}
              />
              <Pressable
                style={styles.btnPrimary}
                onPress={() => {
                  if (!pasteText.trim()) return;
                  saveTicket(pasteText, pasteName.trim() || 'Metro Ticket', 'Text', false);
                  setPasteText('');
                  setPasteName('');
                  setShowPaste(false);
                }}
              >
                <Text style={styles.btnPrimaryText}>Create QR</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.footnote}>Everything stays on your phone and works offline.</Text>
        </ScrollView>
      )}

      {/* Minimal 3-Tab Floating Bottom Navbar */}
      {view !== 'scan' && (
        <View style={styles.bottomNavWrap} pointerEvents="box-none">
          <View style={styles.bottomNav}>
            <Pressable
              style={[styles.navBtn, isScanTab && styles.navBtnActive]}
              onPress={() => setView(current && !current.archived ? 'ticket' : 'home')}
            >
              <Text style={[styles.navLabel, isScanTab && styles.navLabelActive]}>Scan</Text>
            </Pressable>
            <Pressable
              style={[styles.navBtn, view === 'history' && styles.navBtnActive]}
              onPress={() => setView('history')}
            >
              <Text style={[styles.navLabel, view === 'history' && styles.navLabelActive]}>History</Text>
            </Pressable>
            <Pressable
              style={[styles.navBtn, view === 'settings' && styles.navBtnActive]}
              onPress={() => setView('settings')}
            >
              <Text style={[styles.navLabel, view === 'settings' && styles.navLabelActive]}>Settings</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Full-Screen Gate Mode (Auto 100% Brightness) */}
      <Modal visible={gateOpen} animationType="fade" onRequestClose={closeGateMode}>
        <SafeAreaView style={styles.gateSafe}>
          <View style={styles.gateTop}>
            <Text style={styles.gateTitle}>{current?.label || 'Metro Ticket'}</Text>
            <Pressable style={styles.headerBtn} onPress={closeGateMode}>
              <Text style={styles.headerBtnText}>Done</Text>
            </Pressable>
          </View>
          <View style={styles.gateMid}>
            {current && (
              <QRCode
                value={current.value}
                size={gateLarge ? 330 : 260}
                color="#000000"
                backgroundColor="#FFFFFF"
                quietZone={18}
                ecl="M"
              />
            )}
            <Text style={styles.gateNote}>Hold 6–10 cm from scanner · Max brightness on</Text>
          </View>
          <View style={styles.gateBottom}>
            <Pressable style={styles.headerBtn} onPress={() => setGateLarge((v) => !v)}>
              <Text style={styles.headerBtnText}>{gateLarge ? 'Make Smaller' : 'Make Larger'}</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Toast */}
      {toast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast.msg}</Text>
          {toast.hasUndo && (
            <Pressable
              style={styles.toastUndo}
              onPress={() => {
                const fn = undoFnRef.current;
                undoFnRef.current = null;
                setToast(null);
                if (fn) fn();
              }}
            >
              <Text style={styles.toastUndoText}>Undo</Text>
            </Pressable>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ReQRApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 12 : 4,
    paddingBottom: 10,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandIcon: { width: 32, height: 32, borderRadius: 9 },
  brandName: { fontSize: 17, fontWeight: '700', color: INK, letterSpacing: -0.4 },
  headerBtn: {
    backgroundColor: SURFACE,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  headerBtnText: { fontSize: 14, fontWeight: '600', color: INK },
  scrollBody: { paddingHorizontal: 20, paddingBottom: 108, flexGrow: 1 },
  hero: { marginTop: 44, marginBottom: 30, alignItems: 'center' },
  heroTitle: { fontSize: 32, fontWeight: '700', color: INK, letterSpacing: -0.8 },
  heroSub: { fontSize: 15, color: MUTED, marginTop: 8, textAlign: 'center' },
  btnPrimary: {
    backgroundColor: INK,
    borderRadius: 999,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  btnPrimaryText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  btnSoft: {
    backgroundColor: SURFACE,
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  btnSoftText: { color: INK, fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  sampleLink: { marginTop: 22, alignSelf: 'center', paddingVertical: 12 },
  sampleLinkText: { color: MUTED, fontSize: 14, fontWeight: '500' },

  sheetHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 26, fontWeight: '700', color: INK, letterSpacing: -0.5 },
  sheetSub: { fontSize: 13, color: MUTED, marginTop: 2 },
  segTrack: {
    flexDirection: 'row',
    backgroundColor: SURFACE,
    borderRadius: 999,
    padding: 4,
    marginBottom: 12,
  },
  segOpt: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segOptActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  segText: { fontSize: 14, fontWeight: '600', color: MUTED },
  segTextActive: { color: INK },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: MUTED,
    letterSpacing: 0.6,
    marginTop: 18,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: { backgroundColor: SURFACE, borderRadius: 18, paddingHorizontal: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(17,19,24,0.08)',
  },
  rowLast: { borderBottomWidth: 0 },
  rowCopy: { flex: 1, marginRight: 10 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: INK },
  rowSub: { fontSize: 12, color: MUTED, marginTop: 2 },
  chevron: { fontSize: 20, color: MUTED },
  rowActions: { flexDirection: 'row', gap: 6 },
  miniBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  miniBtnText: { fontSize: 12, fontWeight: '600', color: INK },
  emptyBox: { alignItems: 'center', paddingVertical: 52, paddingHorizontal: 16 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: INK },
  emptySub: { fontSize: 13, color: MUTED, marginTop: 4, textAlign: 'center' },

  ticketTitleInput: {
    fontSize: 22,
    fontWeight: '700',
    color: INK,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  qrCard: {
    backgroundColor: SURFACE,
    borderRadius: 26,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  qrInner: { backgroundColor: '#FFFFFF', borderRadius: 16, overflow: 'hidden' },
  qrHint: { fontSize: 13, color: MUTED, fontWeight: '500' },
  quietRow: { flexDirection: 'row', justifyContent: 'center', gap: 28, marginTop: 12 },
  quietBtn: { paddingVertical: 10, paddingHorizontal: 12 },
  quietBtnText: { fontSize: 14, color: MUTED, fontWeight: '500' },

  scanWrap: { flex: 1, paddingHorizontal: 20, paddingBottom: 24 },
  cameraBox: { flex: 1, maxHeight: 540, borderRadius: 28, overflow: 'hidden', backgroundColor: '#111318' },
  zoomPill: {
    position: 'absolute',
    top: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    backgroundColor: 'rgba(17,19,24,0.52)',
    borderRadius: 999,
    padding: 3,
  },
  zoomOpt: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  zoomOptActive: { backgroundColor: '#FFFFFF' },
  zoomText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  zoomTextActive: { color: INK },
  reticleZone: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 20,
  },
  reticle: { width: 214, height: 214, position: 'relative', justifyContent: 'center' },
  corner: { position: 'absolute', width: 26, height: 26, borderColor: 'rgba(255,255,255,0.95)' },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 18 },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 18 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 18 },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 18 },
  laser: { height: 2, marginHorizontal: 16, backgroundColor: PRIMARY, borderRadius: 2 },
  scanHint: { marginTop: 14, color: '#FFFFFF', fontSize: 13, fontWeight: '500' },
  camBar: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
  },
  camCircle: {
    minWidth: 52,
    height: 52,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(17,19,24,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  camCircleActive: { backgroundColor: PRIMARY },
  camCircleText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  scanTip: { textAlign: 'center', color: MUTED, fontSize: 13, marginTop: 14 },

  miniTag: {
    backgroundColor: '#FFFFFF',
    color: INK,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  miniTagArmed: { backgroundColor: PRIMARY, color: '#FFFFFF' },
  pasteForm: { marginTop: 12, gap: 10 },
  field: {
    backgroundColor: SURFACE,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    color: INK,
  },
  textArea: { minHeight: 88, textAlignVertical: 'top' },
  footnote: { textAlign: 'center', color: MUTED, fontSize: 12, marginTop: 24 },

  /* Minimal 3-Tab Floating Bottom Navbar */
  bottomNavWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: Platform.OS === 'ios' ? 24 : 16,
    alignItems: 'center',
  },
  bottomNav: {
    flexDirection: 'row',
    width: '86%',
    maxWidth: 340,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 999,
    padding: 5,
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(17,19,24,0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 6,
  },
  navBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnActive: { backgroundColor: 'rgba(17,19,24,0.065)' },
  navLabel: { fontSize: 13, fontWeight: '500', color: MUTED },
  navLabelActive: { color: PRIMARY, fontWeight: '700' },

  gateSafe: { flex: 1, backgroundColor: '#FFFFFF', justifyContent: 'space-between', padding: 20 },
  gateTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gateTitle: { fontSize: 18, fontWeight: '700', color: '#000000' },
  gateMid: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
  gateNote: { fontSize: 14, color: MUTED, textAlign: 'center' },
  gateBottom: { alignItems: 'center', paddingBottom: 12 },

  toast: {
    position: 'absolute',
    bottom: 92,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: INK,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  toastText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  toastUndo: {
    backgroundColor: PRIMARY,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  toastUndoText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
