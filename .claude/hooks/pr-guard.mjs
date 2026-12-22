#!/usr/bin/env node
// PreToolUse hook: refuses to open a pull request (`gh pr create` or the GitHub MCP
// `create_pull_request`) unless the branch is ready, so the rule is enforced by the
// harness instead of by a prompt the model may forget:
//
//   1. the PR holds documentation or code, never both (see findMixedDocAndCode);
//   2. every changed file passes Prettier, and every changed script passes ESLint.
//
// Exit 2 blocks the call and hands stderr back to the model; exit 0 lets it through.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

import {
  branchOf,
  chunk,
  describeMixedChange,
  findMixedDocAndCode,
  isLintableFile,
  parsePullRequestCreation,
  tail,
} from "./pr-guard-rules.mjs";

const FILES_PER_COMMAND = 200;

const block = (message) => {
  process.stderr.write(`${message}\n`);
  process.exit(2);
};

const run = (command, args, cwd) =>
  spawnSync(command, args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });

const resolvesToCommit = (cwd, ref) =>
  run("git", ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], cwd).status === 0;

const firstResolvable = (cwd, refs) => refs.find((ref) => resolvesToCommit(cwd, ref));

const changedFiles = (cwd, { base, head }) => {
  const baseRef = firstResolvable(cwd, [`origin/${base}`, base]);
  const headName = branchOf(head);
  const headRef = headName
    ? firstResolvable(cwd, [`origin/${headName}`, headName, "HEAD"])
    : "HEAD";
  if (!baseRef || !headRef) {
    block(`Cannot compare the branch with ${base}: run \`git fetch origin ${base}\` first.`);
  }
  // Three dots: only what the branch adds since it left the base.
  const diff = run(
    "git",
    ["diff", "--name-only", "--diff-filter=d", "-z", `${baseRef}...${headRef}`],
    cwd,
  );
  if (diff.status !== 0) {
    block(
      `Cannot list the changed files (${diff.stderr.trim()}). ` +
        `A shallow clone has no merge base: run \`git fetch --deepen=200 origin ${base}\`.`,
    );
  }
  return diff.stdout.split("\0").filter(Boolean);
};

const toolPath = (cwd, name) => {
  const path = join(cwd, "node_modules", ".bin", name);
  return existsSync(path) ? path : null;
};

const check = (cwd, tool, args, files) =>
  chunk(files, FILES_PER_COMMAND)
    .map((group) => run(tool, [...args, ...group], cwd))
    .filter((result) => result.status !== 0)
    .map((result) => `${result.stdout}${result.stderr}`);

const main = () => {
  const payload = JSON.parse(readFileSync(0, "utf8") || "{}");
  const target = parsePullRequestCreation(payload.tool_name, payload.tool_input);
  if (!target) return;

  const cwd = process.env.CLAUDE_PROJECT_DIR || payload.cwd || process.cwd();
  const files = changedFiles(cwd, target);
  if (files.length === 0) return;

  const problems = [];

  const mixed = findMixedDocAndCode(files);
  if (mixed) problems.push(describeMixedChange(mixed));

  const prettier = toolPath(cwd, "prettier");
  const eslint = toolPath(cwd, "eslint");
  if (!prettier || !eslint) {
    block("Prettier and ESLint are not installed: run `npm ci`, then retry.");
  }

  const unformatted = check(cwd, prettier, ["--check", "--ignore-unknown"], files);
  if (unformatted.length > 0) {
    problems.push(
      `Prettier would reformat some changed files. Run \`npx prettier --write\` on them:\n${tail(unformatted.join("\n"))}`,
    );
  }

  const lintable = files.filter(isLintableFile);
  const lintErrors = check(cwd, eslint, ["--no-warn-ignored"], lintable);
  if (lintErrors.length > 0) {
    problems.push(
      `ESLint reports errors on changed files. Run \`npx eslint --fix\` on them:\n${tail(lintErrors.join("\n"))}`,
    );
  }

  if (problems.length > 0) block(problems.join("\n\n"));
};

main();
