import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import Providers from "@/components/Providers";
import { BRAND } from "@/lib/brand";
import "./globals.css";

// Body text, display headings (kept on the --font-serif variable the stylesheet already uses)
// and tabular figures.
const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const serif = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-serif" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-mono" });

const THEME_BOOT = `(function(){try{var saved=localStorage.getItem("pp-theme");var theme=saved==="light"||saved==="dark"?saved:"dark";document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;}catch(e){}})();`;

export const metadata: Metadata = {
  title: `${BRAND.name} · NBA analytics desk`,
  description: BRAND.tagline,
  icons: {
    icon: "/images/pace-and-pitch-emblem.png",
    apple: "/images/pace-and-pitch-emblem.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <meta property="og:title" content="Pace & Pitch" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
