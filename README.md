# video-preflight

Check a video against social platform limits before you post it: **TikTok, Douyin (抖音), Instagram (Reels, Feed, Stories), Facebook Reels, YouTube (Shorts and long-form), LinkedIn, X, Xiaohongshu (RED), Pinterest, Snapchat Spotlight and Threads.**

```
$ npx video-preflight check launch.mp4 --for short-form,youtube,linkedin

launch.mp4
  1920×1080 (16:9) · 200s · 30 fps · h264/aac · -36.8 LUFS
  ⚠ TikTok                   aspect ratio 16:9: anything other than 9:16 shows with black bars (reported)
⚠ Douyin (抖音)            aspect ratio 16:9: Douyin recommends vertical video; anything other than 9:16 shows with black bars
  ⚠ Instagram Reels          duration 3m 20s, max 3m: Reels over 3 minutes aren't recommended to new audiences (reported)
  ⚠ Instagram Reels          aspect ratio 16:9: anything other than 9:16 is cropped or letterboxed in the Reels tab (reported)
  ✗ YouTube Shorts           duration 3m 20s, max 3m: over 3 minutes, so it won't be classified as a Short
  ✗ YouTube Shorts           aspect ratio 16:9: only square or vertical videos are classified as Shorts
  ⚠ Facebook Reels           duration 3m 20s, max 1m 30s: the Reels Publishing API takes up to 90 seconds (no limit in the app) (reported)
  ⚠ Facebook Reels           aspect ratio 16:9: anything other than 9:16 doesn't fill the screen (reported)
  ⚠ Snapchat Spotlight       duration 3m 20s, max 3m: guides disagree on the limit (3 or 5 minutes); stay under 3 to be safe (reported)
  ⚠ Snapchat Spotlight       aspect ratio 16:9: Spotlight is full-screen vertical; other shapes show with bars (reported)
  ⚠ Xiaohongshu (RED)        aspect ratio 16:9: notes show vertical (9:16 or 3:4) or square video best (reported)
  ✓ YouTube (long-form)      ok
  ✓ LinkedIn (organic post)  ok
  ⚠ All platforms            loudness -36.8 LUFS: aim for about -14 LUFS, or it will sound quiet next to other videos
```

It's built for pipelines that make a lot of video (AI generation, batch exports, editors run by agents) and need a quick yes or no before upload.

## Platforms

| id | Platform | Errors from official docs | Warnings (reported or advice) |
|---|---|---|---|
| `tiktok` | TikTok | | length, 9:16, 720p |
| `douyin` | Douyin (抖音) | 15 min | 500 MB, 9:16, 720p |
| `instagram-reels` | Instagram Reels | | 3 min reach, 20 min, 4 GB, 9:16 |
| `instagram-feed` | Instagram Feed | | 1.91:1 to 4:5, 3 s, 4 GB |
| `instagram-stories` | Instagram Stories | | 60 s split, 9:16 |
| `facebook-reels` | Facebook Reels | | 3 to 90 s via the API, 4 GB, 9:16 |
| `youtube-shorts` | YouTube Shorts | 3 min, square or vertical | |
| `youtube` | YouTube (long-form) | 12 h, 256 GB | over 15 min needs verification |
| `linkedin` | LinkedIn (organic) | 3 s to 15 min, 75 KB to 5 GB, 1:2.4 to 2.4:1, 256×144 to 4096×2304 | |
| `x` | X (Twitter) | | 140 s and 512 MB without Premium, 1:2.39 to 2.39:1 |
| `xiaohongshu` | Xiaohongshu (RED) | | length, 1 GB, 9:16 to 1:1, 720p. No official limits are published, so only warnings |
| `pinterest` | Pinterest (video Pin) | 4 s to 15 min | 2 GB |
| `snapchat-spotlight` | Snapchat Spotlight | | 5 s to 3 min, 9:16 |
| `threads` | Threads | | 5 min |

Groups: `short-form` (TikTok, Reels, Shorts, Facebook Reels, Spotlight, Xiaohongshu, Douyin), `meta` (Instagram, Facebook Reels, Threads) and `instagram`.

WeChat Channels (视频号), Bilibili, Kuaishou and others are wanted, but they need a source for their limits. See [CONTRIBUTING.md](CONTRIBUTING.md).

## What it checks

| Check | How |
|---|---|
| Duration, file size | Per platform, from `ffprobe` |
| Aspect ratio, resolution | Per platform, using the displayed size (phone videos stored rotated are handled) |
| Video and audio codec | H.264 or HEVC, and AAC, upload most reliably |
| Frame rate | 24 to 60 fps |
| Loudness and true peak | EBU R128 with FFmpeg's `ebur128` filter. Aim for about -14 LUFS and under -1 dBTP |

**Errors and warnings.** ✗ means the platform will reject the video, or put it in a different category (for example, not a Short). ⚠ means it will probably look or sound worse. Only limits from a platform's own documentation are errors. Limits that come from third-party guides, or that vary by account, are warnings marked **(reported)**. Every limit links to its source in [src/platforms.ts](src/platforms.ts), with the date it was last checked.

## Install

Needs Node.js 20.16+ and [FFmpeg](https://ffmpeg.org/download.html) (`brew install ffmpeg`, `apt install ffmpeg`, `winget install ffmpeg`).

```sh
npx video-preflight check video.mp4          # no install
npm install -g video-preflight               # or install the command
npm install video-preflight                  # or use it as a library
```

If FFmpeg isn't on your `PATH`, set `FFPROBE_PATH` and `FFMPEG_PATH`.

## Command line

```sh
video-preflight check <video...> [--for short-form,linkedin] [--json] [--no-loudness] [--strict]
video-preflight platforms
```

- `--for`: platforms or groups to check, comma-separated (default: all). `video-preflight platforms` lists them.
- `--json`: machine-readable output.
- `--no-loudness`: skip the loudness measurement, which decodes the whole audio track.
- `--strict`: fail on warnings too.

Exit codes: `0` all passed, `1` a video failed, `2` usage or tool error. Use it in CI or in a script before uploading:

```sh
video-preflight check out/*.mp4 --for youtube-shorts,instagram-reels || exit 1
```

## Library

```ts
import { preflight } from "video-preflight";

const { ok, findings, info } = await preflight("clip.mp4", { platforms: ["short-form"] });
if (!ok) console.log(findings.filter((f) => f.severity === "error"));
```

The checks also run without touching a file, if you already know the video's properties:

```ts
import { checkVideo } from "video-preflight";

checkVideo({ file: "x", sizeBytes: 9e6, durationSec: 200, width: 1920, height: 1080, fps: 30, videoCodec: "h264", audioCodec: "aac", hasAudio: true }, ["youtube-shorts"]);
```

## Use it from an AI agent

[skills/video-preflight/SKILL.md](skills/video-preflight/SKILL.md) is an agent skill for Claude Code and other agents that read `SKILL.md` files. It tells the agent to run the check before handing a video back, and how to fix what it finds with FFmpeg. Copy the folder into your agent's skills directory, such as `~/.claude/skills/`.

## Limits change

Platforms change their limits often, and third-party guides disagree. If a limit is wrong or out of date, please [open an issue](https://github.com/sarahyeoh14/video-preflight/issues/new?template=platform-limit.yml) or a pull request with a link to the source. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
