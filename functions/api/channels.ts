import { capacitorCorsHeaders } from "../_shared/cors";

interface CatalogRow {
  id: string;
  categoryId: string;
  name: string;
  streamUrl: string;
  logoColor: string;
  description: string;
  isLive: number;
  number: number;
  sourceId: string | null;
  logoUrl: string | null;
}

interface D1Statement {
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  bind(...values: (string | number)[]): D1Statement;
}

interface D1Binding {
  prepare(query: string): D1Statement;
}

interface PagesFunctionContext {
  env: { DB: D1Binding };
}

export async function onRequestGet({
  env,
}: PagesFunctionContext): Promise<Response> {
  try {
    const activeCatalog = await env.DB.prepare(
      "SELECT value FROM catalog_metadata WHERE key = 'active_catalog_id'",
    ).first<{ value: string }>();

    if (!activeCatalog) {
      return Response.json(
        { error: "The D1 channel catalog has not been imported yet." },
        {
          status: 503,
          headers: capacitorCorsHeaders({
            "Cache-Control": "no-store",
          }),
        },
      );
    }

    const { results } = await env.DB.prepare(
      `SELECT
          id,
          category_id AS categoryId,
          name,
          stream_url AS streamUrl,
          logo_color AS logoColor,
          description,
          is_live AS isLive,
          number,
          source_id AS sourceId,
          logo_url AS logoUrl
        FROM channels
        WHERE catalog_id = ?
        ORDER BY number ASC`,
    )
      .bind(activeCatalog.value)
      .all<CatalogRow>();

    return Response.json(
      { channels: results },
      {
        headers: capacitorCorsHeaders({
          "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
        }),
      },
    );
  } catch (error) {
    console.error("Failed to load the channel catalog from D1", error);
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes("no such table")
    ) {
      return Response.json(
        {
          error:
            "The D1 catalog schema is missing. Run the D1 migration against the database bound as DB, then import the channel catalog.",
        },
        {
          status: 503,
          headers: capacitorCorsHeaders({
            "Cache-Control": "no-store",
          }),
        },
      );
    }
    return Response.json(
      { error: "Unable to load the channel catalog." },
      {
        status: 503,
        headers: capacitorCorsHeaders({
          "Cache-Control": "no-store",
        }),
      },
    );
  }
}
