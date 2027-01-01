import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { LoginForm } from "@/components/staff/login-form";
import { DatabaseUnavailable } from "@/components/unavailable";
import { getCurrentStaff, staffUnavailableReason } from "@/lib/session";

export const metadata: Metadata = {
  title: "Login petugas",
  description: "Masuk ke workspace teknisi dan dashboard admin UMB-Care.",
};

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const nextPath =
    typeof params.next === "string" &&
    (params.next === "/admin" || params.next === "/teknisi")
      ? params.next
      : null;

  const unavailable = staffUnavailableReason();
  if (!unavailable) {
    const user = await getCurrentStaff();
    if (user) {
      redirect(nextPath ?? (user.role === "ADMIN" ? "/admin" : "/teknisi"));
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-xl px-4 py-12 sm:px-6 lg:py-16">
          <p className="micro-label flex items-center gap-2 text-muted-foreground">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-umb-emerald" />
            Universitas Mayasari Bakti
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.02] tracking-[-0.035em] md:text-5xl">
            Login petugas
          </h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Workspace teknisi dan dashboard admin untuk menindaklanjuti laporan
            fasilitas kampus.
          </p>
          {unavailable ? (
            <div className="mt-10">
              <DatabaseUnavailable
                title="Login petugas belum tersedia"
                body={unavailable}
              />
            </div>
          ) : (
            <LoginForm nextPath={nextPath} />
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
