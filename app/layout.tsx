import type { Metadata } from "next";
import type { ReactNode } from "react";
import { fontMono, fontSans } from "@/lib/fonts";
import "./globals.css";

const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
const metadataBase = new URL(
  appUrl && /^https?:\/\//.test(appUrl)
    ? appUrl
    : "https://umb-care.vercel.app",
);

const description =
  "Helpdesk dan pelaporan fasilitas kampus Universitas Mayasari Bakti.";

export const metadata: Metadata = {
  metadataBase,
  title: {
    default: "UMB-Care",
    template: "%s | UMB-Care",
  },
  description,
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "UMB-Care",
    title: "UMB-Care",
    description,
    images: [
      {
        url: "/og-banner.jpg",
        width: 1200,
        height: 630,
        alt: "UMB-Care — Campus Helpdesk & Facility Reporting Universitas Mayasari Bakti",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "UMB-Care",
    description,
    images: ["/og-banner.jpg"],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      className={`dark ${fontSans.variable} ${fontMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        {children}
      </body>
    </html>
  );
}
