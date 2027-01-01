export type ClarityRating = 'Sharp' | 'Fair' | 'Soft' | 'Poor';

export interface ImageClarityMetrics {
  /** Overall clarity score from 0 (unreadable) to 100 (razor sharp high contrast). */
  score: number;
  rating: ClarityRating;
  /** Variance of the discrete Laplacian on luminance values (higher = sharper edges). */
  sharpness: number;
  /** RMS luminance contrast normalized to 0-100. */
  contrast: number;
  /** Mean grayscale luminance (0 = pure black, 255 = pure white). */
  brightness: number;
  /** True when mean luminance indicates dim / low-light capture conditions. */
  isLowLight: boolean;
  width: number;
  height: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface BoundsRect {
  origin: Point2D;
  size: {
    width: number;
    height: number;
  };
}

export interface OriginalImageMeta {
  uri: string;
  width?: number;
  height?: number;
  bounds?: BoundsRect;
  cornerPoints?: Point2D[];
  previewSize?: {
    width: number;
    height: number;
  };
  cameraScanTimeMs?: number;
}

export interface OriginalImageCopyResult {
  status: 'ready' | 'unavailable' | 'error';
  imageUri?: string;
  width?: number;
  height?: number;
  rotationDeg: number;
  autoRotationDeg: number;
  cropped: boolean;
  straightened: boolean;
  scanSuccess: boolean;
  scanTimeMs: number;
  decodedPayload?: string;
  payloadMatch: boolean;
  byteMatch: boolean;
  clarity?: ImageClarityMetrics;
  error?: string;
}

export interface RegeneratedQRResult {
  status: 'verified' | 'error';
  scanSuccess: boolean;
  scanTimeMs: number;
  payload?: string;
  payloadLength?: number;
  byteLength?: number;
  payloadMatch: boolean;
  byteMatch: boolean;
  qrVersion?: number;
  moduleCount?: number;
  errorCorrection: 'M';
  clarity?: ImageClarityMetrics;
  errorTitle?: string;
  errorMessage?: string;
}

export type BenchmarkCondition = 'clean' | 'folded' | 'blurry' | 'low_light';

export interface BenchmarkMethodStats {
  scanSuccess: boolean;
  scanTimeMs: number;
  payloadMatch: boolean;
  byteMatch: boolean;
  clarity: ImageClarityMetrics;
  error?: string;
}

export interface BenchmarkSampleResult {
  condition: BenchmarkCondition;
  label: string;
  description: string;
  originalCopy: BenchmarkMethodStats;
  regenerated: BenchmarkMethodStats;
}
