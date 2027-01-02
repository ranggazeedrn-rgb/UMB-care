import type { Metadata } from "next";
import Link from "next/link";
import { AdminDashboard } from "@/components/staff/admin-dashboard";
import { StaffShell } from "@/components/staff/shared";
import { DatabaseUnavailable } from "@/components/unavailable";
import { getDb } from "@/db";
import { getQrMasterData } from "@/db/reports";
import {
  getAdminSummary,
  getMasterData,
  listDivisions,
  listStaffTickets,
  listTechnicians,
} from "@/db/staff";
import { DATABASE_UNAVAILABLE_MESSAGE, loadDbValue } from "@/lib/db-result";
import { checkStaffAccess, redirectToLogin } from "@/lib/session";

export const metadata: Metadata = {
  title: "Dashboard admin",
  description:
    "Ringkasan, tiket dan triage, master ruangan/aset, dan generator QR UMB-Care.",
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const access = await checkStaffAccess(["ADMIN"]);
  if (access.state === "unauthenticated") redirectToLogin("/admin");

  return (
    <>
      {access.state === "unavailable" ? (
        <main className="flex-1">
          <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
            <DatabaseUnavailable
              title="Dashboard admin belum tersedia"
              body={access.reason}
            />
          </div>
        </main>
      ) : access.state === "forbidden" ? (
        <main className="flex-1">
          <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
            <DatabaseUnavailable
              title="Akses ditolak"
              body="Dashboard admin hanya untuk akun ADMIN. Teknisi memakai workspace teknisi."
            />
          </div>
        </main>
      ) : (
        <StaffShell
          variant="console"
          eyebrow="UMB-Care · Operasional"
          title="Dashboard Admin"
          description="Ringkasan, tiket & triage, master ruangan/aset, dan generator QR — dari data asli yang sama."
          userName={access.user.fullName}
          roleLabel="Admin"
        >
          <AdminData />
        </StaffShell>
      )}
      <footer className="border-t border-white/[0.08]">
        <div className="mx-auto flex w-full max-w-[80rem] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-xs text-muted-foreground sm:px-6 lg:px-8">
          <p>
            <span className="font-semibold text-foreground">UMB-Care</span>
            {" · "}Console operasional admin
          </p>
          <Link href="/" className="flex min-h-11 items-center hover:text-foreground">
            Kembali ke beranda
          </Link>
        </div>
      </footer>
    </>
  );
}

async function AdminData() {
  const result = await loadDbValue("data dashboard admin", loadAdminData);
  if (result.state !== "ok") {
    return (
      <div className="mt-8">
        <DatabaseUnavailable
          title="Data dashboard belum bisa dimuat"
          body={DATABASE_UNAVAILABLE_MESSAGE}
          retryHref="/admin"
        />
      </div>
    );
  }
  const data = result.value;
  return (
    <AdminDashboard
      summary={data.summary}
      tickets={data.tickets}
      divisions={data.divisions}
      technicians={data.technicians}
      master={data.master}
      qrData={data.qrData}
      configuredOrigin={process.env.NEXT_PUBLIC_APP_URL?.trim() || null}
    />
  );
}

async function loadAdminData() {
  const db = getDb();
  const [summary, tickets, divisions, technicians, master, qrData] =
    await Promise.all([
      getAdminSummary(db),
      listStaffTickets(db),
      listDivisions(db),
      listTechnicians(db),
      getMasterData(db),
      getQrMasterData(db),
    ]);
  return { summary, tickets, divisions, technicians, master, qrData };
}
