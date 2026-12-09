import type { PlatformSpec } from "./types.js";

/*
 * Platform limits. Each one names its source and whether that source is the platform's own documentation ("official")
 * or a third-party guide ("reported"). Only official limits are errors. Limits change often: when you update one, update
 * `checkedAt` and the source too. See CONTRIBUTING.md.
 */

const MB = 1024 * 1024;
const GB = 1024 * MB;

const YT_SHORTS = "https://support.google.com/youtube/answer/15424877";
const LI_HELP = "https://www.linkedin.com/help/linkedin/answer/a548372";
const TIKTOK_REPORTED = "https://www.vidulk.com/video-specs/tiktok";
const REELS_REPORTED = "https://sproutsocial.com/insights/social-media-video-specs-guide/";

export const platforms: Record<string, PlatformSpec> = {
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    checkedAt: "2026-12-09",
    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16)" },
    durationSec: {
      max: [
        {
          value: 600,
          severity: "warn",
          why: "most accounts can upload up to 10 minutes; 60 minutes is only on some accounts",
          source: TIKTOK_REPORTED,
          confidence: "reported",
        },
        { value: 3600, severity: "error", why: "over TikTok's longest upload limit (60 minutes)", source: TIKTOK_REPORTED, confidence: "reported" },
      ],
    },
    aspect: {
      value: { min: 9 / 16 - 0.01, max: 9 / 16 + 0.01 },
      severity: "warn",
      why: "anything other than 9:16 shows with black bars",
      source: TIKTOK_REPORTED,
      confidence: "reported",
    },
    resolution: { value: { minShort: 720 }, severity: "warn", why: "below 720p looks soft in the feed", source: TIKTOK_REPORTED, confidence: "reported" },
  },

  reels: {
    id: "reels",
    name: "Instagram Reels",
    checkedAt: "2026-12-09",
    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16)" },
    durationSec: {
      max: [
        { value: 180, severity: "warn", why: "Reels over 3 minutes aren't recommended to new audiences", source: REELS_REPORTED, confidence: "reported" },
        { value: 1200, severity: "error", why: "over the 20-minute Reels limit", source: REELS_REPORTED, confidence: "reported" },
      ],
    },
    fileSizeBytes: { max: { value: 4 * GB, severity: "error", why: "over the 4 GB upload limit", source: REELS_REPORTED, confidence: "reported" } },
    aspect: {
      value: { min: 9 / 16 - 0.01, max: 9 / 16 + 0.01 },
      severity: "warn",
      why: "anything other than 9:16 is cropped or letterboxed in the Reels tab",
      source: REELS_REPORTED,
      confidence: "reported",
    },
    resolution: { value: { minShort: 720 }, severity: "warn", why: "below 720p looks soft", source: REELS_REPORTED, confidence: "reported" },
  },

  shorts: {
    id: "shorts",
    name: "YouTube Shorts",
    checkedAt: "2026-12-09",
    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16)" },
    durationSec: {
      max: [{ value: 180, severity: "error", why: "over 3 minutes, so it won't be classified as a Short", source: YT_SHORTS, confidence: "official" }],
    },
    aspect: {
      value: { min: 0, max: 1 },
      severity: "error",
      why: "only square or vertical videos are classified as Shorts",
      source: YT_SHORTS,
      confidence: "official",
    },
  },

  linkedin: {
    id: "linkedin",
    name: "LinkedIn (organic post)",
    checkedAt: "2026-12-09",
    recommended: { width: 1080, height: 1350, label: "1080×1350 (4:5) or 1080×1920 (9:16)" },
    durationSec: {
      min: { value: 3, severity: "error", why: "under LinkedIn's 3-second minimum (desktop upload)", source: LI_HELP, confidence: "official" },
      max: [{ value: 900, severity: "error", why: "over LinkedIn's 15-minute limit", source: LI_HELP, confidence: "official" }],
    },
    fileSizeBytes: {
      min: { value: 75 * 1024, severity: "error", why: "under LinkedIn's 75 KB minimum", source: LI_HELP, confidence: "official" },
      max: { value: 5 * GB, severity: "error", why: "over LinkedIn's 5 GB limit", source: LI_HELP, confidence: "official" },
    },
    aspect: {
      value: { min: 1 / 2.4, max: 2.4 },
      severity: "error",
      why: "outside LinkedIn's 1:2.4 to 2.4:1 aspect ratio range",
      source: LI_HELP,
      confidence: "official",
    },
    resolution: {
      value: { minShort: 144, minLong: 256, maxShort: 2304, maxLong: 4096 },
      severity: "error",
      why: "outside LinkedIn's 256×144 to 4096×2304 range",
      source: LI_HELP,
      confidence: "official",
    },
  },
};

export const platformIds = Object.keys(platforms);
