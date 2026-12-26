import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { generateSqlBackup } from "@/services/backup.service";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { filename, content } = await generateSqlBackup();
    return new Response(content, {
      status: 200,
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error, "Gagal membuat backup database SQL.", "GET /api/backup/sql");
  }
}
