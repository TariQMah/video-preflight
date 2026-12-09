import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { platformIds, preflight } from "../src/index.js";

// Real files made with FFmpeg. Skipped when FFmpeg isn't installed; CI installs it.
const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
const dir = mkdtempSync(join(tmpdir(), "video-preflight-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** Makes a test clip: colour bars plus a 1 kHz tone at `volume` dB (or no audio). */
function make(name: string, { w, h, seconds, volume, audio = true }: { w: number; h: number; seconds: number; volume?: number; audio?: boolean }) {
  const out = join(dir, name);
  const args = ["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", `testsrc2=size=${w}x${h}:rate=30:duration=${seconds}`];
  if (audio) args.push("-f", "lavfi", "-i", `sine=frequency=1000:sample_rate=48000:duration=${seconds}`, "-af", `volume=${volume ?? 0}dB`);
  args.push("-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "ultrafast");
  if (audio) args.push("-c:a", "aac", "-shortest");
  execFileSync("ffmpeg", [...args, out]);
  return out;
}

describe.skipIf(!hasFfmpeg)("preflight on real files", () => {
  let vertical: string, landscape: string, silentTrack: string;

  beforeAll(() => {
    // FFmpeg's sine source plays at 1/8 amplitude, about -21 LUFS; +7 dB brings it close to the -14 target.
    vertical = make("vertical.mp4", { w: 1080, h: 1920, seconds: 6, volume: 7 });
    landscape = make("landscape.mp4", { w: 1920, h: 1080, seconds: 4, volume: -30 });
    silentTrack = make("no-audio.mp4", { w: 1080, h: 1920, seconds: 6, audio: false });
  }, 60_000);

  it("passes a well-made vertical clip everywhere", async () => {
    // Every platform except the Instagram feed, which crops 9:16 to 4:5.
    const r = await preflight(vertical, { platforms: platformIds.filter((id) => id !== "instagram-feed") });
    expect(r.info).toMatchObject({ width: 1080, height: 1920, videoCodec: "h264", audioCodec: "aac", fps: 30 });
    expect(r.info.loudnessLufs).toBeGreaterThan(-16);
    expect(r.info.loudnessLufs).toBeLessThan(-12);
    expect(r.findings).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("fails a landscape clip for Shorts and flags quiet audio", async () => {
    const r = await preflight(landscape, { platforms: ["youtube-shorts"] });
    expect(r.ok).toBe(false);
    expect(r.findings.map((f) => `${f.platform}:${f.rule}`)).toEqual(["youtube-shorts:aspect-ratio", "all:loudness"]);
  });

  it("skips loudness when asked, and notes a clip with no audio", async () => {
    const r = await preflight(silentTrack, { loudness: false, platforms: ["short-form"] });
    expect(r.info.hasAudio).toBe(false);
    expect(r.findings).toEqual([expect.objectContaining({ rule: "audio", severity: "info" })]);
  });

  it("says when the file doesn't exist", async () => {
    await expect(preflight(join(dir, "missing.mp4"))).rejects.toThrow(/File not found/);
  });
});
