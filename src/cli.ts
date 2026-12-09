#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { ratioLabel } from "./check.js";
import { preflight, type PreflightResult } from "./index.js";
import { platformGroups, platformIds, platforms, resolvePlatforms } from "./platforms.js";
import type { Finding } from "./types.js";

const USAGE = `Usage: video-preflight check <video...> [options]
       video-preflight platforms

Checks videos against social platform limits (TikTok, Instagram, Facebook, YouTube, LinkedIn, X, Xiaohongshu,
Pinterest, Snapchat, Threads) before you post.

Options:
  --for <ids>       Platforms or groups to check, comma-separated (default: all).
                    Groups: ${Object.keys(platformGroups).join(", ")}. List platforms with: video-preflight platforms
  --json            Print results as JSON
  --no-loudness     Skip the loudness measurement (faster on long videos)
  --strict          Exit with code 1 on warnings too, not only errors
  -h, --help        Show this help
  -v, --version     Show the version

Exit code: 0 when every video passes, 1 when a video fails, 2 on a usage or tool error.
Needs FFmpeg (ffprobe and ffmpeg) on PATH, or FFPROBE_PATH and FFMPEG_PATH.`;

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code: number, s: string) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s);
const ICON = { error: paint(31, "✗"), warn: paint(33, "⚠"), info: paint(36, "i") } as const;

function version(): string {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
  return pkg.version;
}

function render(r: PreflightResult, ids: string[]): string {
  const { info } = r;
  const lines = [paint(1, info.file)];
  const facts = [
    `${info.width}×${info.height} (${ratioLabel(info.width, info.height)})`,
    `${Math.round(info.durationSec * 10) / 10}s`,
    info.fps ? `${info.fps} fps` : null,
    [info.videoCodec, info.audioCodec].filter(Boolean).join("/"),
    typeof info.loudnessLufs === "number" ? `${info.loudnessLufs} LUFS` : null,
  ].filter(Boolean);
  lines.push(`  ${facts.join(" · ")}`);
  const byPlatform = (id: string) => r.findings.filter((f) => f.platform === id);
  for (const id of ids) {
    const fs = byPlatform(id);
    const name = platforms[id]!.name.padEnd(24);
    if (!fs.length) lines.push(`  ${paint(32, "✓")} ${name} ok`);
    for (const f of fs) lines.push(`  ${ICON[f.severity]} ${name} ${f.message}`);
  }
  for (const f of byPlatform("all")) lines.push(`  ${ICON[f.severity]} ${"All platforms".padEnd(24)} ${f.message}`);
  return lines.join("\n");
}

const failed = (fs: Finding[], strict: boolean) => fs.some((f) => f.severity === "error" || (strict && f.severity === "warn"));

async function main(argv: string[]): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      allowNegative: true,
      options: {
        for: { type: "string" },
        json: { type: "boolean", default: false },
        loudness: { type: "boolean", default: true },
        strict: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "v", default: false },
      },
    });
  } catch (err) {
    console.error(`${(err as Error).message}\n\n${USAGE}`);
    return 2;
  }
  const { values: o, positionals } = parsed;
  if (o.version) return console.log(version()), 0;
  const [cmd, ...files] = positionals;
  if (o.help || !cmd) return console.log(USAGE), cmd || o.help ? 0 : 2;

  if (cmd === "platforms") {
    for (const p of Object.values(platforms)) console.log(`${p.id.padEnd(19)} ${p.name.padEnd(24)} ${p.recommended.label}`);
    console.log("\nGroups:");
    for (const [g, ids] of Object.entries(platformGroups)) console.log(`${g.padEnd(19)} ${ids.join(", ")}`);
    return 0;
  }
  if (cmd !== "check") {
    console.error(`Unknown command: ${cmd}\n\n${USAGE}`);
    return 2;
  }
  if (!files.length) {
    console.error(`Give at least one video file.\n\n${USAGE}`);
    return 2;
  }

  let ids: string[];
  try {
    ids = o.for ? resolvePlatforms(o.for.split(",")) : platformIds;
  } catch (err) {
    console.error((err as Error).message);
    return 2;
  }

  const results: PreflightResult[] = [];
  let toolFailure = false;
  for (const file of files) {
    try {
      results.push(await preflight(file, { platforms: ids, loudness: o.loudness }));
    } catch (err) {
      toolFailure = true;
      console.error((err as Error).message);
    }
  }

  if (o.json) console.log(JSON.stringify(results, null, 2));
  else if (results.length) console.log(results.map((r) => render(r, ids)).join("\n\n"));

  if (toolFailure) return 2;
  return results.some((r) => failed(r.findings, o.strict)) ? 1 : 0;
}

main(process.argv.slice(2)).then(
  (code) => (process.exitCode = code),
  (err) => {
    console.error(err);
    process.exitCode = 2;
  },
);
