/**
 * QR Replicate — Application Controller
 * Minimalist transit-pass UI replicating folded paper metro ticket QR codes verbatim.
 */
(function () {
  const STORAGE_KEY = 'qr_replicate_recent_v1';
  const MAX_RECENT = 10;

  const state = {
    currentTicket: null,
    activeView: 'pass', // pass | scan | history | create
    qrSize: 'standard',
    ecl: 'M',
    gateSize: 300,
    creaseBoost: false,
    soundEnabled: true,
    facingMode: 'environment',
    stream: null,
    videoTrack: null,
    torchOn: false,
    scanning: false,
    rafId: null,
    busyFrame: false,
    frameTick: 0,
    wakeLock: null,
    recent: [],
    toastTimer: null,
  };

  const el = {
    btnHomeLogo: document.getElementById('btn-home-logo'),
    btnTopGate: document.getElementById('btn-top-gate'),
    btnSound: document.getElementById('btn-sound-toggle'),
    iconSoundOn: document.getElementById('icon-sound-on'),
    iconSoundOff: document.getElementById('icon-sound-off'),

    btnHeroInfo: document.getElementById('btn-hero-info'),
    heroTitle: document.getElementById('hero-title'),
    heroMetaBtn: document.getElementById('hero-meta-btn'),
    heroSubtitle: document.getElementById('hero-subtitle'),

    tileScan: document.getElementById('tile-scan'),
    tileGate: document.getElementById('tile-gate'),
    tileCreate: document.getElementById('tile-create'),
    fileInput: document.getElementById('file-ticket-input'),
    scanStatus: document.getElementById('scan-status'),

    btnViewAllRecent: document.getElementById('btn-view-all-recent'),
    activityList: document.getElementById('activity-list'),
    btnClearRecent: document.getElementById('btn-clear-recent'),

    btnDemo: document.getElementById('btn-demo-ticket'),
    btnRowBoostUpload: document.getElementById('btn-row-boost-upload'),
    btnRowManual: document.getElementById('btn-row-manual'),

    panelPass: document.getElementById('panel-pass'),
    panelScan: document.getElementById('panel-scan'),
    panelCreate: document.getElementById('panel-create'),
    panelHistory: document.getElementById('panel-history'),

    btnCloseScanPanel: document.getElementById('btn-close-scan-panel'),
    btnCloseCreatePanel: document.getElementById('btn-close-create-panel'),
    btnHistoryClear: document.getElementById('btn-history-clear'),
    historyFullList: document.getElementById('history-full-list'),

    ticketEmpty: document.getElementById('ticket-empty'),
    ticketActive: document.getElementById('ticket-active'),
    btnEmptyScan: document.getElementById('btn-empty-scan'),
    btnEmptyDemo: document.getElementById('btn-empty-demo'),
    ticketBadge: document.getElementById('ticket-badge'),
    ticketLabelInput: document.getElementById('ticket-label-input'),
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
    scannerIdle: document.getElementById('scanner-idle'),
    scannerOverlay: document.getElementById('scanner-overlay'),
    overlayHint: document.getElementById('overlay-hint'),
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

    navPass: document.getElementById('nav-pass'),
    navScan: document.getElementById('nav-scan'),
    navHistory: document.getElementById('nav-history'),
    navCreate: document.getElementById('nav-create'),
    dockQuickAction: document.getElementById('dock-quick-action'),

    gateOverlay: document.getElementById('gate-overlay'),
    gateLabel: document.getElementById('gate-label'),
    gateWakeLock: document.getElementById('gate-wakelock'),
    gateQrContainer: document.getElementById('gate-qr-container'),
    btnCloseGate: document.getElementById('btn-close-gate'),

    toast: document.getElementById('toast'),
  };

  const workCanvas = document.createElement('canvas');

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.remove('hidden');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 2200);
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
    if (d.toDateString() === now.toDateString()) {
      return `Today ${hh}:${mm}`;
    }
    const diffDays = Math.floor((now - d) / 86400000);
    if (diffDays <= 1) return `Yesterday ${hh}:${mm}`;
    return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${hh}:${mm}`;
  }

  function playScanFeedback() {
    if (navigator.vibrate) {
      try {
        navigator.vibrate([45]);
      } catch {
        // Ignore
      }
    }
    if (!state.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1560, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // Ignore
    }
  }

  // --- Persistence ---
  function loadRecent() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT) : [];
    } catch {
      return [];
    }
  }

  function saveRecent() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.recent.slice(0, MAX_RECENT)));
    } catch {
      // Ignore
    }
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
      createdAt: ticket.createdAt,
    });
    state.recent = state.recent.slice(0, MAX_RECENT);
    saveRecent();
    renderRecent();
  }

  function createActivityRow(item) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'activity-row';
    if (state.currentTicket && state.currentTicket.id === item.id) {
      btn.classList.add('is-selected');
    }

    const circle = document.createElement('span');
    circle.className = `row-circle ${item.isSample ? 'circle-white' : 'circle-emerald'}`;
    circle.innerHTML = item.isSample
      ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>`
      : `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><polyline points="19 12 12 19 5 12"></polyline></svg>`;

    const main = document.createElement('span');
    main.className = 'row-main';

    const title = document.createElement('span');
    title.className = 'row-title';
    title.textContent = item.label || 'Metro Ticket';

    const sub = document.createElement('span');
    sub.className = 'row-sub';
    sub.textContent = `${item.method || 'Scanned'} · ${formatActivityTime(item.createdAt)}`;

    main.appendChild(title);
    main.appendChild(sub);

    const end = document.createElement('span');
    end.className = 'row-end';
    const val = document.createElement('span');
    val.className = `row-value ${item.isSample ? '' : 'positive'}`;
    val.textContent = item.isSample ? 'Sample' : 'Ready';
    const bytes = document.createElement('span');
    bytes.className = 'row-delta';
    bytes.textContent = `${item.byteLength}B`;
    end.appendChild(val);
    end.appendChild(bytes);

    btn.appendChild(circle);
    btn.appendChild(main);
    btn.appendChild(end);

    btn.addEventListener('click', () => {
      state.currentTicket = { ...item };
      renderTicket();
      setView('pass');
      showToast(`Opened "${item.label || 'Metro Ticket'}"`);
    });

    return btn;
  }

  function renderRecent() {
    el.activityList.innerHTML = '';
    el.historyFullList.innerHTML = '';
    el.btnClearRecent.classList.toggle('hidden', state.recent.length === 0);

    if (!state.recent.length) {
      // Friendly placeholder rows matching the crisp Activity style
      const placeholder1 = document.createElement('button');
      placeholder1.type = 'button';
      placeholder1.className = 'activity-row';
      placeholder1.innerHTML = `
        <span class="row-circle circle-white" aria-hidden="true">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"></path><path d="M17 3h2a2 2 0 0 1 2 2v2"></path><path d="M21 17v2a2 2 0 0 1-2 2h-2"></path><path d="M7 21H5a2 2 0 0 1-2-2v-2"></path><line x1="7" y1="12" x2="17" y2="12"></line></svg>
        </span>
        <span class="row-main">
          <span class="row-title">Scan folded paper ticket</span>
          <span class="row-sub">Camera or gallery · Auto shadow fix</span>
        </span>
        <span class="row-end">
          <span class="row-value positive">Ready</span>
        </span>
      `;
      placeholder1.addEventListener('click', () => {
        setView('scan');
        startCamera();
      });
      el.activityList.appendChild(placeholder1);

      const emptyHistory = document.createElement('div');
      emptyHistory.className = 'history-empty';
      emptyHistory.textContent = 'No tickets saved on this device yet. Scan a paper ticket or try the sample pass.';
      el.historyFullList.appendChild(emptyHistory);
      return;
    }

    // Show latest 2 on the main overview (mirrors reference Activity section cleanly)
    const previewItems = state.recent.slice(0, 2);
    for (const item of previewItems) {
      el.activityList.appendChild(createActivityRow(item));
    }

    // Full list inside History view
    for (const item of state.recent) {
      el.historyFullList.appendChild(createActivityRow(item));
    }
  }

  // --- View Switching ---
  function setView(view) {
    state.activeView = view;
    document.body.setAttribute('data-view', view);

    // Desktop right-column panel swap
    el.panelPass.classList.toggle('hidden', view !== 'pass');
    el.panelScan.classList.toggle('hidden', view !== 'scan');
    el.panelCreate.classList.toggle('hidden', view !== 'create');
    el.panelHistory.classList.toggle('hidden', view !== 'history');

    // Bottom floating dock active states
    const map = [
      [el.navPass, 'pass'],
      [el.navScan, 'scan'],
      [el.navHistory, 'history'],
      [el.navCreate, 'create'],
    ];
    for (const [btn, name] of map) {
      const isActive = name === view;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    }

    if (view !== 'scan') {
      stopCamera();
    }

    if (view === 'pass') {
      el.panelPass.classList.toggle('is-empty-mobile', !state.currentTicket);
    }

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
    const tag = state.currentTicket.isSample ? 'Sample pass' : 'Replicated';
    el.heroSubtitle.textContent = `${tag} · ${state.currentTicket.byteLength} bytes · Gate ready`;
  }

  // --- Camera Controls ---
  async function startCamera() {
    setStatus('', '');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('Camera unavailable here. Tap "Upload" or paste ticket text.', 'error');
      return;
    }

    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: state.facingMode },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
      });
      state.stream = stream;
      state.videoTrack = stream.getVideoTracks()[0] || null;
      el.video.setAttribute('playsinline', '');
      el.video.setAttribute('webkit-playsinline', '');
      el.video.srcObject = stream;
      await el.video.play();

      // Request continuous focus when supported (helps close-up paper tickets on iPhone)
      if (state.videoTrack && typeof state.videoTrack.getCapabilities === 'function') {
        const caps = state.videoTrack.getCapabilities();
        el.btnTorch.classList.toggle('hidden', !caps.torch);
        if (caps.focusMode && Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
          state.videoTrack.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        }
      } else {
        el.btnTorch.classList.add('hidden');
      }

      state.scanning = true;
      state.torchOn = false;
      updateCameraUI();

      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        el.btnFlipCam.classList.toggle('hidden', videoInputs.length < 2);
      } catch {
        el.btnFlipCam.classList.add('hidden');
      }

      setStatus('Scanning… Hold the paper ticket flat inside the frame.', 'working');
      scheduleScanLoop();
    } catch (err) {
      const msg =
        err && err.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow access or upload a photo.'
          : 'Could not open camera. Try uploading a photo of the ticket.';
      setStatus(msg, 'error');
      stopCamera();
    }
  }

  function stopCamera() {
    state.scanning = false;
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    if (state.stream) {
      for (const track of state.stream.getTracks()) {
        track.stop();
      }
      state.stream = null;
      state.videoTrack = null;
    }
    el.video.srcObject = null;
    state.torchOn = false;
    el.btnTorch.setAttribute('aria-pressed', 'false');
    updateCameraUI();
  }

  function updateCameraUI() {
    const live = state.scanning;
    el.dropzone.classList.toggle('is-idle', !live);
    el.scannerIdle.classList.toggle('hidden', live);
    el.scannerOverlay.classList.toggle('hidden', !live);
    el.cameraControls.classList.toggle('hidden', !live);
    el.video.classList.toggle('hidden', !live || state.creaseBoost);
    el.previewCanvas.classList.toggle('hidden', !live || !state.creaseBoost);
    el.btnCreaseBoost.setAttribute('aria-pressed', String(state.creaseBoost));
    el.overlayHint.textContent = state.creaseBoost
      ? 'Crease Boost active — fold shadows cleared'
      : 'Align QR inside frame';
  }

  function scheduleScanLoop() {
    if (!state.scanning) return;
    state.rafId = requestAnimationFrame(async () => {
      if (!state.scanning) return;
      if (!state.busyFrame && el.video.readyState >= 2) {
        state.busyFrame = true;
        state.frameTick++;
        try {
          const useBoost = state.creaseBoost || state.frameTick % 3 === 0;
          const previewTarget = state.creaseBoost ? el.previewCanvas : null;
          const result = await window.QRScannerEngine.scanVideoFrame(
            el.video,
            workCanvas,
            useBoost,
            previewTarget
          );
          if (result && state.scanning) {
            stopCamera();
            handleScannedPayload(result);
            return;
          }
        } catch {
          // Keep scanning smoothly
        } finally {
          state.busyFrame = false;
        }
      }
      scheduleScanLoop();
    });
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
    setStatus('Reading ticket photo (running crease enhancement)…', 'working');
    try {
      const result = await window.QRScannerEngine.decodeFile(file);
      if (!result) {
        setStatus('Could not find a QR code. Flatten the paper, reduce glare, and crop closer.', 'error');
        return;
      }
      handleScannedPayload(result);
    } catch {
      setStatus('Could not read that image. Try another photo.', 'error');
    }
  }

  // --- Ticket Creation & QR Rendering ---
  function handleScannedPayload(result, options = {}) {
    playScanFeedback();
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
      createdAt: Date.now(),
    };

    state.currentTicket = ticket;
    upsertRecent(ticket);
    renderTicket();
    setStatus(`Replicated via ${ticket.method} — ready for the gate.`, 'success');
    setView('pass');
    showToast(options.isSample ? 'Sample ticket replicated' : 'Digital QR ready');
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
    el.ticketBadge.textContent = ticket.isSample ? 'Sample' : 'Replicated';
    el.ticketLabelInput.value = ticket.label || 'Metro Ticket';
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
      const fileName = `qr-replicate-${safeName || 'ticket'}.png`;

      // Prefer native iPhone Share Sheet (Save Image to Photos / AirDrop / WhatsApp)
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

  function clearRecent() {
    state.recent = [];
    saveRecent();
    renderRecent();
    showToast('Cleared saved tickets');
  }

  // --- Events ---
  function wireEvents() {
    el.btnHomeLogo.addEventListener('click', () => setView('pass'));
    el.btnTopGate.addEventListener('click', openGateMode);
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

    el.btnSound.addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      el.btnSound.setAttribute('aria-pressed', String(state.soundEnabled));
      el.iconSoundOn.classList.toggle('hidden', !state.soundEnabled);
      el.iconSoundOff.classList.toggle('hidden', state.soundEnabled);
      showToast(state.soundEnabled ? 'Scan chime on' : 'Scan chime muted');
    });

    // Quick Tiles
    el.tileScan.addEventListener('click', () => {
      setView('scan');
      startCamera();
    });
    el.tileGate.addEventListener('click', openGateMode);
    el.tileCreate.addEventListener('click', () => setView('create'));

    // Section Links & Tool Rows
    el.btnViewAllRecent.addEventListener('click', () => setView('history'));
    el.btnClearRecent.addEventListener('click', clearRecent);
    el.btnHistoryClear.addEventListener('click', clearRecent);
    el.btnDemo.addEventListener('click', runSampleTicket);
    el.btnScanDemo.addEventListener('click', runSampleTicket);
    el.btnEmptyDemo.addEventListener('click', runSampleTicket);
    el.btnEmptyScan.addEventListener('click', () => {
      setView('scan');
      startCamera();
    });
    el.btnRowBoostUpload.addEventListener('click', () => el.fileInput.click());
    el.btnRowManual.addEventListener('click', () => setView('create'));

    el.btnCloseScanPanel.addEventListener('click', () => setView('pass'));
    el.btnCloseCreatePanel.addEventListener('click', () => setView('pass'));

    // Bottom Dock Navigation
    el.navPass.addEventListener('click', () => setView('pass'));
    el.navScan.addEventListener('click', () => setView('scan'));
    el.navHistory.addEventListener('click', () => setView('history'));
    el.navCreate.addEventListener('click', () => setView('create'));

    // Camera Controls
    el.btnStartCam.addEventListener('click', startCamera);
    el.btnStopCam.addEventListener('click', () => {
      stopCamera();
      setStatus('', '');
    });
    el.btnCreaseBoost.addEventListener('click', () => {
      state.creaseBoost = !state.creaseBoost;
      updateCameraUI();
      showToast(state.creaseBoost ? 'Crease Boost on' : 'Crease Boost off');
    });
    el.btnTorch.addEventListener('click', toggleTorch);
    el.btnFlipCam.addEventListener('click', () => {
      state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
      startCamera();
    });

    // File Upload & Drag/Drop
    el.fileInput.addEventListener('change', (e) => {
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

    document.querySelectorAll('.label-chip').forEach((chip) => {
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
    state.recent = loadRecent();
    setView('pass');
    syncSegmentedButtons();
    renderTicket();
    renderRecent();
    wireEvents();
    registerServiceWorker();
  }

  init();
})();
