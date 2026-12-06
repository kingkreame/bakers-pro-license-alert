import type { Metadata } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import { headers } from "next/headers";
import { BRAND_NAME, TAGLINE } from "@/config";
import { en, es } from "@/content/copy";
import { currentUser } from "@/server/auth";
import { Shell } from "@/components/ui";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });
const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-sans" });

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: BRAND_NAME, template: `%s · ${BRAND_NAME}` },
  description: TAGLINE,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const path = (await headers()).get("x-pathname") ?? "/";
  const locale = path === "/es" || path.startsWith("/es/") ? "es" : "en";
  const user = await currentUser();
  return (
    <html lang={locale} className={`${display.variable} ${sans.variable}`}>
      <body style={{ fontFamily: "var(--font-sans), var(--font-sans)" }}>
        <Shell locale={locale} copy={locale === "es" ? es : en} authed={Boolean(user)}>
          {children}
        </Shell>
      </body>
    </html>
  );
}
