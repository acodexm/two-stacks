import { roomStore } from "@/db/store";
import { RuleError } from "@/game/rules";
import { TableError } from "@/server/room";
import { execute } from "@/server/service";
import { commandSchema } from "@/server/validation";
import type { ErrorKind } from "@/game/protocol";
import type { ErrorMessage } from "@/i18n/errors";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};
const statuses: Record<ErrorKind, number> = {
  invalid: 400,
  missing: 404,
  seat: 403,
  stale: 409,
  conflict: 409,
  retry: 503,
};
function error(kind: ErrorKind, message: ErrorMessage) {
  return Response.json(
    { error: message, kind },
    { status: statuses[kind], headers },
  );
}

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    request.headers.get("sec-fetch-site") === "cross-site" ||
    length > 4096
  )
    return error("invalid", "Invalid table request.");
  try {
    const body = await request.text();
    if (body.length > 4096) return error("invalid", "Table request too large.");
    const parsed = commandSchema.safeParse(JSON.parse(body));
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      if (field === "name")
        return error(
          "invalid",
          "Enter a name of 1–16 characters, starting with a letter or number.",
        );
      if (field === "code")
        return error("invalid", "Enter the six characters on your invite.");
      return error("invalid", "Invalid table request. Check your choices.");
    }
    const result = await execute(roomStore(), parsed.data);
    return Response.json(result, { headers });
  } catch (e) {
    if (e instanceof SyntaxError)
      return error("invalid", "Invalid table request.");
    if (e instanceof RuleError) return error("conflict", e.message);
    if (e instanceof TableError) return error(e.kind, e.message);
    console.error(
      "Could not update table",
      e instanceof Error ? e.name : "Unknown",
    );
    return error(
      "retry",
      "The table is temporarily unavailable. Please try again.",
    );
  }
}
