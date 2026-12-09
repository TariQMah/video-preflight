import { checkVideo } from "./check.js";
import { measureLoudness } from "./loudness.js";
import { probe, type ToolPaths } from "./probe.js";
import type { Finding, VideoInfo } from "./types.js";

export { checkCommon, checkPlatform, checkVideo, LOUDNESS_TARGET_LUFS, ratioLabel } from "./check.js";
export { measureLoudness, parseEbur128, type Loudness } from "./loudness.js";
export { platformGroups, platformIds, platforms, resolvePlatforms } from "./platforms.js";
export { fromProbeJson, parseRate, probe, type ToolPaths } from "./probe.js";
export type { Confidence, Finding, Limit, PlatformSpec, Severity, VideoInfo } from "./types.js";

export interface PreflightOptions {
  /** Platform ids or group names to check; all platforms by default. */
  platforms?: string[];
  /** Measure loudness (decodes the whole audio track). Default true. */
  loudness?: boolean;
  tools?: ToolPaths;
}

export interface PreflightResult {
  info: VideoInfo;
  findings: Finding[];
  /** True when nothing would make a platform reject or reclassify the video. */
  ok: boolean;
}

/** Probes a file and checks it: the one call most users need. */
export async function preflight(file: string, opts: PreflightOptions = {}): Promise<PreflightResult> {
  const info = await probe(file, opts.tools);
  if (opts.loudness !== false && info.hasAudio) {
    const l = await measureLoudness(file, opts.tools);
    info.loudnessLufs = l.integratedLufs;
    info.truePeakDb = l.truePeakDb;
  }
  const findings = checkVideo(info, opts.platforms);
  return { info, findings, ok: !findings.some((f) => f.severity === "error") };
}
