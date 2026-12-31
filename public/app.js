/**
 * ReQR — Application Controller
 * Single primary color transit UI with reliable auto-scan camera, Archive, Delete, and Settings.
 */
(function () {
  const STORAGE_KEY = 'qr_replicate_recent_v1';
  const SETTINGS_KEY = 'reqr_settings_v1';
  const MAX_RECENT = 30;

  const DEFAULT_SETTINGS = {
    autoGate: false,
    creaseDefault: false,
    soundEnabled: true,
    hapticsEnabled: true,
    defaultSize: 'standard',
    defaultEcl: 'M',
    autoArchiveHours: 0, // 0 = off, 24, 168
  };

  const state = {
    currentTicket: null,
    activeView: 'pass', // pass | scan | history | create | settings
    historyTab: 'active', // active | archived
    qrSize: 'standard',
    ecl: 'M',
    gateSize: 300,
    creaseBoost: false,
    zoomLevel: 1,
    hasHardwareZoom: false,
    facingMode: 'environment',
    stream: null,
    videoTrack: null,
    torchOn: false,
    scanning: false,
    scanTimer: null,
    hintTimer: null,
    busyFrame: false,
    frameTick: 0,
    wakeLock: null,
    recent: [],
    settings: { ...DEFAULT_SETTINGS },
    toastTimer: null,
    undoAction: null,
    deleteAllArmed: false,
    deleteAllTimer: null,
  };

  const el = {
    btnHomeLogo: document.getElementById('btn-home-logo'),
    btnTopGate: document.getElementById('btn-top-gate'),
    btnOpenSettings: document.getElementById('btn-open-settings'),

    btnHeroInfo: document.getElementById('btn-hero-info'),
    heroTitle: document.getElementById('hero-title'),
    heroMetaBtn: document.getElementById('hero-meta-btn'),
    heroSubtitle: document.getElementById('hero-subtitle'),

    tileScan: document.getElementById('tile-scan'),
    tileGate: document.getElementById('tile-gate'),
    tileCreate: document.getElementById('tile-create'),
    fileInput: document.getElementById('file-ticket-input'),
    captureInput: document.getElementById('file-capture-input'),
    scanStatus: document.getElementById('scan-status'),

    btnViewAllRecent: document.getElementById('btn-view-all-recent'),
    activityList: document.getElementById('activity-list'),
    btnClearRecent: document.getElementById('btn-clear-recent'),
    btnDemo: document.getElementById('btn-demo-ticket'),
    btnRowManual: document.getElementById('btn-row-manual'),

    panelPass: document.getElementById('panel-pass'),
    panelScan: document.getElementById('panel-scan'),
    panelCreate: document.getElementById('panel-create'),
    panelHistory: document.getElementById('panel-history'),
    panelSettings: document.getElementById('panel-settings'),

    btnCloseScanPanel: document.getElementById('btn-close-scan-panel'),
    btnCloseCreatePanel: document.getElementById('btn-close-create-panel'),
    btnCloseSettings: document.getElementById('btn-close-settings'),

    historyTabActive: document.getElementById('history-tab-active'),
    historyTabArchived: document.getElementById('history-tab-archived'),
    countActive: document.getElementById('count-active'),
    countArchived: document.getElementById('count-archived'),
    btnHistoryClear: document.getElementById('btn-history-clear'),
    historyFullList: document.getElementById('history-full-list'),

    ticketEmpty: document.getElementById('ticket-empty'),
    ticketActive: document.getElementById('ticket-active'),
    btnEmptyScan: document.getElementById('btn-empty-scan'),
    btnEmptyDemo: document.getElementById('btn-empty-demo'),
    ticketBadge: document.getElementById('ticket-badge'),
    ticketLabelInput: document.getElementById('ticket-label-input'),
    btnArchiveCurrent: document.getElementById('btn-archive-current'),
    btnDeleteCurrent: document.getElementById('btn-delete-current'),
    btnNewScan: document.getElementById('btn-new-scan'),
    btnOpenFullscreen: document.getElementById('btn-open-fullscreen'),
    btnGateMode: document.getElementById('btn-gate-mode'),
    qrContainer: document.getElementById('qr-container'),
    densityWarning: document.getElementById('density-warning'),

    btnDownloadPng: document.getElementById('btn-download-png'),
    btnCopyPayload: document.getElementById('btn-copy-payload'),
    copyLabel: document.getElementById('copy-label'),
    btnToggleDetails: document.getElementById('btn-toggle-details'),
    payloadDetails: document.getElementById('payload-details'),
    metaFormat: document.getElementById('meta-format'),
    metaBytes: document.getElementById('meta-bytes'),
    metaVersion: document.getElementById('meta-version'),
    metaMethod: document.getElementById('meta-method'),
    payloadRaw: document.getElementById('payload-raw'),

    dropzone: document.getElementById('dropzone'),
    video: document.getElementById('scanner-video'),
    previewCanvas: document.getElementById('scanner-preview-canvas'),
    detectCanvas: document.getElementById('scanner-detect-canvas'),
    focusRing: document.getElementById('focus-ring'),
    scannerIdle: document.getElementById('scanner-idle'),
    scannerOverlay: document.getElementById('scanner-overlay'),
    overlayHint: document.getElementById('overlay-hint'),
    zoomBar: document.getElementById('camera-zoom-bar'),
    cameraControls: document.getElementById('camera-controls'),
    btnStartCam: document.getElementById('btn-start-camera'),
    btnStopCam: document.getElementById('btn-stop-camera'),
    btnCreaseBoost: document.getElementById('btn-crease-boost'),
    btnTorch: document.getElementById('btn-torch'),
    btnFlipCam: document.getElementById('btn-flip-camera'),
    btnScanDemo: document.getElementById('btn-scan-demo'),

    formManual: document.getElementById('form-manual-qr'),
    manualPayload: document.getElementById('manual-payload'),
    manualByteCount: document.getElementById('manual-byte-count'),
    btnPaste: document.getElementById('btn-paste-clipboard'),
    manualLabel: document.getElementById('manual-label'),

    toggleAutoGate: document.getElementById('toggle-auto-gate'),
    toggleCreaseDefault: document.getElementById('toggle-crease-default'),
    toggleSound: document.getElementById('toggle-sound'),
    toggleHaptics: document.getElementById('toggle-haptics'),
    settingsStorageSummary: document.getElementById('settings-storage-summary'),
    btnArchiveAllActive: document.getElementById('btn-archive-all-active'),
    btnClearArchived: document.getElementById('btn-clear-archived'),
    btnDeleteAllData: document.getElementById('btn-delete-all-data'),
    deleteAllLabel: document.getElementById('delete-all-label'),
    deleteAllTag: document.getElementById('delete-all-tag'),

    navPass: document.getElementById('nav-pass'),
    navScan: document.getElementById('nav-scan'),
    navHistory: document.getElementById('nav-history'),
    navSettings: document.getElementById('nav-settings'),
    dockQuickAction: document.getElementById('dock-quick-action'),

    gateOverlay: document.getElementById('gate-overlay'),
    gateLabel: document.getElementById('gate-label'),
    gateWakeLock: document.getElementById('gate-wakelock'),
    gateQrContainer: document.getElementById('gate-qr-container'),
    btnCloseGate: document.getElementById('btn-close-gate'),

    toast: document.getElementById('toast'),
    toastText: document.getElementById('toast-text'),
    toastUndo: document.getElementById('toast-undo'),
  };

  const workCanvas = document.createElement('canvas');

  // --- Utilities ---
  function showToast(message, undoFn) {
    el.toastText.textContent = message;
    state.undoAction = typeof undoFn === 'function' ? undoFn : null;
    el.toastUndo.classList.toggle('hidden', !state.undoAction);
    el.toast.classList.remove('hidden');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(
      () => {
        el.toast.classList.add('hidden');
        state.undoAction = null;
      },
      state.undoAction ? 4200 : 2300
    );
  }

  function setStatus(message, type) {
    if (!message) {
      el.scanStatus.className = 'status-banner hidden';
      el.scanStatus.textContent = '';
      return;
    }
    el.scanStatus.textContent = message;
    el.scanStatus.className = `status-banner ${type ? 'is-' + type : ''}`;
  }

  function byteCountOf(text) {
    return new TextEncoder().encode(text || '').length;
  }

  function detectFormat(ticket) {
    if (ticket.isBinary) return 'Binary';
    const trimmed = (ticket.text || '').trim();
    if (/^https?:\/\//i.test(trimmed)) return 'URL';
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        JSON.parse(trimmed);
        return 'JSON';
      } catch {
        return 'Text';
      }
    }
    if (/^\d+$/.test(trimmed)) return 'Numeric';
    return 'Text';
  }

  function formatActivityTime(timestamp) {
    const d = new Date(timestamp);
    const now = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (d.toDateString() === now.toDateString()) return `Today ${hh}:${mm}`;
    const diffDays = Math.floor((now - d) / 86400000);
    if (diffDays <= 1) return `Yesterday ${hh}:${mm}`;
    return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${hh}:${mm}`;
  }

  function playScanFeedback() {
    if (state.settings.hapticsEnabled && navigator.vibrate) {
      try {
        navigator.vibrate([45]);
      } catch { /* ignore */ }
    }
    if (!state.settings.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1580, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch { /* ignore */ }
  }

  // --- Settings Persistence ---
  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
    } catch { /* ignore */ }
    renderSettings();
  }

  function renderSettings() {
    const s = state.settings;
    el.toggleAutoGate.setAttribute('aria-checked', String(Boolean(s.autoGate)));
    el.toggleCreaseDefault.setAttribute('aria-checked', String(Boolean(s.creaseDefault)));
    el.toggleSound.setAttribute('aria-checked', String(Boolean(s.soundEnabled)));
    el.toggleHaptics.setAttribute('aria-checked', String(Boolean(s.hapticsEnabled)));

    document.querySelectorAll('[data-default-size]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.defaultSize === s.defaultSize);
    });
    document.querySelectorAll('[data-default-ecl]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.defaultEcl === s.defaultEcl);
    });
    document.querySelectorAll('[data-auto-archive]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.autoArchive) === Number(s.autoArchiveHours));
    });

    const activeCount = state.recent.filter((t) => !t.archived).length;
    const archivedCount = state.recent.filter((t) => t.archived).length;
    el.settingsStorageSummary.textContent = `${activeCount} active · ${archivedCount} archived`;
  }

  // --- Tickets Persistence, Archive & Delete ---
  function loadRecent() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.slice(0, MAX_RECENT).map((t) => ({
            ...t,
            archived: Boolean(t.archived),
            archivedAt: t.archivedAt || null,
          }))
        : [];
    } catch {
      return [];
    }
  }

  function saveRecent() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.recent.slice(0, MAX_RECENT)));
    } catch { /* ignore */ }
  }

  function runAutoArchive() {
    const hours = Number(state.settings.autoArchiveHours) || 0;
    if (hours <= 0) return;
    const cutoff = Date.now() - hours * 3600000;
    let changed = false;
    for (const item of state.recent) {
      if (!item.archived && item.createdAt < cutoff) {
        item.archived = true;
        item.archivedAt = Date.now();
        changed = true;
      }
    }
    if (changed) saveRecent();
  }

  function upsertRecent(ticket) {
    const key = ticket.isBinary
      ? `bin:${(ticket.binaryBytes || []).join(',')}`
      : `txt:${ticket.text}`;
    state.recent = state.recent.filter((item) => {
      const itemKey = item.isBinary
        ? `bin:${(item.binaryBytes || []).join(',')}`
        : `txt:${item.text}`;
      return itemKey !== key;
    });
    state.recent.unshift({
      id: ticket.id,
      label: ticket.label,
      text: ticket.text,
      binaryBytes: ticket.binaryBytes || null,
      isBinary: Boolean(ticket.isBinary),
      byteLength: ticket.byteLength,
      method: ticket.method,
      isSample: Boolean(ticket.isSample),
      archived: false,
      archivedAt: null,
      createdAt: ticket.createdAt,
    });
    state.recent = state.recent.slice(0, MAX_RECENT);
    saveRecent();
    renderRecent();
    renderSettings();
  }

  function toggleArchiveTicket(id) {
    const item = state.recent.find((t) => t.id === id);
    if (!item) return;
    const prevArchived = Boolean(item.archived);
    item.archived = !prevArchived;
    item.archivedAt = item.archived ? Date.now() : null;

    if (state.currentTicket && state.currentTicket.id === id) {
      state.currentTicket.archived = item.archived;
      renderTicket();
    }

    saveRecent();
    renderRecent();
    renderSettings();

    showToast(
      item.archived ? `Archived "${item.label}"` : `Restored "${item.label}"`,
      () => {
        item.archived = prevArchived;
        item.archivedAt = prevArchived ? Date.now() : null;
        if (state.currentTicket && state.currentTicket.id === id) {
          state.currentTicket.archived = prevArchived;
          renderTicket();
        }
        saveRecent();
        renderRecent();
        renderSettings();
      }
    );
  }

  function deleteTicket(id) {
    const idx = state.recent.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const removed = state.recent[idx];
    const wasCurrent = state.currentTicket && state.currentTicket.id === id;

    state.recent.splice(idx, 1);
    if (wasCurrent) {
      const nextActive = state.recent.find((t) => !t.archived) || null;
      state.currentTicket = nextActive ? { ...nextActive } : null;
      renderTicket();
    }

    saveRecent();
    renderRecent();
    renderSettings();

    showToast(`Deleted "${removed.label}"`, () => {
      state.recent.splice(Math.min(idx, state.recent.length), 0, removed);
      if (wasCurrent) {
        state.currentTicket = { ...removed };
        renderTicket();
      }
      saveRecent();
      renderRecent();
      renderSettings();
    });
  }

  function archiveAllActive() {
    const activeItems = state.recent.filter((t) => !t.archived);
    if (!activeItems.length) {
      showToast('No active tickets to archive');
      return;
    }
    const prevIds = activeItems.map((t) => t.id);
    const now = Date.now();
    for (const item of activeItems) {
      item.archived = true;
      item.archivedAt = now;
    }
    if (state.currentTicket) {
      state.currentTicket.archived = true;
      renderTicket();
    }
    saveRecent();
    renderRecent();
    renderSettings();
    showToast(`Archived ${prevIds.length} ticket(s)`, () => {
      for (const item of state.recent) {
        if (prevIds.includes(item.id)) {
          item.archived = false;
          item.archivedAt = null;
        }
      }
      if (state.currentTicket && prevIds.includes(state.currentTicket.id)) {
        state.currentTicket.archived = false;
        renderTicket();
      }
      saveRecent();
      renderRecent();
      renderSettings();
    });
  }

  function clearArchived() {
    const count = state.recent.filter((t) => t.archived).length;
    if (!count) {
      showToast('Archive is already empty');
      return;
    }
    const backup = [...state.recent];
    state.recent = state.recent.filter((t) => !t.archived);
    if (state.currentTicket && state.currentTicket.archived) {
      const nextActive = state.recent.find((t) => !t.archived) || null;
      state.currentTicket = nextActive ? { ...nextActive } : null;
      renderTicket();
    }
    saveRecent();
    renderRecent();
    renderSettings();
    showToast(`Deleted ${count} archived ticket(s)`, () => {
      state.recent = backup;
      saveRecent();
      renderRecent();
      renderSettings();
    });
  }

  function resetDeleteAllButton() {
    state.deleteAllArmed = false;
    el.deleteAllLabel.textContent = 'Delete all saved data';
    el.deleteAllTag.textContent = 'Reset';
    el.deleteAllTag.classList.remove('is-armed');
  }

  function handleDeleteAllData() {
    if (!state.deleteAllArmed) {
      state.deleteAllArmed = true;
      el.deleteAllLabel.textContent = 'Tap again to confirm delete';
      el.deleteAllTag.textContent = 'Confirm';
      el.deleteAllTag.classList.add('is-armed');
      clearTimeout(state.deleteAllTimer);
      state.deleteAllTimer = setTimeout(resetDeleteAllButton, 4000);
      return;
    }
    clearTimeout(state.deleteAllTimer);
    resetDeleteAllButton();
    const backup = [...state.recent];
    state.recent = [];
    state.currentTicket = null;
    saveRecent();
    renderTicket();
    renderRecent();
    renderSettings();
    showToast('All tickets deleted', () => {
      state.recent = backup;
      saveRecent();
      renderRecent();
      renderSettings();
    });
  }

  // --- Row Rendering ---
  function createTicketRow(item, includeActions) {
    const wrap = document.createElement('div');
    wrap.className = 'activity-row-wrap';
    if (state.currentTicket && state.currentTicket.id === item.id) {
      wrap.classList.add('is-selected');
    }

    const mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'activity-row-main';

    const circle = document.createElement('span');
    circle.className = `row-circle ${item.archived ? 'circle-white' : 'circle-primary'}`;
    circle.innerHTML = item.archived
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"></polyline><rect x="1" y="3" width="22" height="5"></rect><line x1="10" y1="12" x2="14" y2="12"></line></svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect><path d="M14 14h7v7h-7z"></path></svg>`;

    const info = document.createElement('span');
    info.className = 'row-main';
    const title = document.createElement('span');
    title.className = 'row-title';
    title.textContent = item.label || 'Metro Ticket';
    const sub = document.createElement('span');
    sub.className = 'row-sub';
    sub.textContent = `${item.method || 'Scan'} · ${formatActivityTime(item.createdAt)}`;
    info.appendChild(title);
    info.appendChild(sub);

    const end = document.createElement('span');
    end.className = 'row-end';
    if (!includeActions) {
      const val = document.createElement('span');
      val.className = 'row-value primary-text';
      val.textContent = item.isSample ? 'Sample' : 'Ready';
      const bytes = document.createElement('span');
      bytes.className = 'row-delta';
      bytes.textContent = `${item.byteLength}B`;
      end.appendChild(val);
      end.appendChild(bytes);
    }

    mainBtn.appendChild(circle);
    mainBtn.appendChild(info);
    if (!includeActions) mainBtn.appendChild(end);
    mainBtn.addEventListener('click', () => {
      state.currentTicket = { ...item };
      renderTicket();
      setView('pass');
      showToast(`Opened "${item.label || 'Metro Ticket'}"`);
    });

    wrap.appendChild(mainBtn);

    if (includeActions) {
      const actions = document.createElement('div');
      actions.className = 'activity-row-actions';

      const archiveBtn = document.createElement('button');
      archiveBtn.type = 'button';
      archiveBtn.className = 'row-icon-btn';
      archiveBtn.title = item.archived ? 'Restore to active' : 'Archive ticket';
      archiveBtn.setAttribute('aria-label', archiveBtn.title);
      archiveBtn.innerHTML = item.archived
        ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>`
        : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"></polyline><rect x="1" y="3" width="22" height="5"></rect><line x1="10" y1="12" x2="14" y2="12"></line></svg>`;
      archiveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleArchiveTicket(item.id);
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'row-icon-btn';
      deleteBtn.title = 'Delete ticket';
      deleteBtn.setAttribute('aria-label', 'Delete ticket');
      deleteBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>`;
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteTicket(item.id);
      });

      actions.appendChild(archiveBtn);
      actions.appendChild(deleteBtn);
      wrap.appendChild(actions);
    }

    return wrap;
  }

  function renderRecent() {
    const activeItems = state.recent.filter((t) => !t.archived);
    const archivedItems = state.recent.filter((t) => t.archived);

    el.countActive.textContent = String(activeItems.length);
    el.countArchived.textContent = String(archivedItems.length);
    el.btnClearRecent.classList.toggle('hidden', activeItems.length === 0);

    el.activityList.innerHTML = '';
    if (!activeItems.length) {
      const placeholder = document.createElement('div');
      placeholder.className = 'activity-row-wrap';
      placeholder.innerHTML = `
        <button type="button" class="activity-row-main" id="btn-placeholder-scan">
          <span class="row-circle circle-primary" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"></path><path d="M17 3h2a2 2 0 0 1 2 2v2"></path><path d="M21 17v2a2 2 0 0 1-2 2h-2"></path><path d="M7 21H5a2 2 0 0 1-2-2v-2"></path><line x1="7" y1="12" x2="17" y2="12"></line></svg>
          </span>
          <span class="row-main">
            <span class="row-title">Scan folded paper ticket</span>
            <span class="row-sub">Auto-zoom &amp; shadow boost ready</span>
          </span>
          <span class="row-end">
            <span class="row-value primary-text">Ready</span>
          </span>
        </button>
      `;
      placeholder.querySelector('#btn-placeholder-scan').addEventListener('click', () => {
        setView('scan');
        startCamera();
      });
      el.activityList.appendChild(placeholder);
    } else {
      for (const item of activeItems.slice(0, 2)) {
        el.activityList.appendChild(createTicketRow(item, true));
      }
    }

    // History panel list based on Active / Archived tab
    el.historyTabActive.classList.toggle('active', state.historyTab === 'active');
    el.historyTabActive.setAttribute('aria-selected', String(state.historyTab === 'active'));
    el.historyTabArchived.classList.toggle('active', state.historyTab === 'archived');
    el.historyTabArchived.setAttribute('aria-selected', String(state.historyTab === 'archived'));
    el.btnHistoryClear.textContent = state.historyTab === 'archived' ? 'Clear' : 'Archive all';

    const listItems = state.historyTab === 'archived' ? archivedItems : activeItems;
    el.historyFullList.innerHTML = '';
    if (!listItems.length) {
      const empty = document.createElement('div');
      empty.className = 'history-empty';
      empty.textContent =
        state.historyTab === 'archived'
          ? 'No archived tickets yet.'
          : 'No active tickets yet. Scan a paper ticket or try a sample.';
      el.historyFullList.appendChild(empty);
    } else {
      for (const item of listItems) {
        el.historyFullList.appendChild(createTicketRow(item, true));
      }
    }
  }

  // --- View Switching ---
  function setView(view) {
    state.activeView = view;
    document.body.setAttribute('data-view', view);

    el.panelPass.classList.toggle('hidden', view !== 'pass');
    el.panelScan.classList.toggle('hidden', view !== 'scan');
    el.panelCreate.classList.toggle('hidden', view !== 'create');
    el.panelHistory.classList.toggle('hidden', view !== 'history');
    el.panelSettings.classList.toggle('hidden', view !== 'settings');

    const map = [
      [el.navPass, 'pass'],
      [el.navScan, 'scan'],
      [el.navHistory, 'history'],
      [el.navSettings, 'settings'],
    ];
    for (const [btn, name] of map) {
      const isActive = name === view;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    }

    if (view !== 'scan') stopCamera();
    if (view === 'pass') el.panelPass.classList.toggle('is-empty-mobile', !state.currentTicket);
    if (view === 'settings') renderSettings();
    if (view === 'history') renderRecent();

    document.body.classList.toggle('has-ticket', Boolean(state.currentTicket));
    try {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch {
      window.scrollTo(0, 0);
    }
  }

  function updateHero() {
    if (!state.currentTicket) {
      el.heroTitle.textContent = 'Ready to scan';
      el.heroSubtitle.textContent = navigator.onLine
        ? 'On-device · Works offline'
        : 'Offline mode active';
      return;
    }
    el.heroTitle.textContent = state.currentTicket.label || 'Metro Ticket';
    const tag = state.currentTicket.archived
      ? 'Archived'
      : state.currentTicket.isSample
      ? 'Sample pass'
      : 'Replicated';
    el.heroSubtitle.textContent = `${tag} · ${state.currentTicket.byteLength} bytes · Gate ready`;
  }

  // --- Camera Zoom, Focus & High-Reliability Scan Loop ---
  function applyZoom(zoom) {
    state.zoomLevel = zoom;
    document.querySelectorAll('.zoom-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.zoom) === zoom);
    });

    if (state.hasHardwareZoom && state.videoTrack) {
      state.videoTrack.applyConstraints({ advanced: [{ zoom }] }).catch(() => {
        el.video.style.transform = zoom > 1 ? `scale(${zoom})` : '';
      });
      el.video.style.transform = '';
    } else {
      el.video.style.transform = zoom > 1 ? `scale(${zoom})` : '';
    }
  }

  function drawDetectionHighlight(location, vw, vh) {
    if (!location || !vw || !vh) return;
    const canvas = el.detectCanvas;
    const rect = el.dropzone.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width));
    canvas.height = Math.max(1, Math.round(rect.height));
    canvas.classList.remove('hidden');

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Compute object-fit: cover mapping from video coordinates to viewfinder
    const scale = Math.max(canvas.width / vw, canvas.height / vh);
    const offsetX = (canvas.width - vw * scale) / 2;
    const offsetY = (canvas.height - vh * scale) / 2;

    const mapPt = (p) => ({
      x: p.x * scale + offsetX,
      y: p.y * scale + offsetY,
    });

    const pts = [
      location.topLeftCorner,
      location.topRightCorner,
      location.bottomRightCorner,
      location.bottomLeftCorner,
    ];
    if (pts.some((p) => !p)) return;

    ctx.beginPath();
    const p0 = mapPt(pts[0]);
    ctx.moveTo(p0.x, p0.y);
    for (let i = 1; i < 4; i++) {
      const pi = mapPt(pts[i]);
      ctx.lineTo(pi.x, pi.y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(249, 74, 30, 0.18)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#F94A1E';
    ctx.stroke();
  }

  async function startCamera() {
    setStatus('', '');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('Camera unavailable here. Tap "Snap photo" or "Choose photo".', 'error');
      return;
    }

    stopCamera();
    state.creaseBoost = Boolean(state.settings.creaseDefault);
    state.zoomLevel = 1;
    state.frameTick = 0;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: state.facingMode },
          width: { ideal: 1920, min: 640 },
          height: { ideal: 1080, min: 480 },
        },
      });
      state.stream = stream;
      state.videoTrack = stream.getVideoTracks()[0] || null;
      el.video.setAttribute('playsinline', '');
      el.video.setAttribute('webkit-playsinline', '');
      el.video.srcObject = stream;
      await el.video.play();

      state.hasHardwareZoom = false;
      if (state.videoTrack && typeof state.videoTrack.getCapabilities === 'function') {
        const caps = state.videoTrack.getCapabilities();
        el.btnTorch.classList.toggle('hidden', !caps.torch);
        if (caps.zoom && caps.zoom.max >= 2) {
          state.hasHardwareZoom = true;
        }
        if (caps.focusMode && Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
          state.videoTrack.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        }
      } else {
        el.btnTorch.classList.add('hidden');
      }

      state.scanning = true;
      state.torchOn = false;
      el.detectCanvas.classList.add('hidden');
      applyZoom(1);
      updateCameraUI();

      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        el.btnFlipCam.classList.toggle('hidden', videoInputs.length < 2);
      } catch {
        el.btnFlipCam.classList.add('hidden');
      }

      clearTimeout(state.hintTimer);
      el.overlayHint.textContent = state.creaseBoost
        ? 'Boost on · Hold 15–20 cm back'
        : 'Align QR inside frame · Tap to focus';
      state.hintTimer = setTimeout(() => {
        if (state.scanning) {
          el.overlayHint.textContent = 'Move slightly back (15–20 cm) · Try 2× or Snap';
        }
      }, 3600);

      scheduleScanLoop();
    } catch (err) {
      const msg =
        err && err.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access or tap "Snap photo".'
          : 'Could not open live camera. Tap "Snap photo" to scan directly.';
      setStatus(msg, 'error');
      stopCamera();
    }
  }

  function stopCamera() {
    state.scanning = false;
    clearTimeout(state.scanTimer);
    clearTimeout(state.hintTimer);
    state.scanTimer = null;
    if (state.stream) {
      for (const track of state.stream.getTracks()) track.stop();
      state.stream = null;
      state.videoTrack = null;
    }
    el.video.srcObject = null;
    el.video.style.transform = '';
    el.detectCanvas.classList.add('hidden');
    state.torchOn = false;
    el.btnTorch.setAttribute('aria-pressed', 'false');
    updateCameraUI();
  }

  function updateCameraUI() {
    const live = state.scanning;
    el.dropzone.classList.toggle('is-idle', !live);
    el.scannerIdle.classList.toggle('hidden', live);
    el.scannerOverlay.classList.toggle('hidden', !live);
    el.zoomBar.classList.toggle('hidden', !live);
    el.cameraControls.classList.toggle('hidden', !live);
    el.video.classList.toggle('hidden', !live || state.creaseBoost);
    el.previewCanvas.classList.toggle('hidden', !live || !state.creaseBoost);
    el.btnCreaseBoost.setAttribute('aria-pressed', String(state.creaseBoost));
  }

  function scheduleScanLoop() {
    if (!state.scanning) return;
    state.scanTimer = setTimeout(async () => {
      if (!state.scanning) return;
      if (!state.busyFrame && el.video.readyState >= 2) {
        state.busyFrame = true;
        try {
          const softwareZoom = state.hasHardwareZoom ? 1 : state.zoomLevel;
          const result = await window.QRScannerEngine.scanVideoFrame(
            el.video,
            workCanvas,
            {
              tick: state.frameTick++,
              boost: state.creaseBoost,
              zoom: softwareZoom,
              previewCanvas: state.creaseBoost ? el.previewCanvas : null,
            }
          );
          if (result && state.scanning) {
            state.scanning = false;
            clearTimeout(state.hintTimer);
            el.overlayHint.textContent = `QR locked via ${result.method}`;
            if (!state.creaseBoost && result.location) {
              drawDetectionHighlight(result.location, el.video.videoWidth, el.video.videoHeight);
            }
            playScanFeedback();
            setTimeout(() => {
              stopCamera();
              handleScannedPayload(result, { skipFeedback: true });
            }, 170);
            return;
          }
        } catch {
          // Keep scanning smoothly
        } finally {
          state.busyFrame = false;
        }
      }
      scheduleScanLoop();
    }, 55);
  }

  function handleTapToFocus(e) {
    if (!state.scanning) return;
    if (e.target.closest('#camera-controls') || e.target.closest('#camera-zoom-bar')) return;
    const rect = el.dropzone.getBoundingClientRect();
    const rx = e.clientX - rect.left;
    const ry = e.clientY - rect.top;

    // Animated orange focus ring
    el.focusRing.style.left = `${rx}px`;
    el.focusRing.style.top = `${ry}px`;
    el.focusRing.classList.remove('hidden');
    void el.focusRing.offsetWidth;
    el.focusRing.classList.remove('hidden');

    if (state.videoTrack && typeof state.videoTrack.applyConstraints === 'function') {
      const nx = Math.max(0, Math.min(1, rx / rect.width));
      const ny = Math.max(0, Math.min(1, ry / rect.height));
      state.videoTrack
        .applyConstraints({
          advanced: [{ focusMode: 'continuous', pointsOfInterest: [{ x: nx, y: ny }] }],
        })
        .catch(() => {
          state.videoTrack
            .applyConstraints({ advanced: [{ focusMode: 'single-shot' }] })
            .catch(() => {});
        });
    }
    el.overlayHint.textContent = 'Refocusing…';
    setTimeout(() => {
      if (state.scanning) el.overlayHint.textContent = 'Align QR inside frame';
    }, 900);
  }

  async function toggleTorch() {
    if (!state.videoTrack || typeof state.videoTrack.applyConstraints !== 'function') return;
    const next = !state.torchOn;
    try {
      await state.videoTrack.applyConstraints({ advanced: [{ torch: next }] });
      state.torchOn = next;
      el.btnTorch.setAttribute('aria-pressed', String(next));
    } catch {
      showToast('Flashlight unavailable');
    }
  }

  // --- Photo Decoding ---
  async function handleImageFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      setStatus('Please pick an image file (JPG, PNG, or WebP).', 'error');
      return;
    }
    stopCamera();
    setStatus('Reading ticket photo (multi-pass crease enhancement)…', 'working');
    try {
      const result = await window.QRScannerEngine.decodeFile(file);
      if (!result) {
        setStatus('No QR found. Flatten the ticket, avoid glare, and snap closer.', 'error');
        showToast('Could not read QR — try closer photo');
        return;
      }
      handleScannedPayload(result);
    } catch {
      setStatus('Could not read that image. Try another photo.', 'error');
    }
  }

  // --- Ticket Creation & QR Rendering ---
  function handleScannedPayload(result, options = {}) {
    if (!options.skipFeedback) playScanFeedback();
    const ticket = {
      id: `qr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      label: options.label || (options.isSample ? 'Sample Ticket' : 'Metro Ticket'),
      text: result.text || '',
      binaryBytes: result.binaryBytes || null,
      isBinary: Boolean(result.isBinary),
      byteLength: result.byteLength,
      version: result.version || null,
      method: result.method || 'Scan',
      isSample: Boolean(options.isSample),
      archived: false,
      archivedAt: null,
      createdAt: Date.now(),
    };

    state.currentTicket = ticket;
    state.qrSize = state.settings.defaultSize;
    state.ecl = state.settings.defaultEcl;
    syncSegmentedButtons();
    upsertRecent(ticket);
    renderTicket();
    setStatus(`Replicated via ${ticket.method} — ready for the gate.`, 'success');
    setView('pass');
    showToast(options.isSample ? 'Sample ticket replicated' : 'Digital QR ready');

    if (state.settings.autoGate && !options.isSample) {
      openGateMode();
    }
  }

  function getQRInput(ticket) {
    if (ticket.isBinary && Array.isArray(ticket.binaryBytes)) {
      return [{ data: new Uint8Array(ticket.binaryBytes), mode: 'byte' }];
    }
    return ticket.text;
  }

  async function renderTicket() {
    updateHero();
    const ticket = state.currentTicket;
    document.body.classList.toggle('has-ticket', Boolean(ticket));
    el.panelPass.classList.toggle('is-empty-mobile', !ticket);

    if (!ticket) {
      el.ticketEmpty.classList.remove('hidden');
      el.ticketActive.classList.add('hidden');
      return;
    }

    el.ticketEmpty.classList.add('hidden');
    el.ticketActive.classList.remove('hidden');
    el.ticketBadge.textContent = ticket.archived
      ? 'Archived'
      : ticket.isSample
      ? 'Sample'
      : 'Replicated';
    el.ticketLabelInput.value = ticket.label || 'Metro Ticket';
    el.btnArchiveCurrent.title = ticket.archived ? 'Restore ticket' : 'Archive ticket';
    el.btnArchiveCurrent.setAttribute('aria-label', el.btnArchiveCurrent.title);
    el.qrContainer.className = `qr-container size-${state.qrSize}`;

    const qrInput = getQRInput(ticket);
    const options = {
      errorCorrectionLevel: state.ecl,
      margin: 4,
      color: { dark: '#000000', light: '#FFFFFF' },
      type: 'svg',
    };

    try {
      const svgString = await window.QRCodeLib.toString(qrInput, options);
      el.qrContainer.innerHTML = svgString;
      if (!el.gateOverlay.classList.contains('hidden')) {
        el.gateQrContainer.innerHTML = svgString;
        applyGateQrSize();
      }

      const created = window.QRCodeLib.create(qrInput, { errorCorrectionLevel: state.ecl });
      ticket.version = created.version;
      el.densityWarning.classList.toggle('hidden', created.version < 10);

      el.metaFormat.textContent = detectFormat(ticket);
      el.metaBytes.textContent = `${ticket.byteLength} bytes`;
      el.metaVersion.textContent = `v${created.version} (${created.modules.size}×${created.modules.size})`;
      el.metaMethod.textContent = ticket.method;
      el.payloadRaw.textContent = ticket.isBinary
        ? (ticket.binaryBytes || []).map((b) => b.toString(16).padStart(2, '0')).join(' ')
        : ticket.text;
    } catch {
      if (state.ecl !== 'L') {
        state.ecl = 'L';
        syncSegmentedButtons();
        showToast('Switched to L correction for large payload');
        renderTicket();
        return;
      }
      el.qrContainer.innerHTML = '';
      setStatus('Data is too large for a standard QR code.', 'error');
    }

    renderRecent();
  }

  function syncSegmentedButtons() {
    document.querySelectorAll('[data-size]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.size === state.qrSize);
    });
    document.querySelectorAll('[data-ecl]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.ecl === state.ecl);
    });
    document.querySelectorAll('[data-gate-size]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.gateSize) === state.gateSize);
    });
  }

  function applyGateQrSize() {
    const svg = el.gateQrContainer.querySelector('svg');
    if (svg) svg.style.width = `min(88vw, ${state.gateSize}px)`;
  }

  // --- Gate Mode & Wake Lock ---
  async function requestWakeLock() {
    if (!('wakeLock' in navigator)) {
      el.gateWakeLock.textContent = 'Keep screen unlocked at gate';
      return;
    }
    try {
      state.wakeLock = await navigator.wakeLock.request('screen');
      el.gateWakeLock.textContent = 'Screen kept awake';
      state.wakeLock.addEventListener('release', () => { state.wakeLock = null; });
    } catch {
      el.gateWakeLock.textContent = 'Gate mode ready';
    }
  }

  async function releaseWakeLock() {
    if (state.wakeLock) {
      try { await state.wakeLock.release(); } catch { /* ignore */ }
      state.wakeLock = null;
    }
  }

  function openGateMode() {
    if (!state.currentTicket) {
      setView('scan');
      startCamera();
      showToast('Scan a ticket first');
      return;
    }
    el.gateLabel.textContent = state.currentTicket.label || 'Metro Ticket';
    el.gateQrContainer.innerHTML = el.qrContainer.innerHTML;
    applyGateQrSize();
    el.gateOverlay.classList.remove('hidden');
    requestWakeLock();
  }

  function closeGateMode() {
    el.gateOverlay.classList.add('hidden');
    releaseWakeLock();
  }

  // --- Export & Copy ---
  async function downloadPng() {
    if (!state.currentTicket) return;
    try {
      const dataUrl = await window.QRCodeLib.toDataURL(getQRInput(state.currentTicket), {
        errorCorrectionLevel: state.ecl,
        margin: 4,
        width: 1024,
        color: { dark: '#000000', light: '#FFFFFF' },
      });
      const safeName = (state.currentTicket.label || 'metro-ticket')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const fileName = `reqr-${safeName || 'ticket'}.png`;

      if (navigator.canShare && navigator.share) {
        try {
          const blob = await (await fetch(dataUrl)).blob();
          const file = new File([blob], fileName, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: state.currentTicket.label || 'Metro Ticket QR',
            });
            showToast('Shared QR image');
            return;
          }
        } catch (shareErr) {
          if (shareErr && shareErr.name === 'AbortError') return;
        }
      }

      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('Saved PNG');
    } catch {
      showToast('Could not save PNG');
    }
  }

  async function copyPayload() {
    if (!state.currentTicket) return;
    const text = state.currentTicket.isBinary
      ? (state.currentTicket.binaryBytes || []).map((b) => b.toString(16).padStart(2, '0')).join(' ')
      : state.currentTicket.text;
    try {
      await navigator.clipboard.writeText(text);
      el.copyLabel.textContent = 'Copied';
      showToast('Copied ticket data');
      setTimeout(() => { el.copyLabel.textContent = 'Copy'; }, 1600);
    } catch {
      showToast('Clipboard unavailable');
    }
  }

  // --- Sample Ticket Demo ---
  async function runSampleTicket() {
    stopCamera();
    setStatus('Scanning sample paper ticket…', 'working');
    const samplePayload = 'METRO-SAMPLE|NDLS-TO-HUDA|SJT|ADULT-1|20261230|REF-482910';
    try {
      const tempCanvas = document.createElement('canvas');
      await window.QRCodeLib.toCanvas(tempCanvas, samplePayload, {
        errorCorrectionLevel: 'M',
        margin: 4,
        width: 360,
        color: { dark: '#1f2937', light: '#e5e7eb' },
      });
      const decoded = await window.QRScannerEngine.decodeImageSource(
        tempCanvas,
        tempCanvas.width,
        tempCanvas.height
      );
      if (decoded) {
        handleScannedPayload(decoded, { isSample: true, label: 'Sample Ticket' });
      } else {
        handleScannedPayload(
          { text: samplePayload, isBinary: false, byteLength: byteCountOf(samplePayload), method: 'Sample' },
          { isSample: true, label: 'Sample Ticket' }
        );
      }
    } catch {
      setStatus('Could not generate sample ticket.', 'error');
    }
  }

  // --- Events ---
  function wireEvents() {
    el.toastUndo.addEventListener('click', () => {
      if (state.undoAction) {
        const fn = state.undoAction;
        state.undoAction = null;
        clearTimeout(state.toastTimer);
        el.toast.classList.add('hidden');
        fn();
      }
    });

    el.btnHomeLogo.addEventListener('click', () => setView('pass'));
    el.btnTopGate.addEventListener('click', openGateMode);
    el.btnOpenSettings.addEventListener('click', () => setView('settings'));
    el.dockQuickAction.addEventListener('click', openGateMode);

    el.btnHeroInfo.addEventListener('click', () => {
      showToast('Tickets stay on your device & work offline');
    });

    el.heroMetaBtn.addEventListener('click', () => {
      if (state.currentTicket) {
        setView('pass');
        el.payloadDetails.classList.remove('hidden');
        el.btnToggleDetails.setAttribute('aria-expanded', 'true');
        el.btnToggleDetails.textContent = 'Hide';
      } else {
        showToast('Ready for camera, photo, or offline use');
      }
    });

    // Quick Tiles
    el.tileScan.addEventListener('click', () => {
      setView('scan');
      startCamera();
    });
    el.tileGate.addEventListener('click', openGateMode);
    el.tileCreate.addEventListener('click', () => setView('create'));

    // Section Links & Tools
    el.btnViewAllRecent.addEventListener('click', () => {
      state.historyTab = 'active';
      setView('history');
    });
    el.btnClearRecent.addEventListener('click', archiveAllActive);
    el.btnDemo.addEventListener('click', runSampleTicket);
    el.btnScanDemo.addEventListener('click', runSampleTicket);
    el.btnEmptyDemo.addEventListener('click', runSampleTicket);
    el.btnEmptyScan.addEventListener('click', () => {
      setView('scan');
      startCamera();
    });
    el.btnRowManual.addEventListener('click', () => setView('create'));

    el.btnCloseScanPanel.addEventListener('click', () => setView('pass'));
    el.btnCloseCreatePanel.addEventListener('click', () => setView('pass'));
    el.btnCloseSettings.addEventListener('click', () => setView('pass'));

    // Current Ticket Archive & Delete
    el.btnArchiveCurrent.addEventListener('click', () => {
      if (state.currentTicket) toggleArchiveTicket(state.currentTicket.id);
    });
    el.btnDeleteCurrent.addEventListener('click', () => {
      if (state.currentTicket) deleteTicket(state.currentTicket.id);
    });

    // History Tabs
    el.historyTabActive.addEventListener('click', () => {
      state.historyTab = 'active';
      renderRecent();
    });
    el.historyTabArchived.addEventListener('click', () => {
      state.historyTab = 'archived';
      renderRecent();
    });
    el.btnHistoryClear.addEventListener('click', () => {
      if (state.historyTab === 'archived') clearArchived();
      else archiveAllActive();
    });

    // Bottom Dock
    el.navPass.addEventListener('click', () => setView('pass'));
    el.navScan.addEventListener('click', () => setView('scan'));
    el.navHistory.addEventListener('click', () => setView('history'));
    el.navSettings.addEventListener('click', () => setView('settings'));

    // Settings Toggles & Controls
    el.toggleAutoGate.addEventListener('click', () => {
      state.settings.autoGate = !state.settings.autoGate;
      saveSettings();
    });
    el.toggleCreaseDefault.addEventListener('click', () => {
      state.settings.creaseDefault = !state.settings.creaseDefault;
      saveSettings();
    });
    el.toggleSound.addEventListener('click', () => {
      state.settings.soundEnabled = !state.settings.soundEnabled;
      saveSettings();
    });
    el.toggleHaptics.addEventListener('click', () => {
      state.settings.hapticsEnabled = !state.settings.hapticsEnabled;
      saveSettings();
    });

    document.querySelectorAll('[data-default-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.settings.defaultSize = btn.dataset.defaultSize;
        state.qrSize = state.settings.defaultSize;
        syncSegmentedButtons();
        saveSettings();
        if (state.currentTicket) el.qrContainer.className = `qr-container size-${state.qrSize}`;
      });
    });

    document.querySelectorAll('[data-default-ecl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.settings.defaultEcl = btn.dataset.defaultEcl;
        state.ecl = state.settings.defaultEcl;
        syncSegmentedButtons();
        saveSettings();
        if (state.currentTicket) renderTicket();
      });
    });

    document.querySelectorAll('[data-auto-archive]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.settings.autoArchiveHours = Number(btn.dataset.autoArchive);
        saveSettings();
        runAutoArchive();
        renderRecent();
        renderSettings();
      });
    });

    el.btnArchiveAllActive.addEventListener('click', archiveAllActive);
    el.btnClearArchived.addEventListener('click', clearArchived);
    el.btnDeleteAllData.addEventListener('click', handleDeleteAllData);

    // Camera Controls
    el.btnStartCam.addEventListener('click', startCamera);
    el.btnStopCam.addEventListener('click', () => {
      stopCamera();
      setStatus('', '');
    });
    el.dropzone.addEventListener('click', handleTapToFocus);
    document.querySelectorAll('.zoom-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        applyZoom(Number(btn.dataset.zoom));
      });
    });
    el.btnCreaseBoost.addEventListener('click', (e) => {
      e.stopPropagation();
      state.creaseBoost = !state.creaseBoost;
      updateCameraUI();
      el.overlayHint.textContent = state.creaseBoost
        ? 'Boost on · Fold shadows cleared'
        : 'Align QR inside frame · Tap to focus';
      showToast(state.creaseBoost ? 'Boost on' : 'Boost off');
    });
    el.btnTorch.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleTorch();
    });
    el.btnFlipCam.addEventListener('click', (e) => {
      e.stopPropagation();
      state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
      startCamera();
    });

    // Gallery Upload & Native Camera Capture
    el.fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImageFile(file);
      e.target.value = '';
    });
    el.captureInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImageFile(file);
      e.target.value = '';
    });

    el.dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      el.dropzone.classList.add('is-dragover');
    });
    el.dropzone.addEventListener('dragleave', () => {
      el.dropzone.classList.remove('is-dragover');
    });
    el.dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      el.dropzone.classList.remove('is-dragover');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleImageFile(file);
    });

    window.addEventListener('paste', (e) => {
      if (
        document.activeElement === el.manualPayload ||
        document.activeElement === el.manualLabel ||
        document.activeElement === el.ticketLabelInput
      ) {
        return;
      }
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) handleImageFile(file);
          break;
        }
      }
    });

    // Manual Create
    el.manualPayload.addEventListener('input', () => {
      el.manualByteCount.textContent = `${byteCountOf(el.manualPayload.value)} bytes`;
    });
    el.btnPaste.addEventListener('click', async () => {
      try {
        const text = await navigator.clipboard.readText();
        el.manualPayload.value = text;
        el.manualByteCount.textContent = `${byteCountOf(text)} bytes`;
      } catch {
        showToast('Clipboard unavailable');
      }
    });
    el.formManual.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = el.manualPayload.value;
      if (!text.trim()) {
        setStatus('Enter or paste ticket text first.', 'error');
        el.manualPayload.focus();
        return;
      }
      handleScannedPayload(
        { text, binaryBytes: null, isBinary: false, byteLength: byteCountOf(text), method: 'Manual' },
        { label: el.manualLabel.value.trim() || 'Digital Ticket' }
      );
      el.manualLabel.value = '';
    });

    // Pass Label & Chips
    el.ticketLabelInput.addEventListener('input', () => {
      if (!state.currentTicket) return;
      state.currentTicket.label = el.ticketLabelInput.value.trim() || 'Metro Ticket';
      updateHero();
      const match = state.recent.find((r) => r.id === state.currentTicket.id);
      if (match) {
        match.label = state.currentTicket.label;
        saveRecent();
        renderRecent();
      }
    });

    document.querySelectorAll('.label-chip[data-label]').forEach((chip) => {
      chip.addEventListener('click', () => {
        if (!state.currentTicket) return;
        const label = chip.dataset.label;
        state.currentTicket.label = label;
        el.ticketLabelInput.value = label;
        updateHero();
        const match = state.recent.find((r) => r.id === state.currentTicket.id);
        if (match) {
          match.label = label;
          saveRecent();
          renderRecent();
        }
        showToast(`Labeled "${label}"`);
      });
    });

    el.btnNewScan.addEventListener('click', () => {
      setView('scan');
      startCamera();
    });

    // Size & Error Correction
    document.querySelectorAll('[data-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.qrSize = btn.dataset.size;
        syncSegmentedButtons();
        if (state.currentTicket) el.qrContainer.className = `qr-container size-${state.qrSize}`;
      });
    });
    document.querySelectorAll('[data-ecl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.ecl = btn.dataset.ecl;
        syncSegmentedButtons();
        if (state.currentTicket) renderTicket();
      });
    });

    // Gate Mode
    el.btnOpenFullscreen.addEventListener('click', openGateMode);
    el.btnGateMode.addEventListener('click', openGateMode);
    el.btnCloseGate.addEventListener('click', closeGateMode);
    document.querySelectorAll('[data-gate-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.gateSize = Number(btn.dataset.gateSize);
        syncSegmentedButtons();
        applyGateQrSize();
      });
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !el.gateOverlay.classList.contains('hidden')) {
        closeGateMode();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !el.gateOverlay.classList.contains('hidden')) {
        requestWakeLock();
      }
    });

    // Utilities
    el.btnDownloadPng.addEventListener('click', downloadPng);
    el.btnCopyPayload.addEventListener('click', copyPayload);
    el.btnToggleDetails.addEventListener('click', () => {
      const open = el.payloadDetails.classList.toggle('hidden') === false;
      el.btnToggleDetails.setAttribute('aria-expanded', String(open));
      el.btnToggleDetails.textContent = open ? 'Hide' : 'Inspect';
    });

    window.addEventListener('online', updateHero);
    window.addEventListener('offline', updateHero);
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      });
    }
  }

  function init() {
    state.settings = loadSettings();
    state.qrSize = state.settings.defaultSize;
    state.ecl = state.settings.defaultEcl;
    state.recent = loadRecent();
    runAutoArchive();

    setView('pass');
    syncSegmentedButtons();
    renderSettings();
    renderTicket();
    renderRecent();
    wireEvents();
    registerServiceWorker();
  }

  init();
})();
