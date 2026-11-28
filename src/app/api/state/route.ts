import { getDb, mutate } from "@/lib/db";
import type { ServerState } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { reviews, bookmarks, session } = await getDb();
    return Response.json({ reviews, bookmarks, session } satisfies ServerState);
  } catch (e) {
    return Response.json({ error: `Could not read data file: ${(e as Error).message}` }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const body = (await req.json()) as Partial<ServerState>;
  try {
    await mutate((db) => {
      if (Array.isArray(body.reviews)) db.reviews = body.reviews;
      if (Array.isArray(body.bookmarks)) db.bookmarks = body.bookmarks;
      if (body.session && typeof body.session === "object") db.session = body.session;
    });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: `Could not write data file: ${(e as Error).message}` }, { status: 500 });
  }
}
