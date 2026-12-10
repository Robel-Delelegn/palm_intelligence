import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@fontsource-variable/manrope";
import "@fontsource-variable/newsreader";
import "maplibre-gl/dist/maplibre-gl.css";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n/language";
import {
  LANGUAGE_COOKIE,
  directionOf,
  resolveLanguage,
} from "@/lib/i18n/languages";

export const metadata: Metadata = {
  title: "PALM — Your farm, in focus",
  description:
    "A clear view of your farm. Explore palm locations and individual tree records with PALM Intelligence.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#193c34",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Render the saved language on the server, so Arabic never flashes as English.
  const saved = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  const language = resolveLanguage(saved);
  return (
    <html lang={language} dir={directionOf(language)}>
      <body>
        <LanguageProvider initialLanguage={language}>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
