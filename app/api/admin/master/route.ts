import { getDb } from "@/db";
import {
  mutateMasterData,
  StaffActionError,
  type MasterEntity,
} from "@/db/staff";
import { requireApiStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

const ENTITIES: MasterEntity[] = ["building", "room", "asset"];
const ACTIONS = ["create", "update", "delete"] as const;

/** CRUD master data gedung/ruangan/aset, khusus ADMIN. */
export async function POST(request: Request) {
  const actor = await requireApiStaff(["ADMIN"]);
  if (!actor) {
    return Response.json(
      { error: "Sesi admin tidak valid. Masuk kembali." },
      { status: 401 },
    );
  }

  let body: {
    entity?: unknown;
    action?: unknown;
    payload?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Data tidak terbaca." }, { status: 400 });
  }
  if (
    !ENTITIES.includes(body.entity as MasterEntity) ||
    !ACTIONS.includes(body.action as (typeof ACTIONS)[number]) ||
    typeof body.payload !== "object" ||
    body.payload === null
  ) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 422 });
  }

  try {
    await mutateMasterData(
      getDb(),
      body.entity as MasterEntity,
      body.action as (typeof ACTIONS)[number],
      body.payload as Record<string, unknown>,
    );
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof StaffActionError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json(
      { error: "Master data belum bisa disimpan karena gangguan server." },
      { status: 500 },
    );
  }
}
