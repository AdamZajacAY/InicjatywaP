import { NextResponse } from "next/server";
import type { ZodSchema, ZodError } from "zod";

/** Spójny format błędu API dla całej aplikacji */
export type ApiError = {
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
};

/** Parsuje body i waliduje Zodiem. Zwraca sparsowane dane lub odpowiedź 422. */
export async function parseBody<T>(req: Request, schema: ZodSchema<T>): Promise<{ data: T } | NextResponse<ApiError>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Ciało żądania nie jest poprawnym JSON." } },
      { status: 400 }
    );
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of (result.error as ZodError).issues) {
      const key = issue.path.join(".") || "_root";
      fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
    }
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Dane wejściowe zawierają błędy. Sprawdź fieldErrors.",
          fieldErrors,
        },
      },
      { status: 422 }
    );
  }

  return { data: result.data };
}

/** Type guard — sprawdza czy wynik to odpowiedź błędu */
export function isErrorResponse(v: unknown): v is NextResponse<ApiError> {
  return v instanceof NextResponse;
}
