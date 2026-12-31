/**
 * ReQR — High-reliability multi-pass QR scanner engine tuned for
 * folded, creased, faded, or tiny paper metro tickets on mobile cameras.
 */
(function () {
  const MAX_DECODE_DIM = 1280;

  let nativeDetector = null;
  if ('BarcodeDetector' in window) {
    try {
      nativeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
    } catch {
      nativeDetector = null;
    }
  }

  function decodeBytesToText(bytes) {
    if (!bytes || !bytes.length) return { text: '', isBinary: false };
    try {
      const decoder = new TextDecoder('utf-8', { fatal: true });
      const text = decoder.decode(bytes);
      let hasControl = false;
      for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) {
          hasControl = true;
          break;
        }
      }
      return { text, isBinary: hasControl };
    } catch {
      return { text: '', isBinary: true };
    }
  }

  function mapLocation(loc, sx, sy, scaleX, scaleY) {
    if (!loc) return null;
    const pt = (p) =>
      p
        ? {
            x: sx + p.x / scaleX,
            y: sy + p.y / scaleY,
          }
        : null;
    return {
      topLeftCorner: pt(loc.topLeftCorner),
      topRightCorner: pt(loc.topRightCorner),
      bottomRightCorner: pt(loc.bottomRightCorner),
      bottomLeftCorner: pt(loc.bottomLeftCorner),
    };
  }

  function normalizeJsQRResult(result, method, cropInfo) {
    if (!result) return null;
    const rawBytes =
      result.binaryData && result.binaryData.length
        ? new Uint8Array(result.binaryData)
        : null;
    const text = result.data || '';

    let isBinary = false;
    if (!text && rawBytes && rawBytes.length > 0) {
      isBinary = true;
    } else if (rawBytes && rawBytes.length > 0) {
      isBinary = decodeBytesToText(rawBytes).isBinary;
    }

    return {
      text,
      binaryBytes: isBinary ? Array.from(rawBytes) : null,
      isBinary,
      byteLength: rawBytes ? rawBytes.length : new TextEncoder().encode(text).length,
      version: result.version || null,
      method,
      location: cropInfo
        ? mapLocation(result.location, cropInfo.sx, cropInfo.sy, cropInfo.scaleX, cropInfo.scaleY)
        : result.location || null,
    };
  }

  function tryJsQR(imageData, method, cropInfo) {
    if (typeof window.jsQRLib !== 'function') return null;
    const res = window.jsQRLib(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'attemptBoth',
    });
    return normalizeJsQRResult(res, method, cropInfo);
  }

  async function tryNativeDetector(canvas, method, cropInfo) {
    if (!nativeDetector) return null;
    try {
      const codes = await nativeDetector.detect(canvas);
      if (codes && codes.length > 0 && codes[0].rawValue) {
        const text = codes[0].rawValue;
        const encoded = new TextEncoder().encode(text);
        let location = null;
        if (codes[0].cornerPoints && codes[0].cornerPoints.length === 4 && cropInfo) {
          const cp = codes[0].cornerPoints;
          location = {
            topLeftCorner: { x: cropInfo.sx + cp[0].x / cropInfo.scaleX, y: cropInfo.sy + cp[0].y / cropInfo.scaleY },
            topRightCorner: { x: cropInfo.sx + cp[1].x / cropInfo.scaleX, y: cropInfo.sy + cp[1].y / cropInfo.scaleY },
            bottomRightCorner: { x: cropInfo.sx + cp[2].x / cropInfo.scaleX, y: cropInfo.sy + cp[2].y / cropInfo.scaleY },
            bottomLeftCorner: { x: cropInfo.sx + cp[3].x / cropInfo.scaleX, y: cropInfo.sy + cp[3].y / cropInfo.scaleY },
          };
        }
        return {
          text,
          binaryBytes: null,
          isBinary: false,
          byteLength: encoded.length,
          version: null,
          method,
          location,
        };
      }
    } catch {
      return null;
    }
    return null;
  }

  /**
   * Auto-contrast grayscale stretch — lifts faded thermal-print ink on paper.
   */
  function createContrastStretchedImageData(source) {
    const { width, height, data } = source;
    const out = new Uint8ClampedArray(data.length);
    const hist = new Uint32Array(256);
    const gray = new Uint8Array(width * height);

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const g = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
      gray[p] = g;
      hist[g]++;
    }

    const total = width * height;
    const lowCut = Math.floor(total * 0.02);
    const highCut = Math.floor(total * 0.98);

    let minVal = 0;
    let sum = 0;
    for (let i = 0; i < 256; i++) {
      sum += hist[i];
      if (sum >= lowCut) {
        minVal = i;
        break;
      }
    }

    let maxVal = 255;
    sum = 0;
    for (let i = 0; i < 256; i++) {
      sum += hist[i];
      if (sum >= highCut) {
        maxVal = i;
        break;
      }
    }

    const span = Math.max(1, maxVal - minVal);
    for (let p = 0, i = 0; p < total; p++, i += 4) {
      let v = ((gray[p] - minVal) * 255) / span;
      if (v < 0) v = 0;
      else if (v > 255) v = 255;
      // Clean S-curve separates dark thermal ink from paper
      const c = v < 128 ? v * 0.78 : 255 - (255 - v) * 0.78;
      out[i] = c;
      out[i + 1] = c;
      out[i + 2] = c;
      out[i + 3] = 255;
    }

    return new ImageData(out, width, height);
  }

  /**
   * Mild unsharp-style edge boost on grayscale luminance for slightly soft camera focus.
   */
  function createSharpenedImageData(source) {
    const { width, height, data } = source;
    const out = new Uint8ClampedArray(data.length);
    const gray = new Uint8Array(width * height);

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      gray[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    }

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        let v = gray[idx];
        if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
          v =
            gray[idx] * 5 -
            gray[idx - 1] -
            gray[idx + 1] -
            gray[idx - width] -
            gray[idx + width];
          if (v < 0) v = 0;
          else if (v > 255) v = 255;
        }
        const p = idx * 4;
        out[p] = v;
        out[p + 1] = v;
        out[p + 2] = v;
        out[p + 3] = 255;
      }
    }

    return new ImageData(out, width, height);
  }

  /**
   * Bradley-Roth local adaptive threshold using an integral image.
   * Erases fold/crease shadows cast unevenly across paper metro tickets.
   */
  function createAdaptiveThresholdImageData(source, sensitivity) {
    const { width, height, data } = source;
    const out = new Uint8ClampedArray(data.length);
    const gray = new Uint8Array(width * height);
    const integral = new Int32Array(width * height);

    for (let y = 0; y < height; y++) {
      let rowSum = 0;
      const rowOffset = y * width;
      for (let x = 0; x < width; x++) {
        const idx = rowOffset + x;
        const p = idx * 4;
        const g = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
        gray[idx] = g;
        rowSum += g;
        integral[idx] = y === 0 ? rowSum : integral[idx - width] + rowSum;
      }
    }

    const radius = Math.max(8, Math.floor(Math.min(width, height) / 14));
    const thresholdFactor = 1 - (sensitivity ?? 0.14);

    for (let y = 0; y < height; y++) {
      const y1 = Math.max(0, y - radius);
      const y2 = Math.min(height - 1, y + radius);
      for (let x = 0; x < width; x++) {
        const x1 = Math.max(0, x - radius);
        const x2 = Math.min(width - 1, x + radius);
        const count = (x2 - x1 + 1) * (y2 - y1 + 1);

        let sum = integral[y2 * width + x2];
        if (x1 > 0) sum -= integral[y2 * width + (x1 - 1)];
        if (y1 > 0) sum -= integral[(y1 - 1) * width + x2];
        if (x1 > 0 && y1 > 0) sum += integral[(y1 - 1) * width + (x1 - 1)];

        const idx = y * width + x;
        const v = gray[idx] * count < sum * thresholdFactor ? 0 : 255;
        const p = idx * 4;
        out[p] = v;
        out[p + 1] = v;
        out[p + 2] = v;
        out[p + 3] = 255;
      }
    }

    return new ImageData(out, width, height);
  }

  function drawRegion(canvas, sourceEl, sx, sy, sw, sh, maxDim) {
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const dw = Math.max(1, Math.round(sw * scale));
    const dh = Math.max(1, Math.round(sh * scale));

    if (canvas.width !== dw || canvas.height !== dh) {
      canvas.width = dw;
      canvas.height = dh;
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sourceEl, sx, sy, sw, sh, 0, 0, dw, dh);
    return {
      ctx,
      width: dw,
      height: dh,
      cropInfo: { sx, sy, scaleX: dw / sw, scaleY: dh / sh },
    };
  }

  function createScaledCanvas(sourceEl, srcW, srcH, maxDim, cropRatio) {
    const crop = cropRatio || 1;
    const cw = Math.floor(srcW * crop);
    const ch = Math.floor(srcH * crop);
    const sx = Math.floor((srcW - cw) / 2);
    const sy = Math.floor((srcH - ch) / 2);
    const canvas = document.createElement('canvas');
    const info = drawRegion(canvas, sourceEl, sx, sy, cw, ch, maxDim);
    return { canvas, ...info };
  }

  /**
   * High-reliability live video frame scanner.
   * Cycles between full-res center square ROI (best for small paper tickets on iPhone),
   * full frame, contrast-stretch, sharpen, tight zoom crop, and adaptive threshold.
   */
  async function scanVideoFrame(video, workCanvas, options) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return null;

    const opts = options || {};
    const tick = opts.tick || 0;
    const forceBoost = Boolean(opts.boost);
    const softwareZoom = Math.max(1, Number(opts.zoom) || 1);
    const previewCanvas = opts.previewCanvas || null;

    // Effective source viewport after software zoom
    const zw = vw / softwareZoom;
    const zh = vh / softwareZoom;
    const zsx = (vw - zw) / 2;
    const zsy = (vh - zh) / 2;

    // Square ROI matching the center viewfinder reticle (full native sharpness)
    const minSide = Math.min(zw, zh);
    const roiSize = Math.round(minSide * 0.78);
    const roiX = Math.round((vw - roiSize) / 2);
    const roiY = Math.round((vh - roiSize) / 2);

    // 1. Always try native hardware BarcodeDetector on full zoomed frame when available
    if (!forceBoost && nativeDetector) {
      const info = drawRegion(workCanvas, video, zsx, zsy, zw, zh, 960);
      const nativeRes = await tryNativeDetector(workCanvas, 'Live Scan', info.cropInfo);
      if (nativeRes) return nativeRes;
    }

    // 2. When user explicitly enabled Crease Boost, run live shadow-clearing preview
    if (forceBoost) {
      const roi = drawRegion(workCanvas, video, roiX, roiY, roiSize, roiSize, 640);
      const raw = roi.ctx.getImageData(0, 0, roi.width, roi.height);
      const adapted = createAdaptiveThresholdImageData(raw, 0.14);

      if (previewCanvas) {
        if (previewCanvas.width !== roi.width || previewCanvas.height !== roi.height) {
          previewCanvas.width = roi.width;
          previewCanvas.height = roi.height;
        }
        previewCanvas.getContext('2d').putImageData(adapted, 0, 0);
      }

      let res = tryJsQR(adapted, 'Crease Boost', roi.cropInfo);
      if (res) return res;

      res = tryJsQR(createContrastStretchedImageData(raw), 'Contrast Boost', roi.cropInfo);
      if (res) return res;

      return tryJsQR(raw, 'Live Scan', roi.cropInfo);
    }

    // 3. Auto multi-pass cycle (lightweight per tick so UI stays silky 60fps on iPhone 17)
    const mode = tick % 6;

    if (mode === 0) {
      // Full-res center reticle ROI — catches crisp small paper metro QR codes
      const roi = drawRegion(workCanvas, video, roiX, roiY, roiSize, roiSize, 720);
      const raw = roi.ctx.getImageData(0, 0, roi.width, roi.height);
      return tryJsQR(raw, 'Live Scan', roi.cropInfo);
    }

    if (mode === 1) {
      // Full zoomed frame — catches QR even when held off-center
      const full = drawRegion(workCanvas, video, zsx, zsy, zw, zh, 880);
      const raw = full.ctx.getImageData(0, 0, full.width, full.height);
      return tryJsQR(raw, 'Live Scan', full.cropInfo);
    }

    if (mode === 2) {
      // Contrast-stretched ROI — lifts faded thermal ink
      const roi = drawRegion(workCanvas, video, roiX, roiY, roiSize, roiSize, 640);
      const raw = roi.ctx.getImageData(0, 0, roi.width, roi.height);
      return tryJsQR(createContrastStretchedImageData(raw), 'Contrast Boost', roi.cropInfo);
    }

    if (mode === 3) {
      // Tight center ROI (54%) — great when holding phone back 15-20 cm for sharp macro focus
      const tight = Math.round(minSide * 0.54);
      const tx = Math.round((vw - tight) / 2);
      const ty = Math.round((vh - tight) / 2);
      const info = drawRegion(workCanvas, video, tx, ty, tight, tight, 640);
      const raw = info.ctx.getImageData(0, 0, info.width, info.height);
      return tryJsQR(raw, 'Auto Zoom', info.cropInfo);
    }

    if (mode === 4) {
      // Adaptive threshold ROI — erases shadows across folded paper creases
      const roi = drawRegion(workCanvas, video, roiX, roiY, roiSize, roiSize, 560);
      const raw = roi.ctx.getImageData(0, 0, roi.width, roi.height);
      return tryJsQR(createAdaptiveThresholdImageData(raw, 0.14), 'Crease Boost', roi.cropInfo);
    }

    // mode === 5: mild edge sharpen — recovers slightly soft close-up focus
    const roi = drawRegion(workCanvas, video, roiX, roiY, roiSize, roiSize, 640);
    const raw = roi.ctx.getImageData(0, 0, roi.width, roi.height);
    return tryJsQR(createSharpenedImageData(raw), 'Focus Boost', roi.cropInfo);
  }

  /**
   * Thorough multi-pass decoder for snapped/uploaded photos and pasted screenshots.
   */
  async function decodeImageSource(sourceEl, srcW, srcH) {
    // Pass 1: full frame
    const full = createScaledCanvas(sourceEl, srcW, srcH, MAX_DECODE_DIM, 1);
    let res = await tryNativeDetector(full.canvas, 'Photo Scan');
    if (res) return res;

    const fullData = full.ctx.getImageData(0, 0, full.width, full.height);
    res = tryJsQR(fullData, 'Photo Scan');
    if (res) return res;

    // Pass 2: contrast-stretched grayscale
    res = tryJsQR(createContrastStretchedImageData(fullData), 'Contrast Boost');
    if (res) return res;

    // Pass 3: sharpened luminance
    res = tryJsQR(createSharpenedImageData(fullData), 'Focus Boost');
    if (res) return res;

    // Pass 4: Bradley-Roth local adaptive threshold (multiple sensitivities)
    for (const sensitivity of [0.14, 0.09, 0.2]) {
      res = tryJsQR(createAdaptiveThresholdImageData(fullData, sensitivity), 'Crease Boost');
      if (res) return res;
    }

    // Pass 5: downscaled pass (reduces noise/grain)
    const medium = createScaledCanvas(sourceEl, srcW, srcH, 680, 1);
    const medData = medium.ctx.getImageData(0, 0, medium.width, medium.height);
    res = tryJsQR(medData, 'Resampled Scan');
    if (res) return res;
    res = tryJsQR(createAdaptiveThresholdImageData(medData, 0.14), 'Crease Boost');
    if (res) return res;

    // Pass 6: center crops (68% and 48%) for tiny tickets in high-res photos
    for (const ratio of [0.68, 0.48]) {
      const cropped = createScaledCanvas(sourceEl, srcW, srcH, 860, ratio);
      res = await tryNativeDetector(cropped.canvas, 'Crop Scan');
      if (res) return res;
      const cropData = cropped.ctx.getImageData(0, 0, cropped.width, cropped.height);
      res = tryJsQR(cropData, 'Crop Scan');
      if (res) return res;
      res = tryJsQR(createContrastStretchedImageData(cropData), 'Crop + Contrast');
      if (res) return res;
      res = tryJsQR(createAdaptiveThresholdImageData(cropData, 0.14), 'Crop + Crease Boost');
      if (res) return res;
    }

    return null;
  }

  function decodeFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = async () => {
        try {
          const result = await decodeImageSource(
            img,
            img.naturalWidth || img.width,
            img.naturalHeight || img.height
          );
          resolve(result);
        } catch (err) {
          reject(err);
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Could not load that image file.'));
      };
      img.src = url;
    });
  }

  window.QRScannerEngine = {
    scanVideoFrame,
    decodeImageSource,
    decodeFile,
    createAdaptiveThresholdImageData,
  };
})();
