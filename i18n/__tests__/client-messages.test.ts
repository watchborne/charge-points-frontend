import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CLIENT_MESSAGES, pickMessages } from "../client-messages";

const ROOT = resolve(__dirname, "../..");

const LAYOUT_DIRECTORIES: Record<keyof typeof CLIENT_MESSAGES, string> = {
  marketing: "app/[locale]/(marketing)",
  app: "app/[locale]/app",
  login: "app/[locale]/login",
  signup: "app/[locale]/signup",
  notFound: "app/[locale]/404",
};

const ROUTE_FILE = /^(layout|page|not-found|error|loading|template)\.tsx$/;
const IMPORT = /(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;
// A string or template literal starting with a dotted identifier path:
// "layout.navbar.title", `appPage.sites.${key}`.
const KEY_LITERAL = /["'`]([A-Za-z]\w*(?:\.\w+)*)(?=\.\$\{|["'`.])/g;
const NAMESPACES = Object.keys(fr);

const resolveImport = (from: string, specifier: string): string | null => {
  let base: string;
  if (specifier.startsWith("@/")) base = join(ROOT, specifier.slice(2));
  else if (specifier.startsWith(".")) base = resolve(dirname(from), specifier);
  else return null;

  const candidates = [base, `${base}.tsx`, `${base}.ts`, `${base}/index.tsx`, `${base}/index.ts`];
  return (
    candidates.find(
      (candidate) =>
        /\.tsx?$/.test(candidate) && existsSync(candidate) && statSync(candidate).isFile(),
    ) ?? null
  );
};

const reachableFrom = (entries: string[]): Set<string> => {
  const seen = new Set<string>();
  const pending = [...entries];
  while (pending.length > 0) {
    const file = pending.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const match of readFileSync(file, "utf8").matchAll(IMPORT)) {
      const target = resolveImport(file, match[1] ?? match[2]);
      if (target && !target.includes("__tests__")) pending.push(target);
    }
  }
  return seen;
};

const routeFiles = (directory: string): string[] =>
  readdirSync(join(ROOT, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : routeFiles(path);
    return ROUTE_FILE.test(entry.name) ? [join(ROOT, path)] : [];
  });

const isClientModule = (file: string) => /^\s*["']use client["']/.test(readFileSync(file, "utf8"));

/** Every message key the layout's Client Components (and what they import) reference. */
const clientKeys = (directory: string): string[] => {
  const clientEntries = [...reachableFrom(routeFiles(directory))].filter(isClientModule);
  const keys = new Set<string>();
  for (const file of reachableFrom(clientEntries)) {
    for (const match of readFileSync(file, "utf8").matchAll(KEY_LITERAL)) {
      if (NAMESPACES.includes(match[1].split(".")[0])) keys.add(match[1]);
    }
  }
  return [...keys];
};

// A template prefix (`appPage.${section}`) needs its whole subtree, so a key
// is covered only by itself or an ancestor.
const isCovered = (key: string, paths: readonly string[]) =>
  paths.some((path) => key === path || key.startsWith(`${path}.`));

describe("CLIENT_MESSAGES", () => {
  // A key left out renders as the raw key in the UI, with no error at build time.
  it.each(Object.entries(LAYOUT_DIRECTORIES))(
    "SHOULD cover every key the client code of the %s layout references",
    (scope, directory) => {
      const paths = CLIENT_MESSAGES[scope as keyof typeof CLIENT_MESSAGES];

      const missing = clientKeys(directory).filter((key) => !isCovered(key, paths));

      expect(missing).toEqual([]);
    },
  );

  it.each([
    ["fr", fr],
    ["en", en],
  ])("SHOULD only name paths that exist WHEN read against %s", (_locale, messages) => {
    for (const paths of Object.values(CLIENT_MESSAGES)) {
      for (const path of paths) {
        const value = path
          .split(".")
          .reduce<unknown>((node, key) => (node as Record<string, unknown>)?.[key], messages);
        expect(value, path).toBeDefined();
      }
    }
  });
});

describe("pickMessages", () => {
  const messages = {
    appName: "Watchborne",
    layout: { footer: "Footer" },
    appPage: { sites: { title: "Sites" }, chargePoints: { title: "Charge points" } },
  };

  it("SHOULD keep only the named namespaces and subtrees WHEN given dotted paths", () => {
    expect(pickMessages(messages, ["appName", "appPage.chargePoints"])).toEqual({
      appName: "Watchborne",
      appPage: { chargePoints: { title: "Charge points" } },
    });
  });

  it("SHOULD merge sibling subtrees under one namespace WHEN several share a prefix", () => {
    expect(pickMessages(messages, ["appPage.sites", "appPage.chargePoints"])).toEqual({
      appPage: messages.appPage,
    });
  });

  it("SHOULD skip a path WHEN it is not in the messages", () => {
    expect(pickMessages(messages, ["layout", "missing"])).toEqual({ layout: messages.layout });
  });
});
