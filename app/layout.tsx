import type { Metadata } from "next";
import { Inter, Sora } from "next/font/google";
import AuthGuard from "@/components/AuthGuard";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-sora",
});

export const metadata: Metadata = {
  title: {
    default: "Northstar Education — Business Intelligence Hub",
    template: "%s · Northstar Education BI Hub",
  },
  description:
    "Northstar Education (NSE) Business Intelligence Hub — executive analytics, student admissions, workforce retention, and financial insights.",
  icons: {
    icon: [
      { url: "/brand-favicon.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon.ico", sizes: "32x32" },
    ],
    apple: [{ url: "/brand-favicon.png", sizes: "180x180" }],
  },
  robots: { index: false, follow: false },
};

/* Single official MMT Signature palette; only Day / Night mode is user-selectable. */
const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem("mmt-theme-mode");var mode=(m==="dark")?"dark":"light";var sc=localStorage.getItem("mmt-sidebar-collapsed");var d=document.documentElement;d.dataset.theme=mode;d.dataset.accent="mmt";d.dataset.sidebar=(sc==="1")?"collapsed":"expanded";var c=document.querySelector('meta[name="color-scheme"]');if(c)c.content=mode;}catch(e){var r=document.documentElement;r.dataset.theme="light";r.dataset.accent="mmt";r.dataset.sidebar="expanded";}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="light"
      data-accent="mmt"
      data-sidebar="expanded"
      suppressHydrationWarning
      className={`${inter.variable} ${sora.variable}`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <div className="aurora" aria-hidden="true">
          <div className="stars" />
          <div className="blob b1" />
          <div className="blob b2" />
          <div className="blob b3" />
        </div>
        <AuthGuard>{children}</AuthGuard>
      </body>
    </html>
  );
}
