import { and, eq, exists, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { operation } from "../lib/training-input.ts";
import { sessions, themes } from "../db/schema.ts";
import { todayInBrazil } from "../lib/training.ts";

const workspace = "capacitacoes-uan";

export function failure(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function readData(database: D1Database, canEdit: boolean) {
  const db = drizzle(database);
  const [themeRows, sessionRows] = await db.batch([
    db.select().from(themes).where(eq(themes.owner, workspace)),
    db.select().from(sessions).where(eq(sessions.owner, workspace)),
  ]);
  return Response.json({
    themes: themeRows.map(({ owner: _owner, ...row }) => row),
    sessions: sessionRows.map(({ owner: _owner, ...row }) => row),
    canEdit,
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function updateData(database: D1Database, request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return failure("Formato de solicitação inválido.", 415);
  }

  const input = operation.safeParse(await request.json().catch(() => null));
  if (!input.success) return failure("Confira os dados informados e tente novamente.", 400);
  const { action, value } = input.data;
  const db = drizzle(database);
  const owner = workspace;
  if (action === "theme") {
    const { id, ...fields } = value;
    if (input.data.editing !== false) {
      const updated = await db.update(themes).set(fields)
        .where(and(eq(themes.owner, owner), eq(themes.id, id))).returning({ id: themes.id });
      if (!updated.length) {
        return input.data.editing
          ? failure("Este tema foi excluído. Recarregue a página.", 404)
          : failure("Recarregue a página e tente salvar o tema novamente.", 409);
      }
    } else {
      await db.insert(themes).values({ ...value, owner, source: "custom" }).onConflictDoNothing();
    }
  } else if (action === "session") {
    const today = todayInBrazil();
    if (value.status !== "scheduled" && value.date > today) {
      return failure("Uma realização ou falta precisa ter data de hoje ou anterior.", 400);
    }
    const parent = db.select({ id: themes.id }).from(themes)
      .where(and(eq(themes.owner, owner), eq(themes.id, value.themeId)));
    if (!(await parent.get())) return failure("Capacitação não encontrada.", 404);
    const { id: sessionId, ...fields } = value;
    const byId = and(eq(sessions.owner, owner), eq(sessions.id, sessionId));
    if (input.data.original) {
      const { date, status } = input.data.original;
      const updated = await db.update(sessions).set(fields).where(and(
        byId, eq(sessions.date, date), eq(sessions.status, status), exists(parent),
      )).returning({ id: sessions.id });
      if (!updated.length) {
        const current = await db.select().from(sessions).where(byId).get();
        const alreadySaved = current && Object.entries(fields).every(([name, value]) =>
          current[name as keyof typeof fields] === value);
        if (!alreadySaved) return failure("Este registro mudou ou foi excluído. Recarregue a página e tente novamente.", 409);
      }
    } else {
      if (fields.status !== "scheduled" && !fields.expected) {
        const [existing, planned] = await Promise.all([
          db.select({ id: sessions.id }).from(sessions).where(byId).get(),
          db.select({ id: sessions.id }).from(sessions).where(and(
            eq(sessions.owner, owner), eq(sessions.themeId, fields.themeId),
            eq(sessions.date, fields.date), eq(sessions.status, "scheduled"),
          )).get(),
        ]);
        if (!existing && planned) {
          return failure("Já existe um agendamento para este tema na data escolhida. Abra a turma correspondente no Cronograma.", 409);
        }
      }
      // Guard the insert within the same SQL statement as the write.
      const values = [
        owner, sessionId, fields.themeId, fields.status, fields.date, fields.expected, fields.subject,
        fields.content, fields.instructor, fields.audience, fields.participants, fields.hours, fields.certificate,
      ];
      const inserted = await db.insert(sessions)
        .select(sql`SELECT ${sql.join(values.map(value => sql`${value}`), sql`, `)} WHERE ${exists(parent)}`)
        .onConflictDoUpdate({ target: [sessions.owner, sessions.id], set: fields })
        .returning({ id: sessions.id });
      if (!inserted.length) return failure("Capacitação não encontrada.", 404);
    }
  } else if (action === "deleteTheme") {
    await db.batch([
      db.delete(sessions).where(and(eq(sessions.owner, owner), eq(sessions.themeId, value))),
      db.delete(themes).where(and(eq(themes.owner, owner), eq(themes.id, value))),
    ]);
  } else {
    await db.delete(sessions).where(and(eq(sessions.owner, owner), eq(sessions.id, value)));
  }
  return readData(database, true);
}
