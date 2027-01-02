import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { StaffShell } from "@/components/staff/shared";
import { TechnicianWorkspace } from "@/components/staff/technician-workspace";
import { DatabaseUnavailable } from "@/components/unavailable";
import { getDb } from "@/db";
import { listDivisions, listStaffTickets } from "@/db/staff";
import { checkStaffAccess, redirectToLogin } from "@/lib/session";

export const metadata: Metadata = {
  title: "Workspace teknisi",
  description: "Antrean tiket per status untuk teknisi UMB-Care.",
};

export const dynamic = "force-dynamic";

export default async function TechnicianPage() {
  const access = await checkStaffAccess(["TEKNISI", "ADMIN"]);
  if (access.state === "unauthenticated") redirectToLogin("/teknisi");

  return (
    <>
      <SiteHeader />
      {access.state === "unavailable" ? (
        <main className="flex-1">
          <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
            <DatabaseUnavailable
              title="Workspace teknisi belum tersedia"
              body={access.reason}
            />
          </div>
        </main>
      ) : access.state === "forbidden" ? (
        <main className="flex-1">
          <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
            <DatabaseUnavailable
              title="Akses ditolak"
              body="Akun ini tidak memiliki akses workspace teknisi."
            />
          </div>
        </main>
      ) : (
        <StaffShell
          eyebrow="Workspace teknisi"
          title="Antrean perbaikan"
          description="Tiket dikelompokkan per status. Ubah status, isi catatan penyelesaian, dan unggah foto bukti; setiap perubahan tercatat di timeline publik pelapor."
          userName={access.user.fullName}
          roleLabel={
            access.user.role === "ADMIN"
              ? "Admin"
              : `Teknisi${access.user.divisionName ? ` · ${access.user.divisionName}` : ""}`
          }
        >
          <TechnicianData
            userDivisionId={access.user.divisionId}
            isAdmin={access.user.role === "ADMIN"}
          />
        </StaffShell>
      )}
      <SiteFooter />
    </>
  );
}

async function TechnicianData({
  userDivisionId,
  isAdmin,
}: {
  userDivisionId: string | null;
  isAdmin: boolean;
}) {
  const data = await loadTechnicianData(isAdmin, userDivisionId);
  if (!data) {
    return (
      <div className="mt-8">
        <DatabaseUnavailable
          title="Data tiket belum bisa dimuat"
          body="Database tidak terjangkau saat ini. Coba muat ulang sebentar lagi."
        />
      </div>
    );
  }
  return (
    <TechnicianWorkspace
      tickets={data.tickets}
      divisions={data.divisions}
      userDivisionId={userDivisionId}
      isAdmin={isAdmin}
    />
  );
}

async function loadTechnicianData(
  isAdmin: boolean,
  userDivisionId: string | null,
) {
  try {
    const db = getDb();
    const [tickets, divisions] = await Promise.all([
      // Isolasi divisi ditegakkan di server: teknisi hanya menerima
      // tiket divisinya (tanpa divisi = daftar kosong), admin semua.
      listStaffTickets(
        db,
        isAdmin ? {} : { restrictToDivisionId: userDivisionId },
      ),
      listDivisions(db),
    ]);
    return { tickets, divisions };
  } catch {
    return null;
  }
}
