/**
 * ReQR — Ultra-Simple Metro Ticket QR Replicator
 * One calm flow: Scan -> Crisp Digital QR -> Full Screen Gate Mode.
 */
(function () {
  const TICKETS_KEY = 'qr_replicate_recent_v1';
  const SETTINGS_KEY = 'reqr_settings_v1';
  const MAX_TICKETS = 25;

  const state = {
    tickets: [],
    current: null,
    settings: { soundEnabled: true, autoGate: false },
    stream: null,
    videoTrack: null,
    scanning: false,
    scanTimer: null,
    hintTimer: null,
    busy: false,
    tick: 0,
    zoom: 1,
    hwZoom: false,
    torch: false,
    wakeLock: null,
    gateLarge: false,
    toastTimer: null,
    undoFn: null,
    clearArmed: false,
    clearTimer: null,
  };

  const el = {
    btnHome: document.getElementById('btn-home'),
    btnSettings: document.getElementById('btn-settings'),
    fileCapture: document.getElementById('file-capture'),
    fileGallery: document.getElementById('file-gallery'),

    viewHome: document.getElementById('view-home'),
    viewTicket: document.getElementById('view-ticket'),
    viewScan: document.getElementById('view-scan'),
    viewSettings: document.getElementById('view-settings'),

    btnScanMain: document.getElementById('btn-scan-main'),
    homeError: document.getElementById('home-error'),
    savedSection: document.getElementById('saved-section'),
    savedList: document.getElementById('saved-list'),
    btnSample: document.getElementById('btn-sample'),

    ticketTitle: document.getElementById('ticket-title'),
    btnQrTap: document.getElementById('btn-qr-tap'),
    qrSvg: document.getElementById('qr-svg'),
    btnFullscreen: document.getElementById('btn-fullscreen'),
    btnScanNext: document.getElementById('btn-scan-next'),
    btnTicketSave: document.getElementById('btn-ticket-save'),
    btnTicketArchive: document.getElementById('btn-ticket-archive'),
    archiveLabel: document.getElementById('archive-label'),
    btnTicketDelete: document.getElementById('btn-ticket-delete'),

    cameraBox: document.getElementById('camera-box'),
    video: document.getElementById('camera-video'),
    detectCanvas: document.getElementById('camera-detect'),
    focusRing: document.getElementById('focus-ring'),
    scanHint: document.getElementById('scan-hint'),
    btnTorch: document.getElementById('btn-cam-torch'),
    btnCamClose: document.getElementById('btn-cam-close'),

    btnSettingsDone: document.getElementById('btn-settings-done'),
    toggleSound: document.getElementById('toggle-sound'),
    toggleAutoFull: document.getElementById('toggle-auto-full'),
    archivedCount: document.getElementById('archived-count'),
    archivedList: document.getElementById('archived-list'),
    btnOpenPaste: document.getElementById('btn-open-paste'),
    formPaste: document.getElementById('form-paste'),
    pasteText: document.getElementById('paste-text'),
    pasteName: document.getElementById('paste-name'),
    btnClearAll: document.getElementById('btn-clear-all'),
    clearAllLabel: document.getElementById('clear-all-label'),
    clearAllTag: document.getElementById('clear-all-tag'),

    gateOverlay: document.getElementById('gate-overlay'),
    gateTitle: document.getElementById('gate-title'),
    gateQr: document.getElementById('gate-qr'),
    btnGateDone: document.getElementById('btn-gate-done'),
    btnGateSize: document.getElementById('btn-gate-size'),

    toast: document.getElementById('toast'),
    toastMsg: document.getElementById('toast-msg'),
    toastUndo: document.getElementById('toast-undo'),
  };

  const workCanvas = document.createElement('canvas');

  // --- Storage ---
  function loadTickets() {
    try {
      const parsed = JSON.parse(localStorage.getItem(TICKETS_KEY) || '[]');
      return Array.isArray(parsed)
        ? parsed.slice(0, MAX_TICKETS).map((t) => ({ ...t, archived: Boolean(t.archived) }))
        : [];
    } catch {
      return [];
    }
  }

  function saveTickets() {
    try {
      localStorage.setItem(TICKETS_KEY, JSON.stringify(state.tickets.slice(0, MAX_TICKETS)));
    } catch { /* ignore */ }
  }

  function loadSettings() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return {
        soundEnabled: parsed.soundEnabled !== false,
        autoGate: Boolean(parsed.autoGate),
      };
    } catch {
      return { soundEnabled: true, autoGate: false };
    }
  }

  function saveSettings() {
    try {
      const prev = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...prev, ...state.settings }));
    } catch { /* ignore */ }
  }

  // --- Helpers ---
  function showView(name) {
    if (name !== 'scan') stopCamera();
    el.viewHome.classList.toggle('hidden', name !== 'home');
    el.viewTicket.classList.toggle('hidden', name !== 'ticket');
    el.viewScan.classList.toggle('hidden', name !== 'scan');
    el.viewSettings.classList.toggle('hidden', name !== 'settings');
    el.homeError.classList.add('hidden');
    if (name === 'settings') renderSettings();
    if (name === 'home') renderHomeList();
    window.scrollTo(0, 0);
  }

  function toast(msg, undoFn) {
    el.toastMsg.textContent = msg;
    state.undoFn = typeof undoFn === 'function' ? undoFn : null;
    el.toastUndo.classList.toggle('hidden', !state.undoFn);
    el.toast.classList.remove('hidden');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(
      () => {
        el.toast.classList.add('hidden');
        state.undoFn = null;
      },
      state.undoFn ? 4000 : 2100
    );
  }

  function showHomeError(msg) {
    el.homeError.textContent = msg;
    el.homeError.classList.remove('hidden');
  }

  function beep() {
    if (navigator.vibrate) {
      try { navigator.vibrate([40]); } catch { /* ignore */ }
    }
    if (!state.settings.soundEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1580, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch { /* ignore */ }
  }

  function formatTime(ts) {
    const d = new Date(ts || Date.now());
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return d.toDateString() === new Date().toDateString()
      ? `Today ${hh}:${mm}`
      : `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${hh}:${mm}`;
  }

  function qrInput(ticket) {
    if (ticket.isBinary && Array.isArray(ticket.binaryBytes)) {
      return [{ data: new Uint8Array(ticket.binaryBytes), mode: 'byte' }];
    }
    return ticket.text;
  }

  // --- Ticket Actions ---
  async function renderTicket() {
    const t = state.current;
    if (!t) {
      showView('home');
      return;
    }

    el.ticketTitle.value = t.label || 'Metro Ticket';
    el.archiveLabel.textContent = t.archived ? 'Restore' : 'Archive';

    const opts = {
      errorCorrectionLevel: 'M',
      margin: 4,
      color: { dark: '#000000', light: '#FFFFFF' },
      type: 'svg',
    };

    try {
      const svg = await window.QRCodeLib.toString(qrInput(t), opts);
      el.qrSvg.innerHTML = svg;
      if (!el.gateOverlay.classList.contains('hidden')) {
        el.gateQr.innerHTML = svg;
        applyGateSize();
      }
    } catch {
      try {
        const svg = await window.QRCodeLib.toString(qrInput(t), { ...opts, errorCorrectionLevel: 'L' });
        el.qrSvg.innerHTML = svg;
      } catch {
        el.qrSvg.innerHTML = '';
        toast('Ticket data is too large for QR');
      }
    }
  }

  function openTicket(ticket, opts = {}) {
    state.current = ticket;
    renderTicket();
    showView('ticket');
    if (opts.openGate && !opts.isSample) {
      openGate();
    }
  }

  function saveScanned(result, meta = {}) {
    if (!meta.silent) beep();
    const ticket = {
      id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: meta.label || (meta.isSample ? 'Sample Ticket' : 'Metro Ticket'),
      text: result.text || '',
      binaryBytes: result.binaryBytes || null,
      isBinary: Boolean(result.isBinary),
      byteLength: result.byteLength || new TextEncoder().encode(result.text || '').length,
      method: result.method || 'Scan',
      isSample: Boolean(meta.isSample),
      archived: false,
      createdAt: Date.now(),
    };

    const key = ticket.isBinary ? `b:${(ticket.binaryBytes || []).join(',')}` : `t:${ticket.text}`;
    state.tickets = state.tickets.filter((item) => {
      const ik = item.isBinary ? `b:${(item.binaryBytes || []).join(',')}` : `t:${item.text}`;
      return ik !== key;
    });
    state.tickets.unshift(ticket);
    state.tickets = state.tickets.slice(0, MAX_TICKETS);
    saveTickets();
    openTicket(ticket, { openGate: state.settings.autoGate, isSample: meta.isSample });
    toast(meta.isSample ? 'Sample ticket ready' : 'QR ready');
  }

  function archiveOrRestore(id) {
    const item = state.tickets.find((t) => t.id === id);
    if (!item) return;
    const prev = Boolean(item.archived);
    item.archived = !prev;
    saveTickets();

    if (state.current && state.current.id === id) {
      state.current.archived = item.archived;
      if (item.archived && !el.viewTicket.classList.contains('hidden')) {
        showView('home');
      } else {
        renderTicket();
      }
    }
    renderHomeList();
    renderSettings();

    toast(item.archived ? 'Archived' : 'Restored', () => {
      item.archived = prev;
      saveTickets();
      if (state.current && state.current.id === id) state.current.archived = prev;
      renderHomeList();
      renderSettings();
    });
  }

  function removeTicket(id) {
    const idx = state.tickets.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const removed = state.tickets[idx];
    const wasCurrent = state.current && state.current.id === id;
    state.tickets.splice(idx, 1);
    saveTickets();

    if (wasCurrent) {
      state.current = null;
      if (!el.viewTicket.classList.contains('hidden')) showView('home');
    }
    renderHomeList();
    renderSettings();

    toast('Deleted', () => {
      state.tickets.splice(Math.min(idx, state.tickets.length), 0, removed);
      saveTickets();
      renderHomeList();
      renderSettings();
    });
  }

  function renderHomeList() {
    const active = state.tickets.filter((t) => !t.archived);
    el.savedSection.classList.toggle('hidden', active.length === 0);
    el.savedList.innerHTML = '';

    for (const item of active.slice(0, 5)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'row row-btn';
      btn.innerHTML = `
        <span class="row-copy">
          <span class="row-title"></span>
          <span class="row-sub"></span>
        </span>
        <span class="row-arrow" aria-hidden="true">›</span>
      `;
      btn.querySelector('.row-title').textContent = item.label || 'Metro Ticket';
      btn.querySelector('.row-sub').textContent = formatTime(item.createdAt);
      btn.addEventListener('click', () => openTicket({ ...item }));
      el.savedList.appendChild(btn);
    }
  }

  function renderSettings() {
    el.toggleSound.setAttribute('aria-checked', String(state.settings.soundEnabled));
    el.toggleAutoFull.setAttribute('aria-checked', String(state.settings.autoGate));

    const archived = state.tickets.filter((t) => t.archived);
    el.archivedCount.textContent = `(${archived.length})`;
    el.archivedList.innerHTML = '';

    if (!archived.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-note';
      empty.textContent = 'No archived tickets';
      el.archivedList.appendChild(empty);
      return;
    }

    for (const item of archived) {
      const row = document.createElement('div');
      row.className = 'row';

      const copy = document.createElement('div');
      copy.className = 'row-copy';
      const title = document.createElement('span');
      title.className = 'row-title';
      title.textContent = item.label || 'Metro Ticket';
      const sub = document.createElement('span');
      sub.className = 'row-sub';
      sub.textContent = formatTime(item.createdAt);
      copy.appendChild(title);
      copy.appendChild(sub);

      const acts = document.createElement('div');
      acts.className = 'row-actions';
      const restore = document.createElement('button');
      restore.type = 'button';
      restore.className = 'mini-btn';
      restore.textContent = 'Restore';
      restore.addEventListener('click', () => archiveOrRestore(item.id));

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'mini-btn';
      del.textContent = 'Delete';
      del.addEventListener('click', () => removeTicket(item.id));

      acts.appendChild(restore);
      acts.appendChild(del);
      row.appendChild(copy);
      row.appendChild(acts);
      el.archivedList.appendChild(row);
    }
  }

  // --- Full Screen Gate Mode ---
  function applyGateSize() {
    const svg = el.gateQr.querySelector('svg');
    if (svg) svg.style.width = state.gateLarge ? 'min(92vw, 370px)' : 'min(82vw, 280px)';
    el.btnGateSize.textContent = state.gateLarge ? 'Make Smaller' : 'Make Larger';
  }

  async function openGate() {
    if (!state.current) return;
    el.gateTitle.textContent = state.current.label || 'Metro Ticket';
    el.gateQr.innerHTML = el.qrSvg.innerHTML;
    applyGateSize();
    el.gateOverlay.classList.remove('hidden');
    if ('wakeLock' in navigator) {
      try {
        state.wakeLock = await navigator.wakeLock.request('screen');
        state.wakeLock.addEventListener('release', () => { state.wakeLock = null; });
      } catch { /* ignore */ }
    }
  }

  async function closeGate() {
    el.gateOverlay.classList.add('hidden');
    if (state.wakeLock) {
      try { await state.wakeLock.release(); } catch { /* ignore */ }
      state.wakeLock = null;
    }
  }

  // --- Save / Share PNG ---
  async function savePng() {
    if (!state.current) return;
    try {
      const dataUrl = await window.QRCodeLib.toDataURL(qrInput(state.current), {
        errorCorrectionLevel: 'M',
        margin: 4,
        width: 1024,
        color: { dark: '#000000', light: '#FFFFFF' },
      });
      const name = `reqr-${(state.current.label || 'ticket').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
      if (navigator.canShare && navigator.share) {
        try {
          const blob = await (await fetch(dataUrl)).blob();
          const file = new File([blob], name, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: state.current.label || 'Metro Ticket' });
            return;
          }
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast('Saved image');
    } catch {
      toast('Could not save');
    }
  }

  // --- Camera (Auto multi-pass silent enhancement) ---
  function setZoom(z) {
    state.zoom = z;
    document.querySelectorAll('.zoom-opt').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.zoom) === z);
    });
    if (state.hwZoom && state.videoTrack) {
      state.videoTrack.applyConstraints({ advanced: [{ zoom: z }] }).catch(() => {
        el.video.style.transform = z > 1 ? `scale(${z})` : '';
      });
      el.video.style.transform = '';
    } else {
      el.video.style.transform = z > 1 ? `scale(${z})` : '';
    }
  }

  function drawLock(loc, vw, vh) {
    if (!loc || !vw || !vh) return;
    const c = el.detectCanvas;
    const rect = el.cameraBox.getBoundingClientRect();
    c.width = Math.max(1, Math.round(rect.width));
    c.height = Math.max(1, Math.round(rect.height));
    c.classList.remove('hidden');
    const ctx = c.getContext('2d');
    const s = Math.max(c.width / vw, c.height / vh);
    const ox = (c.width - vw * s) / 2;
    const oy = (c.height - vh * s) / 2;
    const pts = [loc.topLeftCorner, loc.topRightCorner, loc.bottomRightCorner, loc.bottomLeftCorner];
    if (pts.some((p) => !p)) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x * s + ox, pts[0].y * s + oy);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x * s + ox, pts[i].y * s + oy);
    ctx.closePath();
    ctx.fillStyle = 'rgba(249, 74, 30, 0.2)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#F94A1E';
    ctx.stroke();
  }

  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showView('home');
      showHomeError('Camera unavailable — tap Snap photo instead.');
      return;
    }

    stopCamera();
    showView('scan');
    state.tick = 0;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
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

      state.hwZoom = false;
      if (state.videoTrack && typeof state.videoTrack.getCapabilities === 'function') {
        const caps = state.videoTrack.getCapabilities();
        el.btnTorch.classList.toggle('hidden', !caps.torch);
        if (caps.zoom && caps.zoom.max >= 2) state.hwZoom = true;
        if (caps.focusMode && Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
          state.videoTrack.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        }
      } else {
        el.btnTorch.classList.add('hidden');
      }

      state.scanning = true;
      state.torch = false;
      el.detectCanvas.classList.add('hidden');
      setZoom(1);
      el.scanHint.textContent = 'Point at ticket QR';

      clearTimeout(state.hintTimer);
      state.hintTimer = setTimeout(() => {
        if (state.scanning) el.scanHint.textContent = 'Try 2× or tap shutter button';
      }, 3600);

      scanLoop();
    } catch {
      stopCamera();
      showView('home');
      showHomeError('Allow camera access, or tap Snap photo.');
    }
  }

  function stopCamera() {
    state.scanning = false;
    clearTimeout(state.scanTimer);
    clearTimeout(state.hintTimer);
    if (state.stream) {
      for (const t of state.stream.getTracks()) t.stop();
      state.stream = null;
      state.videoTrack = null;
    }
    el.video.srcObject = null;
    el.video.style.transform = '';
    el.detectCanvas.classList.add('hidden');
    state.torch = false;
    el.btnTorch.setAttribute('aria-pressed', 'false');
  }

  function scanLoop() {
    if (!state.scanning) return;
    state.scanTimer = setTimeout(async () => {
      if (!state.scanning) return;
      if (!state.busy && el.video.readyState >= 2) {
        state.busy = true;
        try {
          const res = await window.QRScannerEngine.scanVideoFrame(el.video, workCanvas, {
            tick: state.tick++,
            boost: false,
            zoom: state.hwZoom ? 1 : state.zoom,
          });
          if (res && state.scanning) {
            state.scanning = false;
            clearTimeout(state.hintTimer);
            drawLock(res.location, el.video.videoWidth, el.video.videoHeight);
            beep();
            setTimeout(() => {
              stopCamera();
              saveScanned(res, { silent: true });
            }, 160);
            return;
          }
        } catch { /* continue */ } finally {
          state.busy = false;
        }
      }
      scanLoop();
    }, 55);
  }

  async function handleFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    stopCamera();
    showView('home');
    toast('Reading ticket…');
    try {
      const res = await window.QRScannerEngine.decodeFile(file);
      if (!res) {
        showHomeError('Could not read a QR code. Flatten the paper and try again.');
        return;
      }
      saveScanned(res);
    } catch {
      showHomeError('Could not read that photo.');
    }
  }

  async function runSample() {
    const sample = 'METRO-SAMPLE|NDLS-TO-HUDA|SJT|ADULT-1|20261231|REF-482910';
    try {
      const c = document.createElement('canvas');
      await window.QRCodeLib.toCanvas(c, sample, {
        errorCorrectionLevel: 'M',
        margin: 4,
        width: 360,
        color: { dark: '#1f2937', light: '#e5e7eb' },
      });
      const res = await window.QRScannerEngine.decodeImageSource(c, c.width, c.height);
      saveScanned(res || { text: sample, byteLength: sample.length }, { isSample: true });
    } catch {
      saveScanned({ text: sample, byteLength: sample.length }, { isSample: true });
    }
  }

  function resetClearBtn() {
    state.clearArmed = false;
    el.clearAllLabel.textContent = 'Delete all tickets';
    el.clearAllTag.textContent = 'Reset';
    el.clearAllTag.classList.remove('is-armed');
  }

  // --- Wire Events ---
  function wire() {
    el.btnHome.addEventListener('click', () => {
      if (state.current && !state.current.archived) showView('ticket');
      else showView('home');
    });
    el.btnSettings.addEventListener('click', () => showView('settings'));
    el.btnSettingsDone.addEventListener('click', () => {
      if (state.current && !state.current.archived) showView('ticket');
      else showView('home');
    });

    el.btnScanMain.addEventListener('click', startCamera);
    el.btnScanNext.addEventListener('click', startCamera);
    el.btnSample.addEventListener('click', runSample);

    el.fileCapture.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) handleFile(f);
      e.target.value = '';
    });
    el.fileGallery.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) handleFile(f);
      e.target.value = '';
    });

    // Ticket screen
    el.ticketTitle.addEventListener('input', () => {
      if (!state.current) return;
      state.current.label = el.ticketTitle.value.trim() || 'Metro Ticket';
      const match = state.tickets.find((t) => t.id === state.current.id);
      if (match) {
        match.label = state.current.label;
        saveTickets();
      }
    });
    el.btnQrTap.addEventListener('click', openGate);
    el.btnFullscreen.addEventListener('click', openGate);
    el.btnTicketSave.addEventListener('click', savePng);
    el.btnTicketArchive.addEventListener('click', () => {
      if (state.current) archiveOrRestore(state.current.id);
    });
    el.btnTicketDelete.addEventListener('click', () => {
      if (state.current) removeTicket(state.current.id);
    });

    // Camera overlay
    el.btnCamClose.addEventListener('click', () => {
      stopCamera();
      if (state.current && !state.current.archived) showView('ticket');
      else showView('home');
    });
    el.btnTorch.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!state.videoTrack) return;
      const next = !state.torch;
      try {
        await state.videoTrack.applyConstraints({ advanced: [{ torch: next }] });
        state.torch = next;
        el.btnTorch.setAttribute('aria-pressed', String(next));
      } catch {
        toast('Light unavailable');
      }
    });
    document.querySelectorAll('.zoom-opt').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        setZoom(Number(b.dataset.zoom));
      });
    });
    el.cameraBox.addEventListener('click', (e) => {
      if (!state.scanning || e.target.closest('.cam-bar') || e.target.closest('.zoom-pill')) return;
      const rect = el.cameraBox.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      el.focusRing.style.left = `${x}px`;
      el.focusRing.style.top = `${y}px`;
      el.focusRing.classList.remove('hidden');
      void el.focusRing.offsetWidth;
      if (state.videoTrack) {
        state.videoTrack
          .applyConstraints({
            advanced: [{
              focusMode: 'continuous',
              pointsOfInterest: [{ x: Math.min(1, Math.max(0, x / rect.width)), y: Math.min(1, Math.max(0, y / rect.height)) }],
            }],
          })
          .catch(() => {});
      }
      el.scanHint.textContent = 'Focusing…';
      setTimeout(() => {
        if (state.scanning) el.scanHint.textContent = 'Point at ticket QR';
      }, 800);
    });

    // Settings
    el.toggleSound.addEventListener('click', () => {
      state.settings.soundEnabled = !state.settings.soundEnabled;
      saveSettings();
      renderSettings();
    });
    el.toggleAutoFull.addEventListener('click', () => {
      state.settings.autoGate = !state.settings.autoGate;
      saveSettings();
      renderSettings();
    });
    el.btnOpenPaste.addEventListener('click', () => {
      el.formPaste.classList.toggle('hidden');
      if (!el.formPaste.classList.contains('hidden')) el.pasteText.focus();
    });
    el.formPaste.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = el.pasteText.value;
      if (!text.trim()) return;
      saveScanned(
        { text, byteLength: new TextEncoder().encode(text).length, method: 'Text' },
        { label: el.pasteName.value.trim() || 'Metro Ticket' }
      );
      el.pasteText.value = '';
      el.pasteName.value = '';
      el.formPaste.classList.add('hidden');
    });
    el.btnClearAll.addEventListener('click', () => {
      if (!state.clearArmed) {
        state.clearArmed = true;
        el.clearAllLabel.textContent = 'Tap again to confirm';
        el.clearAllTag.textContent = 'Confirm';
        el.clearAllTag.classList.add('is-armed');
        clearTimeout(state.clearTimer);
        state.clearTimer = setTimeout(resetClearBtn, 3800);
        return;
      }
      clearTimeout(state.clearTimer);
      resetClearBtn();
      const backup = [...state.tickets];
      state.tickets = [];
      state.current = null;
      saveTickets();
      renderHomeList();
      renderSettings();
      toast('All tickets deleted', () => {
        state.tickets = backup;
        saveTickets();
        renderHomeList();
        renderSettings();
      });
    });

    // Gate Overlay
    el.btnGateDone.addEventListener('click', closeGate);
    el.btnGateSize.addEventListener('click', () => {
      state.gateLarge = !state.gateLarge;
      applyGateSize();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !el.gateOverlay.classList.contains('hidden')) closeGate();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !el.gateOverlay.classList.contains('hidden')) {
        openGate();
      }
    });

    // Toast undo
    el.toastUndo.addEventListener('click', () => {
      if (!state.undoFn) return;
      const fn = state.undoFn;
      state.undoFn = null;
      clearTimeout(state.toastTimer);
      el.toast.classList.add('hidden');
      fn();
    });
  }

  function init() {
    state.tickets = loadTickets();
    state.settings = loadSettings();
    const firstActive = state.tickets.find((t) => !t.archived) || null;
    state.current = firstActive ? { ...firstActive } : null;
    wire();
    if (state.current) {
      renderTicket();
      showView('ticket');
    } else {
      showView('home');
    }
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
    }
  }

  init();
})();
