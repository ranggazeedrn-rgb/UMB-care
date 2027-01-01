import { Geist, Geist_Mono } from "next/font/google";

/**
 * Font sesuai DESIGN.md branch design/umb-emerald. Variabel CSS dipasang
 * di app/layout.tsx lalu dipetakan ke utilitas font-sans dan font-mono
 * di app/globals.css. Kode tiket/aset memakai Geist Mono tabular-nums
 * lewat utilitas ticket-code.
 */
export const fontSans = Geist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-geist-sans",
});

export const fontMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-geist-mono",
});
