import { accessSettings, verifyAccess } from "./access.ts";
import type { AccessConfiguration } from "./access.ts";
import { failure, readData, updateData } from "./records.ts";

interface Env extends AccessConfiguration {
  ASSETS: Fetcher;
  DB: D1Database;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (url.pathname !== "/api/capacitacoes") return failure("Recurso não encontrado.", 404);
    if (request.method !== "GET" && request.method !== "POST") {
      return failure("Método não permitido.", 405);
    }

    const settings = accessSettings(env);
    if (!settings) return failure("O acesso da equipe ainda está sendo configurado.", 503);
    const identity = await verifyAccess(request.headers.get("cf-access-jwt-assertion"), settings);
    if (!identity) return failure("Abra o site e entre novamente com um e-mail autorizado.", 401);
    if (request.method === "POST") {
      if (!identity.canEdit) return failure("Seu acesso permite apenas consulta.", 403);
      const origin = request.headers.get("origin");
      if (origin && origin !== url.origin) return failure("Origem da solicitação inválida.", 403);
    }

    try {
      return request.method === "GET"
        ? await readData(env.DB, identity.canEdit)
        : await updateData(env.DB, request);
    } catch (error) {
      console.error("Falha ao acessar o D1", error);
      return failure("Não foi possível acessar os registros. Tente novamente.", 500);
    }
  },
} satisfies ExportedHandler<Env>;
