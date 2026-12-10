import { describe, expect, it } from "vitest";
import { checkCommon, checkPlatform, checkVideo, ratioLabel } from "../src/check.js";
import { platforms } from "../src/platforms.js";
import type { VideoInfo } from "../src/types.js";

const MB = 1024 * 1024;

/** A video that passes everywhere: 1080×1920, 30 s, H.264/AAC, -14 LUFS. */
const good = (over: Partial<VideoInfo> = {}): VideoInfo => ({
  file: "clip.mp4",
  sizeBytes: 20 * MB,
  durationSec: 30,
  width: 1080,
  height: 1920,
  fps: 30,
  videoCodec: "h264",
  audioCodec: "aac",
  hasAudio: true,
  loudnessLufs: -14,
  truePeakDb: -1.5,
  ...over,
});

const rules = (info: VideoInfo, id: string) => checkPlatform(info, platforms[id]!).map((f) => `${f.rule}:${f.severity}`);

describe("a well-made vertical video", () => {
  it("passes every platform except the Instagram feed, which crops 9:16 to 4:5", () => {
    expect(checkVideo(good()).map((f) => `${f.platform}:${f.rule}`)).toEqual(["instagram-feed:aspect-ratio"]);
  });
});

describe("duration", () => {
  it("is an error on Shorts over 3 minutes, from YouTube's own docs", () => {
    const [f] = checkPlatform(good({ durationSec: 181 }), platforms["youtube-shorts"]!);
    expect(f).toMatchObject({ rule: "duration", severity: "error" });
    expect(f!.message).toContain("won't be classified as a Short");
    expect(f!.source).toContain("support.google.com");
  });

  it("allows exactly 3 minutes on Shorts", () => {
    expect(rules(good({ durationSec: 180 }), "youtube-shorts")).toEqual([]);
  });

  it("warns, rather than fails, on Reels between 3 and 20 minutes, and says the limit is reported", () => {
    const [f] = checkPlatform(good({ durationSec: 240 }), platforms["instagram-reels"]!);
    expect(f).toMatchObject({ rule: "duration", severity: "warn" });
    expect(f!.message).toContain("reported");
  });

  it("reports only the strictest limit a long video breaks", () => {
    expect(rules(good({ durationSec: 1300 }), "instagram-reels")).toEqual(["duration:error"]);
  });

  it("is an error on LinkedIn under 3 seconds", () => {
    expect(rules(good({ durationSec: 2 }), "linkedin")).toEqual(["duration:error"]);
  });
});

describe("aspect ratio", () => {
  it("rejects landscape for Shorts but accepts square", () => {
    expect(rules(good({ width: 1920, height: 1080 }), "youtube-shorts")).toEqual(["aspect-ratio:error"]);
    expect(rules(good({ width: 1080, height: 1080 }), "youtube-shorts")).toEqual([]);
  });

  it("only warns about non-9:16 on TikTok", () => {
    expect(rules(good({ width: 1080, height: 1350 }), "tiktok")).toEqual(["aspect-ratio:warn"]);
  });

  it("is an error outside 1:2.4 to 2.4:1 on LinkedIn", () => {
    expect(rules(good({ width: 2500, height: 1000 }), "linkedin")).toContain("aspect-ratio:error");
    expect(rules(good({ width: 1920, height: 1080 }), "linkedin")).toEqual([]);
  });
});

describe("resolution and file size", () => {
  it("warns below 720p on TikTok", () => {
    expect(rules(good({ width: 540, height: 960 }), "tiktok")).toEqual(["resolution:warn"]);
  });

  it("is an error above 4096×2304 on LinkedIn, in either orientation", () => {
    expect(rules(good({ width: 2160, height: 3840 }), "linkedin")).toEqual([]);
    expect(rules(good({ width: 4320, height: 7680 }), "linkedin")).toContain("resolution:error");
  });

  it("is an error under 75 KB and over 5 GB on LinkedIn", () => {
    expect(rules(good({ sizeBytes: 10 * 1024 }), "linkedin")).toEqual(["file-size:error"]);
    expect(rules(good({ sizeBytes: 6 * 1024 * MB }), "linkedin")).toEqual(["file-size:error"]);
  });
});

describe("common checks", () => {
  const common = (over: Partial<VideoInfo>) => checkCommon(good(over)).map((f) => f.rule);

  it("warns about codecs that don't upload reliably", () => {
    expect(common({ videoCodec: "prores", audioCodec: "pcm_s16le" })).toEqual(["video-codec", "audio-codec"]);
  });

  it("warns about quiet and loud audio, but not around -14 LUFS", () => {
    expect(common({ loudnessLufs: -24 })).toEqual(["loudness"]);
    expect(common({ loudnessLufs: -8 })).toEqual(["loudness"]);
    expect(common({ loudnessLufs: -16 })).toEqual([]);
  });

  it("warns about a silent track and a true peak above -1 dBTP", () => {
    expect(common({ loudnessLufs: null, truePeakDb: null })).toEqual(["loudness"]);
    expect(common({ truePeakDb: 0.3 })).toEqual(["true-peak"]);
  });

  it("notes a missing audio track without failing", () => {
    expect(checkCommon(good({ hasAudio: false, audioCodec: null, loudnessLufs: undefined }))).toEqual([
      expect.objectContaining({ rule: "audio", severity: "info" }),
    ]);
  });

  it("accepts 23.976 fps and warns at 120 fps", () => {
    expect(common({ fps: 23.98 })).toEqual([]);
    expect(common({ fps: 120 })).toEqual(["frame-rate"]);
  });
});

