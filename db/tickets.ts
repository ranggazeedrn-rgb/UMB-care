import { desc, like, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import {
  currentTicketYear,
  nextTicketCode,
  parseTicketCode,
  TICKET_CODE_PREFIX,
  withTicketCodeRetry,
} from "@/lib/ticket-code";
import type * as schema from "./schema";
import { ticketLogs, tickets } from "./schema";

export type NewTicketInput = Omit<
  typeof tickets.$inferInsert,
  "id" | "ticketCode" | "createdAt" | "updatedAt"
>;

export type TicketRow = typeof tickets.$inferSelect;

export interface InsertTicketOptions {
  /** Tahun kode tiket. Default: tahun berjalan di zona Asia/Jakarta. */
  year?: number;
  /** Batas pengulangan saat kalah balapan unique ticket_code. Default 5. */
  maxAttempts?: number;
  /** Log awal yang ditulis atomik bersama tiket, untuk timeline. */
  initialLog?: {
    actorId?: string | null;
    actorName: string;
    note?: string | null;
  };
}

/**
 * Menyisipkan tiket dengan kode UMBC-YYYY-NNNN berikutnya secara aman dari
 * balapan antar-request:
 *
 * 1. Transaksi mengambil pg_advisory_xact_lock per tahun, sehingga alokasi
 *    nomor pada tahun yang sama terserialisasi antar koneksi.
 * 2. Nomor dihitung dari kode terbesar yang sudah ada (bukan mulai dari 1),
 *    jadi data seed atau tiket lama tidak tertabrak.
 * 3. Unique constraint tickets.ticket_code tetap menjadi pengaman terakhir:
 *    bila insert tetap kalah balapan, seluruh transaksi diulang dengan
 *    perhitungan nomor yang baru, maksimal maxAttempts kali.
 */
export async function insertTicketWithGeneratedCode(
  db: PgDatabase<PgQueryResultHKT, typeof schema>,
  values: NewTicketInput,
  options: InsertTicketOptions = {},
): Promise<TicketRow> {
  const year = options.year ?? currentTicketYear();

  return withTicketCodeRetry(async () => {
    return db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`umb-care:ticket-code:${year}`}))`,
      );

      const latest = await tx
        .select({ ticketCode: tickets.ticketCode })
        .from(tickets)
        .where(like(tickets.ticketCode, `${TICKET_CODE_PREFIX}-${year}-%`))
        .orderBy(desc(tickets.ticketCode))
        .limit(1);

      const latestSequence = latest[0]
        ? (parseTicketCode(latest[0].ticketCode)?.sequence ?? null)
        : null;
      const ticketCode = nextTicketCode(year, latestSequence);

      const inserted = await tx
        .insert(tickets)
        .values({ ...values, ticketCode })
        .returning();
      const ticket = inserted[0];
      if (!ticket) {
        throw new Error("Insert tiket tidak mengembalikan baris.");
      }

      if (options.initialLog) {
        await tx.insert(ticketLogs).values({
          ticketId: ticket.id,
          actorId: options.initialLog.actorId ?? null,
          actorName: options.initialLog.actorName,
          previousStatus: null,
          newStatus: ticket.status,
          note: options.initialLog.note ?? null,
        });
      }

      return ticket;
    });
  }, options.maxAttempts ?? 5);
}
