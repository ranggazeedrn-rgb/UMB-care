/**
 * Placeholder fondasi Phase 1. Landing page dengan anchor kategori,
 * alur lapor, cek tiket, dan FAQ dibangun pada tahap berikutnya.
 */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-16 sm:px-6 lg:px-8">
      <p className="ticket-code text-sm text-muted-foreground">
        Universitas Mayasari Bakti
      </p>
      <h1 className="mt-3 font-display text-5xl font-bold leading-none sm:text-6xl">
        UMB-Care
      </h1>
      <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
        Fondasi helpdesk dan pelaporan fasilitas kampus sudah siap. Halaman
        buat laporan dan cek status tiket dibangun pada tahap berikutnya.
      </p>
      <p className="mt-8 w-fit rounded-md border border-border bg-card px-3 py-2 text-sm text-card-foreground">
        Contoh kode tiket:{" "}
        <span className="ticket-code font-bold">UMBC-2027-0012</span>
      </p>
    </main>
  );
}
