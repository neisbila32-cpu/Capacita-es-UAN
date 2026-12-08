import { z } from "npm:zod@3.25.76";

const id = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
const date = z.string().date().refine(value => value >= "1900-01-01" && value <= "2199-12-31");
const shortText = z.string().trim().max(250);
const longText = z.string().trim().max(6000);
const themeSchema = z.object({
  id, name: shortText.min(1), audience: shortText, program: longText,
  frequency: z.union([z.literal(2), z.literal(4), z.literal(6), z.null()]),
});
const sessionSchema = z.object({
  id, themeId: id, status: z.enum(["scheduled", "completed", "missed"]),
  date, expected: z.union([z.literal(""), date]),
  subject: shortText, content: longText, instructor: shortText, audience: shortText,
  participants: z.number().int().min(0).max(100000).nullable(),
  hours: z.string().trim().max(40),
  certificate: z.enum(["", "Sim", "Não", "Pendente"]),
});
export const operation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("theme"), value: themeSchema, editing: z.boolean().optional() }),
  z.object({
    action: z.literal("session"), value: sessionSchema,
    original: z.object({ date, status: sessionSchema.shape.status }).optional(),
  }),
  z.object({ action: z.literal("deleteSession"), value: id }),
  z.object({ action: z.literal("deleteTheme"), value: id }),
]);

const origin = "https://neisbila32-cpu.github.io";
const cors = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "content-type, x-uan-code", "Cache-Control": "private, no-store", "Vary": "Origin" };
function reply(body: unknown, status = 200) { return Response.json(body, { status, headers: cors }); }
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "GET" && req.method !== "POST") return reply({ error: "Método não permitido." }, 405);
  const demo = Deno.env.get("UAN_PUBLIC_DEMO") === "true";
  const code = Deno.env.get("UAN_ACCESS_CODE");
  if (!demo && (!code || code.length < 20)) return reply({ error: "A unidade ainda não configurou o acesso." }, 503);
  if (!demo && req.headers.get("X-UAN-Code") !== code) return reply({ error: "Informe o código compartilhado da unidade." }, 401);
  try {
    let action: unknown = null;
    if (req.method === "POST") {
      if (!req.headers.get("content-type")?.startsWith("application/json")) return reply({ error: "Formato inválido." }, 415);
      const raw = await req.text();
      if (raw.length > 50000) return reply({ error: "Solicitação muito grande." }, 413);
      const parsed = operation.safeParse(JSON.parse(raw));
      if (!parsed.success) return reply({ error: "Confira os dados informados." }, 400);
      action = parsed.data;
    }
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return reply({ error: "Banco não configurado." }, 503);
    const res = await fetch(`${url}/rest/v1/rpc/uan_records`, {
      method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ input: action }),
    });
    if (!res.ok) { console.error("RPC failure", res.status); return reply({ error: "Não foi possível acessar os registros." }, 500); }
    const result = await res.json();
    return reply(result, result.status ?? 200);
  } catch { return reply({ error: "Não foi possível processar a solicitação." }, 400); }
});
