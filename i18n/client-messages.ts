import type { AbstractIntlMessages } from "next-intl";

/**
 * The translations each root layout hands to its Client Components, as
 * top-level namespaces or dotted subtrees. Server Components read the full
 * catalogue on the server and need none of this.
 *
 * `NextIntlClientProvider` without `messages` serializes the whole catalogue
 * into every page's HTML and RSC payload, `/login` included. A key missing
 * from these lists renders as the raw key: `__tests__/client-messages.test.ts`
 * checks each list against the keys the layout's client code references.
 */
export const CLIENT_MESSAGES = {
  // The dashboard preview renders the app's charge point panels.
  marketing: ["appName", "layout", "common", "contactPage", "appPage.chargePoints"],
  app: ["appName", "layout", "common", "errors", "appPage"],
  login: ["appName", "layout", "loginPage"],
  signup: ["appName", "layout", "signupPage"],
  notFound: ["appName", "layout"],
} as const satisfies Record<string, readonly string[]>;

/** The subset of `messages` at `paths` (`"layout"`, `"appPage.chargePoints"`). */
export function pickMessages(
  messages: AbstractIntlMessages,
  paths: readonly string[],
): AbstractIntlMessages {
  const picked: AbstractIntlMessages = {};

  for (const path of paths) {
    const keys = path.split(".");
    let source: AbstractIntlMessages | string | undefined = messages;
    let target = picked;

    keys.forEach((key, index) => {
      if (source === undefined || typeof source === "string") return;
      source = source[key];
      if (source === undefined) return;

      if (index === keys.length - 1) {
        target[key] = source;
        return;
      }

      const existing = target[key];
      const next: AbstractIntlMessages = typeof existing === "object" ? existing : {};
      target[key] = next;
      target = next;
    });
  }

  return picked;
}
