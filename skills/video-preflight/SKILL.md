---
name: video-preflight
description: Check a finished video against TikTok, Douyin, Instagram, Facebook, YouTube, LinkedIn, X, Xiaohongshu, Pinterest, Snapchat and Threads limits (length, file size, aspect ratio, resolution, codecs, loudness) before handing it back or uploading it. Use after rendering, generating or editing any video meant for social media, or when someone asks whether a video is ready to post.
---

# video-preflight

Before you hand back a video meant for social media, check it:

```sh
npx -y video-preflight check <file> --for <platforms> --json
```

- `--for`: the platforms the person named, comma-separated: `tiktok`, `douyin`, `instagram-reels`, `instagram-feed`, `instagram-stories`, `facebook-reels`, `youtube-shorts`, `youtube`, `linkedin`, `x`, `xiaohongshu`, `pinterest`, `snapchat-spotlight`, `threads`, or the groups `short-form`, `meta`, `instagram`. If they didn't say, use `short-form` for a vertical video and leave `--for` out otherwise.
- Needs FFmpeg. If `ffprobe` is missing, tell the person to install FFmpeg instead of guessing the video's properties.
- Exit code `0`: no errors. `1`: at least one error. `2`: the file or tool could not be read.

## Reading the result

Each finding has a `severity`:

- `error`: the platform will reject the video, or put it in a different category (for example, not a Short). Fix it before calling the video done.
- `warn`: it will likely look or sound worse. Fix it if it's cheap, otherwise mention it.
- `info`: just tell the person.

A message marked "reported" comes from third-party guides, not the platform's own docs. Say so when you pass it on.

## Common fixes with FFmpeg

| Finding | Fix |
|---|---|
| Too long | `ffmpeg -i in.mp4 -t 179 -c copy out.mp4` (re-encode if the cut has to be frame-accurate) |
| Landscape for a vertical platform | Crop: `-vf "crop=ih*9/16:ih,scale=1080:1920"`. Or pad: `-vf "scale=1080:-2,pad=1080:1920:(ow-iw)/2:(oh-ih)/2"` |
| Loudness far from -14 LUFS, or true peak above -1 dBTP | `-af loudnorm=I=-14:TP=-1.5:LRA=11` |
| Codec other than H.264/AAC | `-c:v libx264 -pix_fmt yuv420p -c:a aac -b:a 192k` |
| Frame rate outside 24–60 | `-r 30` |

Ask before cropping: it cuts off content. Padding keeps everything but adds bars. Run the check again after fixing.
