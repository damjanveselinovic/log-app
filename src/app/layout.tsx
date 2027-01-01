import type { Metadata, Viewport } from "next";
import { ThemeSync } from "@/components/theme/ThemeSync";
import { DEFAULT_THEME, THEME_COLORS, themeScript } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Log",
  description: "Personal daily log",
  applicationName: "Log",
  robots: { index: false, follow: false },
  // manifest.ts is linked automatically. Icons live in /public/icons (outside the auth proxy).
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
  },
  // Installed on the iPhone home screen: full screen, named "Log". The status bar
  // follows the theme-color meta tag, which the theme toggle keeps in step.
  appleWebApp: { capable: true, title: "Log", statusBarStyle: "default" },
  formatDetection: { telephone: false },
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
