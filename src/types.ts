export type Severity = "error" | "warn" | "info";

/** What a check found. `error` means the platform will reject or reclassify the video; `warn` means it will likely look or sound worse. */
export interface Finding {
  platform: string;
  rule: string;
  severity: Severity;
  message: string;
  /** Where the limit comes from, so a reader can check it. */
  source?: string;
}

/** The facts about a video file that the checks need. Width and height are as displayed, after rotation. */
export interface VideoInfo {
  file: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  fps: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
  hasAudio: boolean;
  /** Integrated loudness in LUFS, when measured. */
  loudnessLufs?: number | null;
  /** True peak in dBTP, when measured. */
  truePeakDb?: number | null;
}

export type Confidence = "official" | "reported";

export interface Limit<T> {
  value: T;
  severity: Severity;
  /** One short reason shown to the user, e.g. "won't be classified as a Short". */
  why: string;
  source: string;
  confidence: Confidence;
}

export interface PlatformSpec {
  id: string;
  name: string;
  /** The date these limits were last checked against their sources (YYYY-MM-DD). */
  checkedAt: string;
  recommended: { width: number; height: number; label: string };
  durationSec?: { min?: Limit<number>; max?: Limit<number>[] };
  fileSizeBytes?: { min?: Limit<number>; max?: Limit<number> };
  /** Allowed width / height range, inclusive. */
  aspect?: Limit<{ min: number; max: number }>;
  /** Allowed resolution: shorter and longer side, in pixels. */
  resolution?: Limit<{ minShort?: number; minLong?: number; maxShort?: number; maxLong?: number }>;
}
