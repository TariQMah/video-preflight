import { platforms } from "./platforms.js";
import type { Finding, Limit, PlatformSpec, VideoInfo } from "./types.js";

/** Loudness most platforms normalize to. Quieter videos are not turned up, so they sound quiet next to others. */
export const LOUDNESS_TARGET_LUFS = -14;
const LOUDNESS_TOO_QUIET = -18;
const LOUDNESS_TOO_LOUD = -10;
const TRUE_PEAK_MAX = -1;

const VIDEO_CODECS = new Set(["h264", "hevc"]);
const AUDIO_CODECS = new Set(["aac"]);

const fmtTime = (s: number) => {
  if (s < 60) return `${Math.round(s * 10) / 10}s`;
  const m = Math.floor(s / 60);
  const r = Math.round(s - m * 60);
  return r ? `${m}m ${r}s` : `${m}m`;
};
const fmtBytes = (b: number) =>
  b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(2)} GB` : b >= 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`;

/** Ratio as people write it: 1080×1920 → "9:16". Falls back to a decimal for odd sizes. */
export function ratioLabel(w: number, h: number): string {
  const known: [number, number][] = [[9, 16], [16, 9], [1, 1], [4, 5], [5, 4], [4, 3], [3, 4], [2, 3], [3, 2], [21, 9]];
  const r = w / h;
  const hit = known.find(([a, b]) => Math.abs(r - a / b) < 0.01);
  return hit ? `${hit[0]}:${hit[1]}` : `${r.toFixed(2)}:1`;
}

function finding(p: PlatformSpec, rule: string, limit: Limit<unknown>, message: string): Finding {
  const tag = limit.confidence === "reported" ? " (reported, not from the platform's own docs)" : "";
  return { platform: p.id, rule, severity: limit.severity, message: `${message}: ${limit.why}${tag}`, source: limit.source };
}

/** Checks one video against one platform. Pure: no file access. */
export function checkPlatform(info: VideoInfo, p: PlatformSpec): Finding[] {
  const out: Finding[] = [];
  const { durationSec: d, sizeBytes: size, width: w, height: h } = info;

  if (p.durationSec?.min && d < p.durationSec.min.value) {
    out.push(finding(p, "duration", p.durationSec.min, `duration ${fmtTime(d)}, min ${fmtTime(p.durationSec.min.value)}`));
  }
  // Report only the strictest limit the video breaks, so one long video doesn't print three lines.
  const over = (p.durationSec?.max ?? []).filter((l) => d > l.value).sort((a, b) => b.value - a.value)[0];
  if (over) out.push(finding(p, "duration", over, `duration ${fmtTime(d)}, max ${fmtTime(over.value)}`));

  const fs = p.fileSizeBytes;
  if (fs?.min && size < fs.min.value) out.push(finding(p, "file-size", fs.min, `file ${fmtBytes(size)}, min ${fmtBytes(fs.min.value)}`));
  if (fs?.max && size > fs.max.value) out.push(finding(p, "file-size", fs.max, `file ${fmtBytes(size)}, max ${fmtBytes(fs.max.value)}`));

  if (p.aspect && h > 0) {
    const r = w / h;
    if (r < p.aspect.value.min || r > p.aspect.value.max) out.push(finding(p, "aspect-ratio", p.aspect, `aspect ratio ${ratioLabel(w, h)}`));
  }

  if (p.resolution) {
    const { minShort, minLong, maxShort, maxLong } = p.resolution.value;
    const short = Math.min(w, h);
    const long = Math.max(w, h);
    const bad =
      (minShort !== undefined && short < minShort) ||
      (minLong !== undefined && long < minLong) ||
      (maxShort !== undefined && short > maxShort) ||
      (maxLong !== undefined && long > maxLong);
    if (bad) out.push(finding(p, "resolution", p.resolution, `resolution ${w}×${h}`));
  }

  return out;
}

/** Checks that apply to every platform: codecs, frame rate and loudness. */
export function checkCommon(info: VideoInfo): Finding[] {
  const out: Finding[] = [];
  const all = "all";
  if (info.videoCodec && !VIDEO_CODECS.has(info.videoCodec)) {
    out.push({ platform: all, rule: "video-codec", severity: "warn", message: `video codec ${info.videoCodec}: H.264 or HEVC uploads most reliably everywhere` });
  }
  if (info.hasAudio && info.audioCodec && !AUDIO_CODECS.has(info.audioCodec)) {
    out.push({ platform: all, rule: "audio-codec", severity: "warn", message: `audio codec ${info.audioCodec}: AAC uploads most reliably everywhere` });
  }
  if (info.fps !== null && (info.fps < 23.9 || info.fps > 60.01)) {
    out.push({ platform: all, rule: "frame-rate", severity: "warn", message: `frame rate ${info.fps} fps: use 24 to 60 fps` });
  }
  if (!info.hasAudio) {
    out.push({ platform: all, rule: "audio", severity: "info", message: "no audio track: fine for silent posts, but most short-form video plays with sound" });
  }
  const l = info.loudnessLufs;
  if (l === null && info.hasAudio) {
    out.push({ platform: all, rule: "loudness", severity: "warn", message: "the audio track is silent" });
  } else if (typeof l === "number") {
    if (l < LOUDNESS_TOO_QUIET) {
      out.push({ platform: all, rule: "loudness", severity: "warn", message: `loudness ${l} LUFS: aim for about ${LOUDNESS_TARGET_LUFS} LUFS, or it will sound quiet next to other videos` });
    } else if (l > LOUDNESS_TOO_LOUD) {
      out.push({ platform: all, rule: "loudness", severity: "warn", message: `loudness ${l} LUFS: aim for about ${LOUDNESS_TARGET_LUFS} LUFS; platforms will turn it down` });
    }
  }
  if (typeof info.truePeakDb === "number" && info.truePeakDb > TRUE_PEAK_MAX) {
    out.push({ platform: all, rule: "true-peak", severity: "warn", message: `true peak ${info.truePeakDb} dBTP: keep it under ${TRUE_PEAK_MAX} dBTP to avoid clipping after the platform re-encodes it` });
  }
  return out;
}

/** Checks one video against the given platforms (all of them by default). */
export function checkVideo(info: VideoInfo, platformIds: string[] = Object.keys(platforms)): Finding[] {
  const unknown = platformIds.filter((id) => !platforms[id]);
  if (unknown.length) throw new Error(`Unknown platform: ${unknown.join(", ")}. Known: ${Object.keys(platforms).join(", ")}`);
  return [...platformIds.flatMap((id) => checkPlatform(info, platforms[id]!)), ...checkCommon(info)];
}
