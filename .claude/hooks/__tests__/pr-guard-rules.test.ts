import { describe, expect, it } from "vitest";

import {
  branchOf,
  chunk,
  findMixedDocAndCode,
  isDocFile,
  isLintableFile,
  parsePullRequestCreation,
  tail,
} from "../pr-guard-rules.mjs";

describe("findMixedDocAndCode", () => {
  it("SHOULD return null WHEN a change only touches code", () => {
    expect(findMixedDocAndCode(["src/app.ts", "src/__tests__/app.test.ts"])).toBeNull();
  });

  it("SHOULD return null WHEN a change only touches markdown, as an ADR or a docs PR does", () => {
    expect(
      findMixedDocAndCode(["docs/ai/decisions/0036-x.md", "CLAUDE.md", "docs/guide.mdx"]),
    ).toBeNull();
  });

  it("SHOULD return both groups WHEN a change touches code and markdown", () => {
    expect(findMixedDocAndCode(["src/app.ts", "CLAUDE.md", "package.json"])).toEqual({
      docs: ["CLAUDE.md"],
      code: ["src/app.ts", "package.json"],
    });
  });

  it("SHOULD treat an ADR next to its implementation as mixed", () => {
    expect(
      findMixedDocAndCode(["docs/ai/decisions/0036-x.md", "src/domain/thing.ts"]),
    ).not.toBeNull();
  });

  it("SHOULD return null WHEN the change is empty", () => {
    expect(findMixedDocAndCode([])).toBeNull();
  });
});

describe("file kinds", () => {
  it.each(["README.md", "docs/a/b.MD", "page.mdx"])("SHOULD see %s as documentation", (path) => {
    expect(isDocFile(path)).toBe(true);
  });

  it.each(["src/a.ts", "notes.markdown.json", "mdfile.mdz"])(
    "SHOULD not see %s as documentation",
    (path) => {
      expect(isDocFile(path)).toBe(false);
    },
  );

  it.each(["a.ts", "a.tsx", "a.js", "a.mjs", "a.cjs", "a.mts"])("SHOULD lint %s", (path) => {
    expect(isLintableFile(path)).toBe(true);
  });

  it.each(["a.json", "a.md", "a.css", "a.tsbuildinfo"])("SHOULD not lint %s", (path) => {
    expect(isLintableFile(path)).toBe(false);
  });
});

describe("parsePullRequestCreation", () => {
  it("SHOULD recognise the GitHub MCP tool and default the base to main", () => {
    expect(
      parsePullRequestCreation("mcp__github__create_pull_request", { head: "feature" }),
    ).toEqual({ base: "main", head: "feature" });
  });

  it("SHOULD take the base the MCP call names", () => {
    expect(
      parsePullRequestCreation("mcp__github__create_pull_request", { base: "develop", head: "x" }),
    ).toEqual({ base: "develop", head: "x" });
  });

  it.each([
    "gh pr create --title t --body b",
    "git push -u origin x && gh pr create --fill",
    "cd repo; gh pr create",
    "GH_TOKEN=abc gh pr create --fill",
    "npm run lint\ngh pr create",
  ])("SHOULD recognise %j as a pull request creation", (command) => {
    expect(parsePullRequestCreation("Bash", { command })).not.toBeNull();
  });

  it.each([
    "gh pr view 12",
    "gh pr create-something",
    'git commit -m "gh pr create"',
    "echo gh pr create",
    "npm test",
  ])("SHOULD ignore %j", (command) => {
    expect(parsePullRequestCreation("Bash", { command })).toBeNull();
  });

  it("SHOULD read --base and --head in their long, short and = forms", () => {
    expect(
      parsePullRequestCreation("Bash", { command: "gh pr create -B develop -H topic" }),
    ).toEqual({ base: "develop", head: "topic" });
    expect(
      parsePullRequestCreation("Bash", { command: "gh pr create --base=release --head=fix" }),
    ).toEqual({ base: "release", head: "fix" });
  });

  it("SHOULD ignore every other tool", () => {
    expect(parsePullRequestCreation("Edit", { command: "gh pr create" })).toBeNull();
    expect(parsePullRequestCreation("Bash", undefined)).toBeNull();
  });
});

describe("branchOf", () => {
  it("SHOULD drop a fork's owner prefix", () => {
    expect(branchOf("someone:topic")).toBe("topic");
  });

  it("SHOULD keep a plain branch name and pass a missing one through", () => {
    expect(branchOf("topic")).toBe("topic");
    expect(branchOf(null)).toBeNull();
  });
});

describe("output helpers", () => {
  it("SHOULD keep only the last lines WHEN the output is long", () => {
    const text = Array.from({ length: 50 }, (_, index) => `line ${index + 1}`).join("\n");
    const shortened = tail(text, 5);

    expect(shortened.split("\n")).toEqual([
      "... (45 earlier lines omitted)",
      "line 46",
      "line 47",
      "line 48",
      "line 49",
      "line 50",
    ]);
  });

  it("SHOULD return a short output as is", () => {
    expect(tail("a\nb\n", 5)).toBe("a\nb");
  });

  it("SHOULD split a list into groups of at most the given size", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });
});
