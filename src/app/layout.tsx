import type { Metadata, Viewport } from "next";
import { ThemeSync } from "@/components/theme/ThemeSync";
import { DEFAULT_THEME, THEME_COLORS, themeScript } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Log",
  description: "Personal daily log",
  applicationName: "Log",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme={DEFAULT_THEME} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content={THEME_COLORS[DEFAULT_THEME]} />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
