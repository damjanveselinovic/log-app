import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { unauthorizedResponse } from "@/lib/auth/server";
import { logicalDate } from "@/lib/dates";
import { buildExport, toCsv } from "@/lib/server/export";

/** GET /api/export/json or /api/export/csv: everything you've logged, as a download. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/export/[format]">) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;

  const { format } = await ctx.params;
  if (format !== "json" && format !== "csv") {
    return Response.json({ error: "Use /api/export/json or /api/export/csv" }, { status: 404 });
  }

  let data;
  try {
    data = await buildExport(getDb());
  } catch (err) {
    console.error("[export]", err);
    return Response.json({ error: "Couldn't read your data." }, { status: 500 });
  }

  const filename = `log-export-${logicalDate()}.${format}`;
  const body = format === "json" ? JSON.stringify(data, null, 2) : toCsv(data);
  return new Response(body, {
    headers: {
      "Content-Type": format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
