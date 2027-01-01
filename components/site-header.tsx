"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { MAIN_NAV, ROUTES } from "@/config/navigation";
import { normalizeHash } from "@/lib/hash-routing";
import { cn } from "@/lib/utils";

const THEME_KEY = "umb-care:theme";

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

const THEME_EVENT = "umb-care:theme-change";

function ThemeToggle() {
  const subscribe = useCallback((onStoreChange: () => void) => {
    window.addEventListener(THEME_EVENT, onStoreChange);
    return () => window.removeEventListener(THEME_EVENT, onStoreChange);
  }, []);
  const getSnapshot = useCallback(
    () => window.localStorage.getItem(THEME_KEY) !== "light",
    [],
  );
  const getServerSnapshot = useCallback(() => true, []);
  const dark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const toggle = () => {
    window.localStorage.setItem(THEME_KEY, dark ? "light" : "dark");
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Ganti ke tema terang" : "Ganti ke tema gelap"}
      className="flex h-11 w-11 items-center justify-center rounded-md border border-border text-foreground transition-colors hover:bg-accent"
    >
      {dark ? <Sun aria-hidden className="h-5 w-5" /> : <Moon aria-hidden className="h-5 w-5" />}
    </button>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const activeHash = useActiveHash();
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinkClass = (href: string) => {
    const hash = href.split("#")[1] ?? "";
    const active = pathname === "/" && activeHash === hash;
    return cn(
      "flex min-h-11 items-center rounded-md px-3 text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
      active
        ? "font-semibold text-foreground underline decoration-umb-emerald decoration-2 underline-offset-8"
        : "text-muted-foreground",
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Link
          href={ROUTES.home}
          className="flex min-h-11 items-center gap-2 rounded-md pr-2"
          aria-label="UMB-Care, kembali ke beranda"
        >
          <span
            aria-hidden
            className="flex h-8 w-8 items-center justify-center rounded-md bg-umb-emerald text-base font-semibold text-primary-foreground"
          >
            U
          </span>
          <span className="text-lg font-semibold leading-none">
            UMB-Care
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="ml-4 hidden items-center gap-1 lg:flex">
          {MAIN_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={
                pathname === "/" && activeHash === item.href.split("#")[1]
                  ? "true"
                  : undefined
              }
              className={navLinkClass(item.href)}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Link
            href={ROUTES.report}
            className={cn(
              "hidden min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 sm:flex",
              pathname === ROUTES.report && "ring-2 ring-umb-emerald ring-offset-2 ring-offset-background",
            )}
          >
            Buat laporan
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="menu-utama"
            className="flex min-h-11 items-center gap-2 rounded-md border border-border px-3 text-sm font-semibold lg:hidden"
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
          className="border-t border-border bg-background px-4 py-3 lg:hidden"
        >
          <ul className="mx-auto flex w-full max-w-6xl flex-col">
            {MAIN_NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} onClick={() => setMenuOpen(false)} className={navLinkClass(item.href)}>
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="pt-2 sm:hidden">
              <Link
                href={ROUTES.report}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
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
    <footer className="border-t border-border">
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
