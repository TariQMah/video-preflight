import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ffmpegBin, toolError, type ToolPaths } from "./probe.js";

const run = promisify(execFile);

export interface Loudness {
  /** Integrated loudness, LUFS. null for silence. */
  integratedLufs: number | null;
  /** True peak, dBTP. null for silence. */
  truePeakDb: number | null;
}

const num = (s: string | undefined) => (s === undefined || /inf/i.test(s) ? null : Number(s));

/** Reads the summary that ffmpeg's ebur128 filter prints at the end of its log. */
export function parseEbur128(log: string): Loudness {
  const summary = log.slice(log.lastIndexOf("Summary:"));
  const i = /Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+|-?inf)\s*LUFS/i.exec(summary)?.[1];
  const p = /True peak:\s*\n\s*Peak:\s*(-?[\d.]+|-?inf)\s*dBFS/i.exec(summary)?.[1];
  if (i === undefined) throw new Error("Could not read the loudness summary from ffmpeg's output.");
  return { integratedLufs: num(i), truePeakDb: num(p) };
}

/** Measures loudness (EBU R128) of the first audio track. Decodes the whole file, so it takes a moment on long videos. */
export async function measureLoudness(file: string, tools?: ToolPaths): Promise<Loudness> {
  try {
    const { stderr } = await run(
      ffmpegBin(tools),
      ["-hide_banner", "-nostats", "-i", file, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"],
      { maxBuffer: 64 * 1024 * 1024 },
    );
    return parseEbur128(stderr);
  } catch (err) {
    throw toolError(err, "ffmpeg");
  }
}
