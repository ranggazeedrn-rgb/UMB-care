"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { ROUTES } from "@/config/navigation";
import { parseTicketCode } from "@/lib/ticket-code";

export function CheckTicketForm({ idPrefix = "cek" }: { idPrefix?: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseTicketCode(code);
    if (!parsed) {
      setError(
        "Format kode tiket belum tepat. Contohnya UMBC-2027-0012, persis seperti yang kamu terima setelah melapor.",
      );
      return;
    }
    setError(null);
    startTransition(() => router.push(ROUTES.ticketDetail(parsed.code)));
  };

  const inputId = `${idPrefix}-kode-tiket`;
  const errorId = `${idPrefix}-kode-tiket-error`;

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={inputId} className="text-sm font-semibold">
        Kode tiket<span aria-hidden className="ml-1 font-semibold text-umb-emerald">*</span>
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id={inputId}
          name="kode"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="UMBC-2027-0012"
          required
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="ticket-code min-h-12 flex-1 rounded-xl border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? (
            <>
              <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" />
              Mencari...
            </>
          ) : (
            "Cek status tiket"
          )}
        </button>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          Tidak perlu login. Kode tiket kamu terima setelah laporan terkirim.
        </p>
      )}
    </form>
  );
}
