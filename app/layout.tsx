import type { Metadata } from "next";
import type { ReactNode } from "react";
import { fontBody, fontDisplay } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "UMB-Care",
    template: "%s | UMB-Care",
  },
  description:
    "Helpdesk dan pelaporan fasilitas kampus Universitas Mayasari Bakti.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      className={`dark ${fontDisplay.variable} ${fontBody.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        {children}
      </body>
    </html>
  );
}
