export class ServiceError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
  }
}

export function parsePositiveIntId(rawId, entityLabel = "ID data") {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new ServiceError(`${entityLabel} tidak valid.`, 400);
  }
  return parsed;
}

export function handleApiError(error, fallbackMessage, logContext) {
  if (
    error?.digest === "HANGING_PROMISE_REJECTION" ||
    error?.digest === "NEXT_REDIRECT" ||
    error?.digest === "NEXT_HTTP_ERROR_FALLBACK;404"
  ) {
    throw error;
  }
  if (error instanceof ServiceError) {
    return Response.json({ message: error.message }, { status: error.status });
  }
  if (error instanceof SyntaxError) {
    return Response.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }
  if (error?.code === "P2025") {
    return Response.json({ message: "Data tidak ditemukan." }, { status: 404 });
  }
  if (error?.code === "P2003") {
    return Response.json(
      { message: "Data masih terhubung dengan data lain dan tidak dapat dihapus." },
      { status: 409 }
    );
  }
  console.error(`${logContext} error:`, error);
  return Response.json({ message: fallbackMessage }, { status: 500 });
}
