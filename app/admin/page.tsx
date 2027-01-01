import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site-header";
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
      <SiteHeader />
      {access.state === "unavailable" ? (
        <main className="flex-1">
          <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
            <DatabaseUnavailable
              title="Dashboard admin belum tersedia"
              body={access.reason}
            />
          </div>
        </main>
      ) : access.state === "forbidden" ? (
        <main className="flex-1">
          <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
            <DatabaseUnavailable
              title="Akses ditolak"
              body="Dashboard admin hanya untuk akun ADMIN. Teknisi memakai workspace teknisi."
            />
          </div>
        </main>
      ) : (
        <StaffShell
          eyebrow="Dashboard admin"
          title="Kendali UMB-Care"
          description="Ringkasan dari data asli, keputusan tiket dengan label triage anti-iseng, master gedung/ruangan/aset, dan generator QR siap cetak."
          userName={access.user.fullName}
          roleLabel="Admin / Koordinator"
        >
          <AdminData />
        </StaffShell>
      )}
      <SiteFooter />
    </>
  );
}

async function AdminData() {
  const data = await loadAdminData();
  if (!data) {
    return (
      <div className="mt-8">
        <DatabaseUnavailable
          title="Data dashboard belum bisa dimuat"
          body="Database tidak terjangkau saat ini. Coba muat ulang sebentar lagi."
        />
      </div>
    );
  }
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
  try {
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
  } catch {
    return null;
  }
}
