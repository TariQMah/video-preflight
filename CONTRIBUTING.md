# Contributing

Thanks for helping. The most useful contributions are **keeping platform limits correct** and **adding platforms**.

## Update or add a platform limit

All limits live in [src/platforms.ts](src/platforms.ts). Each one has:

- `value` and `why`: the limit, and the short reason shown to users.
- `source`: a link where anyone can check it.
- `confidence`: `"official"` if the source is the platform's own help or developer docs, `"reported"` otherwise.
- `severity`: `"error"` only when the platform rejects the file or puts it in a different category, and the source is official. Use `"warn"` for everything else. A reported limit that is an error has to be listed in the test in `test/check.test.ts`, so that choice is always deliberate.

When you change a limit, update the platform's `checkedAt` date and add or adjust a test in `test/check.test.ts`.

## Add a platform

Add an entry to `platforms` in [src/platforms.ts](src/platforms.ts) and, if it fits, to a group in `platformGroups`. Every limit needs a source link. If you can only find third-party guides, use `reported(...)` so it stays a warning. Douyin, WeChat Channels (视频号), Bilibili and Kuaishou are especially wanted, and a link to the platform's own creator help (in Chinese is fine) is the most useful thing you can add.

## Add a check

Checks that depend on the platform go in `checkPlatform`, and checks that apply to every platform go in `checkCommon` (both in [src/check.ts](src/check.ts)). Both are pure functions of `VideoInfo`, so they can be tested without video files.

## Development

```sh
npm install
npm test          # unit tests, plus integration tests on generated clips when FFmpeg is installed
npm run typecheck
npm run build
node dist/cli.js check some-video.mp4
```

Keep pull requests small and focused. Say how you tested the change, and link the source for any limit you add or change.
