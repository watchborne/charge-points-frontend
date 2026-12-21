import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";

import "../../globals.css";

import { ThemeProvider } from "@/app/components/ThemeProvider";
import { ToastNotification } from "@/app/components/ToastNotification/ToastNotification";
import { CLIENT_MESSAGES, pickMessages } from "@/i18n/client-messages";
import type { Locale } from "@/i18n/locale";
import { routing } from "@/i18n/routing";

import { Footer } from "../(marketing)/layout/Footer";

const inter = Inter({ subsets: ["latin"] });

// No `runtime = "edge"`: Next.js rejects it with generateStaticParams.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const metadata: Metadata = {
  icons: {
    icon: "/favicon.svg",
  },
  title: "Watchborne - Sign up",
  description: "Sign up for the Watchborne Alpha",
};

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function RootLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale as Locale);
  const messages = pickMessages(await getMessages(), CLIENT_MESSAGES.signup);

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider>
          <NextIntlClientProvider messages={messages}>
            <main className="max-w-7xl">
              <div className="min-h-screen lg:grid lg:grid-cols-2">{children}</div>
            </main>

            <Footer />
            <ToastNotification />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
