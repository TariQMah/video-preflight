import { describe, expect, it } from "vitest";
import { parseEbur128 } from "../src/loudness.js";
import { fromProbeJson, parseRate } from "../src/probe.js";

describe("parseRate", () => {
  it("reads ffprobe frame rates", () => {
    expect(parseRate("30/1")).toBe(30);
    expect(parseRate("30000/1001")).toBe(29.97);
    expect(parseRate("0/0")).toBeNull();
    expect(parseRate(undefined)).toBeNull();
  });
});

describe("fromProbeJson", () => {
  const json = (video: object, extra: object[] = []) => ({
    streams: [{ codec_type: "video", codec_name: "h264", width: 1920, height: 1080, avg_frame_rate: "30/1", ...video }, ...extra],
    format: { duration: "12.5", size: "1000" },
  });

  it("reads size, duration, codecs and frame rate", () => {
    const info = fromProbeJson("a.mp4", json({}, [{ codec_type: "audio", codec_name: "aac" }]));
    expect(info).toEqual({
      file: "a.mp4",
      sizeBytes: 1000,
      durationSec: 12.5,
      width: 1920,
      height: 1080,
      fps: 30,
      videoCodec: "h264",
      audioCodec: "aac",
      hasAudio: true,
    });
  });

  it("swaps width and height for a phone video stored rotated (display matrix)", () => {
    const info = fromProbeJson("p.mov", json({ side_data_list: [{ rotation: -90 }] }));
    expect([info.width, info.height]).toEqual([1080, 1920]);
  });

  it("swaps for the older rotate tag too", () => {
    const info = fromProbeJson("p.mp4", json({ tags: { rotate: "90" } }));
    expect([info.width, info.height]).toEqual([1080, 1920]);
  });

  it("skips cover art and fails when there is no real video", () => {
    expect(() => fromProbeJson("song.mp3", { streams: [{ codec_type: "video", disposition: { attached_pic: 1 } }] })).toThrow(/no video stream/);
  });
});

describe("parseEbur128", () => {
  const log = (i: string, peak: string) => `[Parsed_ebur128_0 @ 0x1] Summary:

  Integrated loudness:
    I:         ${i} LUFS
    Threshold: -24.4 dB

  Loudness range:
    LRA:         3.2 LU

  True peak:
    Peak:       ${peak} dBFS
`;

  it("reads integrated loudness and true peak from the summary", () => {
    expect(parseEbur128(log("-14.3", "-1.2"))).toEqual({ integratedLufs: -14.3, truePeakDb: -1.2 });
  });

  it("returns null for silence", () => {
    expect(parseEbur128(log("-70.0", "-inf"))).toEqual({ integratedLufs: -70, truePeakDb: null });
    expect(parseEbur128(log("-inf", "-inf"))).toEqual({ integratedLufs: null, truePeakDb: null });
  });

  it("reads the last summary when the log has running values before it", () => {
    const running = "[Parsed_ebur128_0 @ 0x1] t: 0.4 TARGET:-23 LUFS M: -20.1 S:-120.7 I: -19.0 LUFS LRA: 0.0 LU\n";
    expect(parseEbur128(running + log("-16.0", "-3.0")).integratedLufs).toBe(-16);
  });

  it("fails clearly when there is no summary", () => {
    expect(() => parseEbur128("nothing here")).toThrow(/loudness summary/);
  });
});
