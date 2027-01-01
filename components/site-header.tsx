"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { MAIN_NAV, ROUTES } from "@/config/navigation";
import { normalizeHash } from "@/lib/hash-routing";
import { cn } from "@/lib/utils";

function useActiveHash(): string {
  const [hash, setHash] = useState("");
  useEffect(() => {
    const update = () => setHash(normalizeHash(window.location.hash));
    update();
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", update);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("popstate", update);
    };
  }, []);
  return hash;
}

/*
 * Navbar kaca gelap tipis sesuai DESIGN.md branch design/umb-emerald
 * (dark-only, tanpa toggle tema). Logo U monokrom beraksen emerald tipis,
 * menu aktif ditandai titik emerald kecil.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const activeHash = useActiveHash();
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === "/" && activeHash === (href.split("#")[1] ?? "");

  const navLinkClass = (href: string) =>
    cn(
      "flex min-h-11 items-center gap-2 rounded-sm px-3 text-sm font-medium transition-colors hover:text-foreground",
      isActive(href) ? "text-foreground" : "text-muted-foreground",
    );

  const activeDot = (href: string) =>
    isActive(href) ? (
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-umb-emerald" />
    ) : null;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#09090B]/70 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Link
          href={ROUTES.home}
          className="flex min-h-11 items-center gap-2.5 rounded-sm pr-2"
          aria-label="UMB-Care, kembali ke beranda"
        >
          <span
            aria-hidden
            className="flex h-8 w-8 items-center justify-center rounded-sm border border-umb-emerald/60 bg-white/[0.03] text-base font-semibold text-foreground"
          >
            U
          </span>
          <span className="text-base font-semibold leading-none tracking-tight">
            UMB-Care
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="ml-4 hidden items-center gap-1 lg:flex">
          {MAIN_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "true" : undefined}
              className={navLinkClass(item.href)}
            >
              {activeDot(item.href)}
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href={ROUTES.report}
            className={cn(
              "hidden min-h-11 items-center rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 sm:flex",
              pathname === ROUTES.report &&
                "ring-2 ring-umb-emerald ring-offset-2 ring-offset-background",
            )}
          >
            Buat laporan
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="menu-utama"
            className="flex min-h-11 items-center gap-2 rounded-sm border border-white/20 bg-white/[0.03] px-3 text-sm font-medium text-foreground lg:hidden"
          >
            {menuOpen ? (
              <X aria-hidden className="h-5 w-5" />
            ) : (
              <Menu aria-hidden className="h-5 w-5" />
            )}
            Menu
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav
          id="menu-utama"
          aria-label="Navigasi utama"
          className="border-t border-white/[0.08] bg-[#09090B]/90 px-4 py-3 backdrop-blur-md lg:hidden"
        >
          <ul className="mx-auto flex w-full max-w-6xl flex-col">
            {MAIN_NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={isActive(item.href) ? "true" : undefined}
                  className={navLinkClass(item.href)}
                >
                  {activeDot(item.href)}
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="pt-2 sm:hidden">
              <Link
                href={ROUTES.report}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-11 items-center justify-center rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground"
              >
                Buat laporan
              </Link>
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-white/[0.08]">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <p>
          <span className="font-semibold text-foreground">UMB-Care</span>
          {" · "}Helpdesk fasilitas Universitas Mayasari Bakti
        </p>
        <nav aria-label="Navigasi bawah" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href={ROUTES.report} className="flex min-h-11 items-center hover:text-foreground">
            Buat laporan
          </Link>
          <Link href="/#cek-tiket" className="flex min-h-11 items-center hover:text-foreground">
            Cek status tiket
          </Link>
          <Link href="/qr" className="flex min-h-11 items-center hover:text-foreground">
            Label QR ruangan dan aset
          </Link>
        </nav>
      </div>
    </footer>
  );
}
