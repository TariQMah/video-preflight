import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import { promisify } from "node:util";
import type { VideoInfo } from "./types.js";

const run = promisify(execFile);

export interface ToolPaths {
  ffprobe?: string;
  ffmpeg?: string;
}

const ffprobeBin = (p?: ToolPaths) => p?.ffprobe ?? process.env.FFPROBE_PATH ?? "ffprobe";
export const ffmpegBin = (p?: ToolPaths) => p?.ffmpeg ?? process.env.FFMPEG_PATH ?? "ffmpeg";

/** Turns a missing binary into a message that says what to install. */
export function toolError(err: unknown, tool: string): Error {
  if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
    return new Error(`${tool} was not found. Install FFmpeg (https://ffmpeg.org/download.html), or set ${tool.toUpperCase()}_PATH.`);
  }
  return err instanceof Error ? err : new Error(String(err));
}

/** "30000/1001" → 29.97; "0/0" → null. */
export function parseRate(rate: string | undefined): number | null {
  if (!rate) return null;
  const [n, d] = rate.split("/").map(Number);
  if (!n || !d || !Number.isFinite(n / d)) return null;
  return Math.round((n / d) * 100) / 100;
}

interface ProbeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  avg_frame_rate?: string;
  r_frame_rate?: string;
  tags?: Record<string, string>;
  side_data_list?: { rotation?: number }[];
  disposition?: { attached_pic?: number };
}

export interface ProbeJson {
  streams?: ProbeStream[];
  format?: { duration?: string; size?: string };
}

/** Builds VideoInfo from ffprobe's JSON. Width and height are swapped for a video stored rotated by 90°. */
export function fromProbeJson(file: string, json: ProbeJson, sizeBytes?: number): VideoInfo {
  const streams = json.streams ?? [];
  const video = streams.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
  if (!video) throw new Error(`${file} has no video stream.`);
  const audio = streams.find((s) => s.codec_type === "audio");

  const rotation = video.side_data_list?.find((d) => typeof d.rotation === "number")?.rotation ?? Number(video.tags?.rotate ?? 0);
  const sideways = Math.abs(rotation) % 180 === 90;
  const w = video.width ?? 0;
  const h = video.height ?? 0;

  return {
    file,
    sizeBytes: sizeBytes ?? Number(json.format?.size ?? 0),
    durationSec: Number(json.format?.duration ?? 0),
    width: sideways ? h : w,
    height: sideways ? w : h,
    fps: parseRate(video.avg_frame_rate) ?? parseRate(video.r_frame_rate),
    videoCodec: video.codec_name ?? null,
    audioCodec: audio?.codec_name ?? null,
    hasAudio: !!audio,
  };
}

/** Reads a video's format with ffprobe. */
export async function probe(file: string, tools?: ToolPaths): Promise<VideoInfo> {
  let size: number;
  try {
    ({ size } = await stat(file));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") throw new Error(`File not found: ${file}`);
    throw err;
  }
  let stdout: string;
  try {
    ({ stdout } = await run(ffprobeBin(tools), ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file], {
      maxBuffer: 16 * 1024 * 1024,
    }));
  } catch (err) {
    const e = toolError(err, "ffprobe");
    if ((err as { stderr?: string }).stderr) e.message = `ffprobe could not read ${file}: ${(err as { stderr: string }).stderr.trim()}`;
    throw e;
  }
  return fromProbeJson(file, JSON.parse(stdout) as ProbeJson, size);
}
