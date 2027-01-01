import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";

export const fontDisplay = Bricolage_Grotesque({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

export const fontBody = Instrument_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body",
});
