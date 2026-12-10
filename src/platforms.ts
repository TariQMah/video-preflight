import type { Limit, PlatformSpec } from "./types.js";

/*
 * Platform limits. Each one names its source and whether that source is the platform's own documentation ("official")
 * or a third-party guide ("reported"). Only official limits are errors. Limits change often: when you update one, update
 * `checkedAt` and the source too. See CONTRIBUTING.md.
 */

const KB = 1024;
const MB = 1024 * KB;
const GB = 1024 * MB;
const CHECKED = "2026-12-09";
const VERTICAL = { min: 9 / 16 - 0.01, max: 9 / 16 + 0.01 };

const SRC = {
  youtubeShorts: "https://support.google.com/youtube/answer/15424877",
  youtubeLength: "https://support.google.com/youtube/answer/71673",
  linkedin: "https://www.linkedin.com/help/linkedin/answer/a548372",
  pinterest: "https://help.pinterest.com/en/article/review-pin-specs",
  metaAdsInstagram: "https://developers.facebook.com/documentation/ads-commerce/instagram/ads-api/reference/media-requirements",
  tiktok: "https://www.vidulk.com/video-specs/tiktok",
    douyin: "https://a.newrank.cn/trade/news/7813",
    douyinUpload: "https://open.douyin.com/platform/resource/docs/openapi/video-management/douyin/create/upload/",
  instagram: "https://sproutsocial.com/insights/social-media-video-specs-guide/",
  facebookReels: "https://www.vidulk.com/video-specs/facebook-reels",
  xiaohongshu: "https://allplatforms.io/blog/rednote-content-specs-2026/",
  x: "https://www.ayrshare.com/docs/media-guidelines/x-twitter",
  socialSpecs: "https://www.revid.ai/social-media-video-specs",
  threads: "https://www.socialpilot.co/insights/social-media-video-sizes-cheat-sheet",
} as const;

const reported = <T>(value: T, why: string, source: string): Limit<T> => ({ value, severity: "warn", why, source, confidence: "reported" });
const official = <T>(value: T, why: string, source: string, severity: "error" | "warn" = "error"): Limit<T> => ({
  value,
  severity,
  why,
  source,
  confidence: "official",
});

