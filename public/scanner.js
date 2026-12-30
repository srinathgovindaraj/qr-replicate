/**
 * QR Replicate — Multi-pass scanner engine tuned for folded, creased,
 * shadowed, or low-contrast paper metro tickets.
 */
(function () {
  const MAX_DECODE_DIM = 1100;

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
      // Detect non-printable control chars (excluding tab, LF, CR)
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

  function normalizeJsQRResult(result, method) {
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
      const check = decodeBytesToText(rawBytes);
      isBinary = check.isBinary;
    }

    return {
      text,
      binaryBytes: isBinary ? Array.from(rawBytes) : null,
      isBinary,
      byteLength: rawBytes ? rawBytes.length : new TextEncoder().encode(text).length,
      version: result.version || null,
      method,
    };
  }

  function tryJsQR(imageData, method) {
    if (typeof window.jsQRLib !== 'function') return null;
    const res = window.jsQRLib(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'attemptBoth',
    });
    return normalizeJsQRResult(res, method);
  }

  async function tryNativeDetector(canvas, method) {
    if (!nativeDetector) return null;
    try {
      const codes = await nativeDetector.detect(canvas);
      if (codes && codes.length > 0 && codes[0].rawValue) {
        const text = codes[0].rawValue;
        const encoded = new TextEncoder().encode(text);
        return {
          text,
          binaryBytes: null,
          isBinary: false,
          byteLength: encoded.length,
          version: null,
          method,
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
    const lowCut = Math.floor(total * 0.03);
    const highCut = Math.floor(total * 0.97);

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
      // Mild S-curve push to separate thermal black from paper background
      const c = v < 128 ? v * 0.85 : 255 - (255 - v) * 0.85;
      out[i] = c;
      out[i + 1] = c;
      out[i + 2] = c;
      out[i + 3] = 255;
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

    const radius = Math.max(8, Math.floor(Math.min(width, height) / 16));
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

  function createScaledCanvas(sourceEl, srcW, srcH, maxDim, cropRatio) {
    const crop = cropRatio || 1;
    const cw = Math.floor(srcW * crop);
    const ch = Math.floor(srcH * crop);
    const sx = Math.floor((srcW - cw) / 2);
    const sy = Math.floor((srcH - ch) / 2);

    const scale = Math.min(1, maxDim / Math.max(cw, ch));
    const dw = Math.max(1, Math.round(cw * scale));
    const dh = Math.max(1, Math.round(ch * scale));

    const canvas = document.createElement('canvas');
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(sourceEl, sx, sy, cw, ch, 0, 0, dw, dh);
    return { canvas, ctx, width: dw, height: dh };
  }

  /**
   * Fast scan for live video frames.
   * When boost is true, runs local adaptive thresholding and mirrors enhanced view if requested.
   */
  async function scanVideoFrame(video, workCanvas, boost, previewCanvas) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return null;

    const maxDim = boost ? 640 : 720;
    const scale = Math.min(1, maxDim / Math.max(vw, vh));
    const dw = Math.max(1, Math.round(vw * scale));
    const dh = Math.max(1, Math.round(vh * scale));

    if (workCanvas.width !== dw || workCanvas.height !== dh) {
      workCanvas.width = dw;
      workCanvas.height = dh;
    }

    const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, 0, 0, dw, dh);

    // 1. Native hardware detector first when not forcing visual crease boost
    if (!boost && nativeDetector) {
      const nativeRes = await tryNativeDetector(workCanvas, 'Live Scan');
      if (nativeRes) return nativeRes;
    }

    const raw = ctx.getImageData(0, 0, dw, dh);

    if (!boost) {
      const rawRes = tryJsQR(raw, 'Live Scan');
      if (rawRes) return rawRes;
      return null;
    }

    // 2. Crease Boost: local adaptive threshold clears fold shadows
    const adapted = createAdaptiveThresholdImageData(raw, 0.12);
    if (previewCanvas) {
      if (previewCanvas.width !== dw || previewCanvas.height !== dh) {
        previewCanvas.width = dw;
        previewCanvas.height = dh;
      }
      previewCanvas.getContext('2d').putImageData(adapted, 0, 0);
    }

    const boostedRes = tryJsQR(adapted, 'Crease Boost');
    if (boostedRes) return boostedRes;

    const stretched = createContrastStretchedImageData(raw);
    const stretchRes = tryJsQR(stretched, 'Contrast Boost');
    if (stretchRes) return stretchRes;

    return tryJsQR(raw, 'Live Scan');
  }

  /**
   * Thorough multi-pass decoder for uploaded photos, dropped images, or pasted screenshots.
   */
  async function decodeImageSource(sourceEl, srcW, srcH) {
    // Pass 1: full frame
    const full = createScaledCanvas(sourceEl, srcW, srcH, MAX_DECODE_DIM, 1);
    let res = await tryNativeDetector(full.canvas, 'Photo Scan');
    if (res) return res;

    const fullData = full.ctx.getImageData(0, 0, full.width, full.height);
    res = tryJsQR(fullData, 'Photo Scan');
    if (res) return res;

    // Pass 2: contrast-stretched grayscale (faded thermal paper)
    const stretched = createContrastStretchedImageData(fullData);
    res = tryJsQR(stretched, 'Contrast Boost');
    if (res) return res;

    // Pass 3: local adaptive threshold (erases fold/crease shadows)
    for (const sensitivity of [0.13, 0.08, 0.2]) {
      const adapted = createAdaptiveThresholdImageData(fullData, sensitivity);
      res = tryJsQR(adapted, 'Crease Boost');
      if (res) return res;
    }

    // Pass 4: downscaled pass (smooths heavy grain or halftone noise)
    const medium = createScaledCanvas(sourceEl, srcW, srcH, 600, 1);
    const medData = medium.ctx.getImageData(0, 0, medium.width, medium.height);
    res = tryJsQR(medData, 'Resampled Scan');
    if (res) return res;
    res = tryJsQR(createAdaptiveThresholdImageData(medData, 0.14), 'Crease Boost');
    if (res) return res;

    // Pass 5: center crop (68%) for cluttered photos where the ticket is small
    const cropped = createScaledCanvas(sourceEl, srcW, srcH, 800, 0.68);
    res = await tryNativeDetector(cropped.canvas, 'Crop Scan');
    if (res) return res;
    const cropData = cropped.ctx.getImageData(0, 0, cropped.width, cropped.height);
    res = tryJsQR(cropData, 'Crop Scan');
    if (res) return res;
    res = tryJsQR(createContrastStretchedImageData(cropData), 'Crop + Contrast');
    if (res) return res;
    res = tryJsQR(createAdaptiveThresholdImageData(cropData, 0.14), 'Crop + Crease Boost');
    if (res) return res;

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
