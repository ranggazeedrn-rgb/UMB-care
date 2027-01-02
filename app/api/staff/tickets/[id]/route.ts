import { getDb } from "@/db";
import {
  StaffActionError,
  updateStaffTicket,
  type TicketUpdateInput,
} from "@/db/staff";
import { requireApiStaff } from "@/lib/session";
import {
  deleteReportPhoto,
  PhotoValidationError,
  StorageNotConfiguredError,
  uploadReportPhoto,
} from "@/lib/storage";
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketPriority,
  type TicketStatus,
} from "@/types/domain";
import { isUuid } from "@/lib/report";

export const dynamic = "force-dynamic";

/**
 * Update tiket oleh petugas (teknisi divisinya sendiri, admin semua).
 * Menerima multipart form: status, resolutionNote, foto bukti perbaikan,
 * dan khusus admin assignedTo/priority/divisionId. Otorisasi dan
 * transisi status ditegakkan ulang di db/staff.ts.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await requireApiStaff(["TEKNISI", "ADMIN"]);
  if (!actor) {
    return Response.json(
      { error: "Sesi petugas tidak valid. Masuk kembali." },
      { status: 401 },
    );
  }
  const { id } = await params;
  if (!isUuid(id)) {
    return Response.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Data tidak terbaca." }, { status: 400 });
  }
  const field = (name: string): string | null => {
    const value = formData.get(name);
    return typeof value === "string" ? value : null;
  };

  const input: TicketUpdateInput = {};
  const status = field("status");
  if (status) {
    if (!TICKET_STATUSES.includes(status as TicketStatus)) {
      return Response.json({ error: "Status tidak dikenal." }, { status: 422 });
    }
    input.status = status as TicketStatus;
  }
  const note = field("resolutionNote");
  if (note !== null) input.resolutionNote = note;

  if (actor.role === "ADMIN") {
    const assignedTo = field("assignedTo");
    if (assignedTo !== null) {
      input.assignedTo = assignedTo === "" ? null : assignedTo;
      if (input.assignedTo && !isUuid(input.assignedTo)) {
        return Response.json({ error: "Teknisi tidak valid." }, { status: 422 });
      }
    }
    const priority = field("priority");
    if (priority) {
      if (!TICKET_PRIORITIES.includes(priority as TicketPriority)) {
        return Response.json({ error: "Prioritas tidak dikenal." }, { status: 422 });
      }
      input.priority = priority as TicketPriority;
    }
    const divisionId = field("divisionId");
    if (divisionId) {
      if (!isUuid(divisionId)) {
        return Response.json({ error: "Divisi tidak valid." }, { status: 422 });
      }
      input.divisionId = divisionId;
    }
  }

  const photo = formData.get("resolutionPhoto");
  if (photo instanceof File && photo.size > 0) {
    try {
      input.resolutionPhotoUrl = await uploadReportPhoto({
        name: photo.name,
        size: photo.size,
        type: photo.type,
        bytes: new Uint8Array(await photo.arrayBuffer()),
      });
    } catch (error) {
      if (error instanceof PhotoValidationError) {
        return Response.json({ error: error.message }, { status: 422 });
      }
      if (error instanceof StorageNotConfiguredError) {
        return Response.json({ error: error.message }, { status: 503 });
      }
      console.error("Unggah foto bukti perbaikan gagal:", error);
      return Response.json(
        { error: "Unggah foto bukti gagal. Coba lagi." },
        { status: 502 },
      );
    }
  }

  try {
    await updateStaffTicket(getDb(), actor, id, input);
    return Response.json({ ok: true });
  } catch (error) {
    // Foto resolusi yang terlanjur terunggah dibersihkan agar tidak orphan.
    if (input.resolutionPhotoUrl) {
      await deleteReportPhoto(input.resolutionPhotoUrl).catch(() => false);
    }
    if (error instanceof StaffActionError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json(
      { error: "Tiket belum bisa diperbarui karena gangguan server." },
      { status: 500 },
    );
  }
}
