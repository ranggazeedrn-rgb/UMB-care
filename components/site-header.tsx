"use client";

import Image from "next/image";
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
 * Navbar transparan di atas hero-bg, berubah lembut menjadi kaca gelap
 * saat halaman di-scroll (DESIGN.md branch design/umb-emerald, dark-only).
 * Logo horizontal putih + centang emerald, menu aktif ber-dot emerald.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const activeHash = useActiveHash();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const isActive = (href: string) =>
    pathname === "/" && activeHash === (href.split("#")[1] ?? "");

  const navLinkClass = (href: string) =>
    cn(
      "flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium transition-colors hover:text-foreground",
      isActive(href) ? "text-foreground" : "text-muted-foreground",
    );

  const activeDot = (href: string) =>
    isActive(href) ? (
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-umb-emerald" />
    ) : null;

  return (
    <header
      className={cn(
        "sticky top-0 z-40 print:hidden border-b border-white/[0.06] backdrop-blur-md transition-colors duration-300",
        scrolled || menuOpen ? "bg-[#09090B]/80" : "bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Link
          href={ROUTES.home}
          className="flex min-h-11 items-center rounded-xl pr-2"
          aria-label="UMB-Care, kembali ke beranda"
        >
          <Image
            src="/logo-horizontal.png"
            alt="UMB-Care"
            width={1010}
            height={220}
            priority
            className="h-7 w-auto object-contain"
          />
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
            aria-current={pathname === ROUTES.report ? "page" : undefined}
            className={cn(
              "hidden min-h-11 items-center rounded-xl px-4 text-sm font-medium transition-colors sm:flex",
              pathname === ROUTES.report
                ? "border border-umb-emerald/50 bg-status-selesai-soft text-status-selesai-foreground"
                : "bg-primary text-primary-foreground transition-opacity hover:opacity-90",
            )}
          >
            Buat laporan
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="menu-utama"
            className="flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/[0.03] px-3 text-sm font-medium text-foreground lg:hidden"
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
                aria-current={pathname === ROUTES.report ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-medium",
                  pathname === ROUTES.report
                    ? "border border-umb-emerald/50 bg-status-selesai-soft text-status-selesai-foreground"
                    : "bg-primary text-primary-foreground",
                )}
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
