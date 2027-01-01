import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";

/**
 * Font sesuai DESIGN.md. Variabel CSS dipasang di app/layout.tsx lalu
 * dipetakan ke utilitas font-display dan font-sans di app/globals.css.
 * Kode tiket memakai Instrument Sans dengan tabular-nums, bukan mono.
 */
export const fontDisplay = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-display-family",
});

export const fontBody = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-body-family",
});
