# video-preflight

Check a video against **TikTok, Instagram Reels, YouTube Shorts and LinkedIn** limits before you post it.

```
$ npx video-preflight check launch.mp4

launch.mp4
  1920×1080 (16:9) · 200s · 30 fps · h264/aac · -36.8 LUFS
  ⚠ TikTok                   aspect ratio 16:9: anything other than 9:16 shows with black bars (reported, not from the platform's own docs)
  ⚠ Instagram Reels          duration 3m 20s, max 3m: Reels over 3 minutes aren't recommended to new audiences (reported, …)
  ✗ YouTube Shorts           duration 3m 20s, max 3m: over 3 minutes, so it won't be classified as a Short
  ✗ YouTube Shorts           aspect ratio 16:9: only square or vertical videos are classified as Shorts
  ✓ LinkedIn (organic post)  ok
  ⚠ All platforms            loudness -36.8 LUFS: aim for about -14 LUFS, or it will sound quiet next to other videos
```

It's built for pipelines that make a lot of video (AI generation, batch exports, editors run by agents) and need a quick yes or no before upload.

## What it checks

| Check | How |
|---|---|
| Duration, file size | Per platform, from `ffprobe` |
| Aspect ratio, resolution | Per platform, using the displayed size (phone videos stored rotated are handled) |
| Video and audio codec | H.264 or HEVC, and AAC, upload most reliably |
| Frame rate | 24 to 60 fps |
| Loudness and true peak | EBU R128 with FFmpeg's `ebur128` filter. Aim for about -14 LUFS and under -1 dBTP |

**Errors and warnings.** ✗ means the platform will reject the video, or put it in a different category (for example, not a Short). ⚠ means it will probably look or sound worse. Only limits from a platform's own documentation are errors. Limits that come from third-party guides, or that vary by account, are warnings and say so. Every limit links to its source in [src/platforms.ts](src/platforms.ts), with the date it was last checked.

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
video-preflight check <video...> [--for tiktok,reels,shorts,linkedin] [--json] [--no-loudness] [--strict]
video-preflight platforms
```

- `--for`: which platforms to check (default: all).
- `--json`: machine-readable output.
- `--no-loudness`: skip the loudness measurement, which decodes the whole audio track.
- `--strict`: fail on warnings too.

Exit codes: `0` all passed, `1` a video failed, `2` usage or tool error. Use it in CI or in a script before uploading:

```sh
video-preflight check out/*.mp4 --for shorts,reels || exit 1
```

## Library

```ts
import { preflight } from "video-preflight";

const { ok, findings, info } = await preflight("clip.mp4", { platforms: ["shorts", "tiktok"] });
if (!ok) console.log(findings.filter((f) => f.severity === "error"));
```

The checks also run without touching a file, if you already know the video's properties:

```ts
import { checkVideo } from "video-preflight";

checkVideo({ file: "x", sizeBytes: 9e6, durationSec: 200, width: 1920, height: 1080, fps: 30, videoCodec: "h264", audioCodec: "aac", hasAudio: true }, ["shorts"]);
```

## Use it from an AI agent

[skills/video-preflight/SKILL.md](skills/video-preflight/SKILL.md) is an agent skill for Claude Code and other agents that read `SKILL.md` files. It tells the agent to run the check before handing a video back, and how to fix what it finds with FFmpeg. Copy the folder into your agent's skills directory, such as `~/.claude/skills/`.

## Limits change

Platforms change their limits often, and third-party guides disagree. If a limit is wrong or out of date, please [open an issue](https://github.com/sarahyeoh14/video-preflight/issues/new?template=platform-limit.yml) or a pull request with a link to the source. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
