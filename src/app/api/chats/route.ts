import type { NextRequest } from "next/server";
import { getDb, mutate } from "@/lib/db";
import type { ChatRecord, ChatSummary } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { chats } = await getDb();
  const id = req.nextUrl.searchParams.get("id");
  if (id) {
    const chat = chats[id];
    return chat ? Response.json(chat) : Response.json({ error: "No saved session" }, { status: 404 });
  }
  const list: ChatSummary[] = Object.values(chats)
    .filter((c) => c.messages.length > 0 || c.notes.trim())
    .map((c) => ({
      id: c.id,
      fullName: c.file.fullName,
      path: c.file.path,
      language: c.file.language,
      complexity: c.file.complexity,
      messageCount: c.messages.length,
      hasNotes: !!c.notes.trim(),
      updatedAt: c.updatedAt,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return Response.json(list);
}

export async function PUT(req: Request) {
  const body = (await req.json()) as Partial<ChatRecord> & { id: string };
  if (!body.id) return Response.json({ error: "Missing id" }, { status: 400 });
  const saved = await mutate((db) => {
    const prev = db.chats[body.id];
    const file = body.file ?? prev?.file;
    if (!file) return false;
    db.chats[body.id] = {
      id: body.id,
      file,
      mode: body.mode ?? prev?.mode ?? "comprehension",
      messages: body.messages ?? prev?.messages ?? [],
      notes: body.notes ?? prev?.notes ?? "",
      updatedAt: new Date().toISOString(),
    };
    return true;
  });
  return saved ? Response.json({ ok: true }) : Response.json({ error: "Missing file" }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return Response.json({ error: "Missing id" }, { status: 400 });
  await mutate((db) => {
    delete db.chats[id];
  });
  return Response.json({ ok: true });
}
