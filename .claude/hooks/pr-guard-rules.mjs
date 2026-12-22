// Pure rules behind the pull-request guard (pr-guard.mjs). No I/O here, so every
// rule is unit-tested without git, Prettier or ESLint.

const DOC_FILE = /\.mdx?$/i;
const LINTABLE_FILE = /\.[cm]?[jt]sx?$/;
const PULL_REQUEST_TOOL = "mcp__github__create_pull_request";
// `gh pr create` in command position: first word, or right after `&&`, `||`, `;`,
// `|`, `(` or a newline, optionally preceded by VAR=value assignments. A quoted
// mention (`git commit -m "gh pr create"`) is not a command.
const GH_PR_CREATE = /(?:^|&&|\|\||[;|(\n])\s*(?:\w+=\S+\s+)*gh\s+pr\s+create(?=\s|$)/;
const DEFAULT_BASE = "main";

export const isDocFile = (path) => DOC_FILE.test(path);

export const isLintableFile = (path) => LINTABLE_FILE.test(path);

/**
 * A pull request ships documentation or code, never both: the docs describing a
 * change go in their own PR, after the code they describe. An ADR is documentation
 * too, so it travels alone, ahead of the implementation.
 *
 * Returns `null` when the change is clean, otherwise the two offending groups.
 */
export const findMixedDocAndCode = (paths) => {
  const docs = paths.filter(isDocFile);
  const code = paths.filter((path) => !isDocFile(path));
  return docs.length > 0 && code.length > 0 ? { docs, code } : null;
};

const optionValue = (command, long, short) => {
  const match = command.match(new RegExp(`(?:--${long}|-${short})(?:=|\\s+)(\\S+)`));
  return match ? match[1] : null;
};

/**
 * What a tool call asks GitHub to open, or `null` when it is not a pull request
 * creation. `head` is `null` when the call does not name one (the current branch).
 */
export const parsePullRequestCreation = (toolName, toolInput) => {
  if (toolName === PULL_REQUEST_TOOL) {
    return { base: toolInput?.base || DEFAULT_BASE, head: toolInput?.head || null };
  }
  const command = toolName === "Bash" ? toolInput?.command : null;
  if (typeof command !== "string" || !GH_PR_CREATE.test(command)) return null;
  return {
    base: optionValue(command, "base", "B") ?? DEFAULT_BASE,
    head: optionValue(command, "head", "H"),
  };
};

/** `owner:branch` (a fork's notation) and `branch` both name the branch. */
export const branchOf = (head) => (head && head.includes(":") ? head.split(":").pop() : head);

export const describeMixedChange = ({ docs, code }) =>
  [
    "This pull request mixes documentation and code. Split it:",
    "  1. an ADR (docs/ai/decisions) on its own, if the change needs one;",
    "  2. the implementation PR(s), without any .md file;",
    "  3. one documentation PR that updates the .md files (CLAUDE.md, docs/, READMEs).",
    "",
    `Documentation (${docs.length}):`,
    ...docs.map((path) => `  - ${path}`),
    `Code (${code.length}):`,
    ...code.slice(0, 15).map((path) => `  - ${path}`),
    ...(code.length > 15 ? [`  ... and ${code.length - 15} more`] : []),
    "",
    "Do not bypass this check. If the split is genuinely impossible, ask the user.",
  ].join("\n");

/** Keeps a tool's output readable once relayed as an error message. */
export const tail = (text, maxLines = 40) => {
  const lines = text.trim().split("\n");
  return lines.length <= maxLines
    ? lines.join("\n")
    : [`... (${lines.length - maxLines} earlier lines omitted)`, ...lines.slice(-maxLines)].join(
        "\n",
      );
};

export const chunk = (items, size) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