describe("checkVideo", () => {
  it("checks only the platforms asked for", () => {
    const fs = checkVideo(good({ width: 1920, height: 1080 }), ["youtube-shorts"]);
    expect(fs.map((f) => f.platform)).toEqual(["youtube-shorts"]);
  });

  it("names the known platforms when given an unknown one", () => {
    expect(() => checkVideo(good(), ["myspace"])).toThrow(/Unknown platform: myspace. Known: tiktok.*Groups: short-form/);
  });
});

describe("more platforms", () => {
  it("passes a standard 16:9 upload on YouTube long-form, and only warns past 15 minutes", () => {
    expect(rules(good({ width: 1920, height: 1080, durationSec: 600 }), "youtube")).toEqual([]);
    expect(rules(good({ width: 1920, height: 1080, durationSec: 20 * 60 }), "youtube")).toEqual(["duration:warn"]);
    expect(rules(good({ durationSec: 13 * 3600 }), "youtube")).toEqual(["duration:error"]);
  });

  it("accepts 4:5 and 1:1 in the Instagram feed but warns about 9:16 (cropped)", () => {
    expect(rules(good({ width: 1080, height: 1350 }), "instagram-feed")).toEqual([]);
    expect(rules(good({ width: 1080, height: 1080 }), "instagram-feed")).toEqual([]);
    expect(rules(good(), "instagram-feed")).toEqual(["aspect-ratio:warn"]);
  });

  it("warns about Stories over 60 s, and Facebook Reels over the API's 90 s", () => {
    expect(rules(good({ durationSec: 75 }), "instagram-stories")).toEqual(["duration:warn"]);
    expect(rules(good({ durationSec: 120 }), "facebook-reels")).toEqual(["duration:warn"]);
  });

  it("only ever warns on Xiaohongshu, whose limits aren't published, and accepts 3:4", () => {
    expect(rules(good({ width: 1080, height: 1440 }), "xiaohongshu")).toEqual([]);
    const sev = checkPlatform(good({ width: 854, height: 480, durationSec: 3600, sizeBytes: 3 * 1024 * MB }), platforms.xiaohongshu!).map((f) => f.severity);
    expect(sev.length).toBeGreaterThan(2);
    expect(new Set(sev)).toEqual(new Set(["warn"]));
  });
  
    it("errors on Douyin over 15 minutes, and warns on the rest", () => {
          expect(rules(good(), "douyin")).toEqual([]);
          const sev = checkPlatform(good({ width: 1920, height: 1080, durationSec: 3600, sizeBytes: 5 * 1024 * MB }), platforms.douyin!).map((f) => f.severity);
          expect(sev.length).toBeGreaterThan(2);
          expect(new Set(sev)).toEqual(new Set(["warn", "error"]));
    });

  it("warns on X past 140 s or 512 MB (accounts without Premium)", () => {
    expect(rules(good({ durationSec: 150, sizeBytes: 600 * MB }), "x")).toEqual(["duration:warn", "file-size:warn"]);
  });

  it("fails a video Pin under 4 seconds, from Pinterest's own docs", () => {
    expect(rules(good({ durationSec: 3 }), "pinterest")).toEqual(["duration:error"]);
  });
});

describe("platform groups", () => {
  it("expands a group, drops duplicates and keeps order", () => {
    const fs = checkVideo(good({ width: 1920, height: 1080 }), ["instagram", "instagram-feed"]);
    expect([...new Set(fs.map((f) => f.platform))]).toEqual(["instagram-reels", "instagram-stories"]);
  });

  it("covers the vertical platforms in short-form", () => {
    const platformsHit = new Set(checkVideo(good({ width: 1920, height: 1080 }), ["short-form"]).map((f) => f.platform));
    expect(platformsHit).toEqual(new Set(["tiktok", "douyin", "instagram-reels", "youtube-shorts", "facebook-reels", "snapchat-spotlight", "xiaohongshu"]));
  });
});

describe("ratioLabel", () => {
  it("names common ratios and falls back to a decimal", () => {
    expect(ratioLabel(1080, 1920)).toBe("9:16");
    expect(ratioLabel(720, 1280)).toBe("9:16");
    expect(ratioLabel(1080, 1350)).toBe("4:5");
    expect(ratioLabel(1000, 777)).toBe("1.29:1");
  });
});

describe("platform data", () => {
  it("gives every limit a source and a checked date", () => {
    for (const p of Object.values(platforms)) {
      expect(p.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const limits = [p.durationSec?.min, ...(p.durationSec?.max ?? []), p.fileSizeBytes?.min, p.fileSizeBytes?.max, p.aspect, p.resolution].filter(Boolean);
      for (const l of limits) expect(l!.source).toMatch(/^https:\/\//);
    }
  });

  it("only makes official limits errors... except where the reported limit is a hard upload cap", () => {
    // Reported errors are allowed only for upload caps (the file can't be posted at all); list them so a new one is a deliberate choice.
    const reportedErrors = Object.values(platforms).flatMap((p) =>
      [...(p.durationSec?.max ?? []), p.fileSizeBytes?.max, p.aspect, p.resolution]
        .filter((l) => l && l.confidence === "reported" && l.severity === "error")
        .map((l) => `${p.id}:${l!.why}`),
    );
    expect(reportedErrors).toEqual([
      "tiktok:over TikTok's longest upload limit (60 minutes)",
      "instagram-reels:over the 20-minute Reels limit",
      "instagram-reels:over the 4 GB upload limit",
    ]);
  });
});
