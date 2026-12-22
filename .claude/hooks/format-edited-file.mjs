#!/usr/bin/env node
// PostToolUse hook: formats a file with the repository's own Prettier right after
// the model edits it, so no pull request ever fails on formatting. It never blocks:
// a missing install, an ignored or unsupported file all leave the file untouched.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import process from "node:process";

const main = () => {
  const payload = JSON.parse(readFileSync(0, "utf8") || "{}");
  const filePath = payload.tool_input?.file_path;
  if (typeof filePath !== "string") return;

  const cwd = process.env.CLAUDE_PROJECT_DIR || payload.cwd || process.cwd();
  const absolute = isAbsolute(filePath) ? filePath : resolve(cwd, filePath);
  const inside = relative(cwd, absolute);
  if (inside.startsWith("..") || isAbsolute(inside)) return;
  if (inside.split(sep).includes("node_modules")) return;

  const prettier = join(cwd, "node_modules", ".bin", "prettier");
  if (!existsSync(prettier) || !existsSync(absolute)) return;

  spawnSync(prettier, ["--write", "--ignore-unknown", "--log-level", "silent", absolute], {
    cwd,
    stdio: "ignore",
  });
};

try {
  main();
} catch {
  // A formatter must never get in the way of an edit.
}