export const platforms: Record<string, PlatformSpec> = {
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    checkedAt: CHECKED,
    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16)" },
    durationSec: {
      max: [
        reported(600, "most accounts can upload up to 10 minutes; 60 minutes is only on some accounts", SRC.tiktok),
        { ...reported(3600, "over TikTok's longest upload limit (60 minutes)", SRC.tiktok), severity: "error" },
      ],
    },
    aspect: reported(VERTICAL, "anything other than 9:16 shows with black bars", SRC.tiktok),
    resolution: reported({ minShort: 720 }, "below 720p looks soft in the feed", SRC.tiktok),
  },

    douyin: {
        id: "douyin",
        name: "Douyin (抖音)",
          checkedAt: "2026-12-10",
          recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16)" },
          // Douyin's own upload docs cap videos at 15 minutes; the in-app file-size cap is disputed, so only warn on size.
          durationSec: { max: [official(15 * 60, "over Douyin's 15-minute limit", SRC.douyinUpload)] },
          fileSizeBytes: { max: reported(500 * MB, "guides disagree on the limit (500 MB to 4 GB); under 500 MB uploads most reliably", SRC.douyin) },
          aspect: official(VERTICAL, "Douyin recommends vertical video; anything other than 9:16 shows with black bars", SRC.douyinUpload, "warn"),
          resolution: official({ minShort: 720 }, "below Douyin's recommended 720p minimum", SRC.douyinUpload, "warn"),
    },
  
    "instagram-reels": {
    id: "instagram-reels",
    name: "Instagram Reels",
    checkedAt: CHECKED,

    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16)" },
    durationSec: {
      max: [
        reported(180, "Reels over 3 minutes aren't recommended to new audiences", SRC.instagram),
        { ...reported(1200, "over the 20-minute Reels limit", SRC.instagram), severity: "error" },
      ],
    },
    fileSizeBytes: { max: { ...reported(4 * GB, "over the 4 GB upload limit", SRC.instagram), severity: "error" } },
    aspect: reported(VERTICAL, "anything other than 9:16 is cropped or letterboxed in the Reels tab", SRC.instagram),
    resolution: reported({ minShort: 720 }, "below 720p looks soft", SRC.instagram),
  },

  "instagram-feed": {
    id: "instagram-feed",
    name: "Instagram Feed",
    checkedAt: CHECKED,
    recommended: { width: 1080, height: 1350, label: "1080×1350 (4:5)" },
    durationSec: { min: reported(3, "under the 3-second minimum for feed video", SRC.instagram) },
    fileSizeBytes: { max: reported(4 * GB, "over the 4 GB upload limit", SRC.instagram) },
    aspect: official({ min: 4 / 5 - 0.01, max: 1.91 + 0.01 }, "the feed crops anything outside 1.91:1 to 4:5", SRC.metaAdsInstagram, "warn"),
  },

  "instagram-stories": {
    id: "instagram-stories",
    name: "Instagram Stories",
    checkedAt: CHECKED,
    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16)" },
    durationSec: { max: [reported(60, "Stories longer than 60 seconds are split into separate segments", SRC.instagram)] },
    fileSizeBytes: { max: reported(4 * GB, "over the 4 GB upload limit", SRC.instagram) },
    aspect: reported(VERTICAL, "anything other than 9:16 shows with bars or is cropped", SRC.instagram),
  },

  "facebook-reels": {
    id: "facebook-reels",
    name: "Facebook Reels",
    checkedAt: CHECKED,
    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16)" },
    // No length limit in the app; the Reels Publishing API, which automated posting uses, takes 3 to 90 seconds.
    durationSec: {
      min: reported(3, "the Reels Publishing API needs at least 3 seconds (no minimum in the app)", SRC.facebookReels),
      max: [reported(90, "the Reels Publishing API takes up to 90 seconds (no limit in the app)", SRC.facebookReels)],
    },
    fileSizeBytes: { max: reported(4 * GB, "over the 4 GB limit", SRC.facebookReels) },
    aspect: reported(VERTICAL, "anything other than 9:16 doesn't fill the screen", SRC.facebookReels),
  },

  "youtube-shorts": {
    id: "youtube-shorts",
    name: "YouTube Shorts",
    checkedAt: CHECKED,
    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16)" },
    durationSec: { max: [official(180, "over 3 minutes, so it won't be classified as a Short", SRC.youtubeShorts)] },
    aspect: official({ min: 0, max: 1 }, "only square or vertical videos are classified as Shorts", SRC.youtubeShorts),
  },

  youtube: {
    id: "youtube",
    name: "YouTube (long-form)",
    checkedAt: CHECKED,
    recommended: { width: 1920, height: 1080, label: "1920×1080 (16:9) or larger" },
    durationSec: {
      max: [
        official(15 * 60, "videos over 15 minutes need a verified YouTube account", SRC.youtubeLength, "warn"),
        official(12 * 3600, "over YouTube's 12-hour limit", SRC.youtubeLength),
      ],
    },
    fileSizeBytes: { max: official(256 * GB, "over YouTube's 256 GB limit", SRC.youtubeLength) },
  },

  linkedin: {
    id: "linkedin",
    name: "LinkedIn (organic post)",
    checkedAt: CHECKED,
    recommended: { width: 1080, height: 1350, label: "1080×1350 (4:5) or 1080×1920 (9:16)" },
    durationSec: {
      min: official(3, "under LinkedIn's 3-second minimum (desktop upload)", SRC.linkedin),
      max: [official(900, "over LinkedIn's 15-minute limit", SRC.linkedin)],
    },
    fileSizeBytes: {
      min: official(75 * KB, "under LinkedIn's 75 KB minimum", SRC.linkedin),
      max: official(5 * GB, "over LinkedIn's 5 GB limit", SRC.linkedin),
    },
    aspect: official({ min: 1 / 2.4, max: 2.4 }, "outside LinkedIn's 1:2.4 to 2.4:1 aspect ratio range", SRC.linkedin),
    resolution: official({ minShort: 144, minLong: 256, maxShort: 2304, maxLong: 4096 }, "outside LinkedIn's 256×144 to 4096×2304 range", SRC.linkedin),
  },

  x: {
    id: "x",
    name: "X (Twitter)",
    checkedAt: CHECKED,
    recommended: { width: 1920, height: 1080, label: "1920×1080 (16:9), 1080×1080 (1:1) or 1080×1920 (9:16)" },
    durationSec: {
      min: reported(0.5, "under X's half-second minimum", SRC.x),
      max: [reported(140, "accounts without Premium can post up to 2 minutes 20 seconds", SRC.x)],
    },
    fileSizeBytes: { max: reported(512 * MB, "accounts without Premium can upload up to 512 MB", SRC.x) },
    aspect: reported({ min: 1 / 2.39 - 0.01, max: 2.39 + 0.01 }, "outside X's 1:2.39 to 2.39:1 range", SRC.x),
  },

  xiaohongshu: {
    id: "xiaohongshu",
    name: "Xiaohongshu (RED)",
    checkedAt: CHECKED,
    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16), 1080×1440 (3:4) or 1080×1080 (1:1)" },
    // No official limits found; third-party guides range from 5 to 30 minutes and 500 MB to 5 GB, so only warn.
    durationSec: { max: [reported(15 * 60, "guides disagree on the limit (5 to 30 minutes); 15 minutes is the most common figure", SRC.xiaohongshu)] },
    fileSizeBytes: { max: reported(1 * GB, "guides disagree on the limit (500 MB to 5 GB); under 1 GB uploads most reliably", SRC.xiaohongshu) },
    aspect: reported({ min: 9 / 16 - 0.01, max: 1 + 0.01 }, "notes show vertical (9:16 or 3:4) or square video best", SRC.xiaohongshu),
    resolution: reported({ minShort: 720 }, "below 720p is shown less in the feed", SRC.xiaohongshu),
  },

  pinterest: {
    id: "pinterest",
    name: "Pinterest (video Pin)",
    checkedAt: CHECKED,
    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16) or 1000×1500 (2:3)" },
    durationSec: {
      min: official(4, "under Pinterest's 4-second minimum for video Pins", SRC.pinterest),
      max: [official(15 * 60, "over Pinterest's 15-minute limit for video Pins", SRC.pinterest)],
    },
    fileSizeBytes: { max: reported(2 * GB, "over the reported 2 GB limit", SRC.socialSpecs) },
  },

  "snapchat-spotlight": {
    id: "snapchat-spotlight",
    name: "Snapchat Spotlight",
    checkedAt: CHECKED,
    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16)" },
    durationSec: {
      min: reported(5, "under the reported 5-second minimum", SRC.socialSpecs),
      max: [reported(180, "guides disagree on the limit (3 or 5 minutes); stay under 3 to be safe", SRC.socialSpecs)],
    },
    aspect: reported(VERTICAL, "Spotlight is full-screen vertical; other shapes show with bars", SRC.socialSpecs),
  },

  threads: {
    id: "threads",
    name: "Threads",
    checkedAt: CHECKED,
    recommended: { width: 1080, height: 1920, label: "1080×1920 (9:16) or 1080×1350 (4:5)" },
    durationSec: { max: [reported(300, "guides disagree on the limit (5 or 10 minutes); stay under 5 to be safe", SRC.threads)] },
  },
};

export const platformIds = Object.keys(platforms);

/** Names that stand for several platforms, usable anywhere a platform id is. */
export const platformGroups: Record<string, string[]> = {
  "short-form": ["tiktok", "douyin", "instagram-reels", "youtube-shorts", "facebook-reels", "snapchat-spotlight", "xiaohongshu"],
  meta: ["instagram-reels", "instagram-feed", "instagram-stories", "facebook-reels", "threads"],
  instagram: ["instagram-reels", "instagram-feed", "instagram-stories"],
};

/** Expands groups, drops duplicates and rejects unknown names. */
export function resolvePlatforms(names: string[]): string[] {
  const out = new Set<string>();
  const unknown: string[] = [];
  for (const raw of names) {
    const name = raw.trim().toLowerCase();
    if (!name) continue;
    if (platforms[name]) out.add(name);
    else if (platformGroups[name]) platformGroups[name]!.forEach((id) => out.add(id));
    else unknown.push(raw);
  }
  if (unknown.length) {
    throw new Error(`Unknown platform: ${unknown.join(", ")}. Known: ${platformIds.join(", ")}. Groups: ${Object.keys(platformGroups).join(", ")}`);
  }
  return [...out];
}
