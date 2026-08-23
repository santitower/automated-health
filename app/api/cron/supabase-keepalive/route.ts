export const dynamic = "force-dynamic";

const probes = [
  { table: "health_profiles", column: "user_id" },
  { table: "meal_plans", column: "id" },
  { table: "saved_meals", column: "meal_key" },
] as const;

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !publishableKey) {
    throw new Error("Supabase is not configured for the keep-alive route.");
  }

  return { url, publishableKey };
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }

  try {
    const { url, publishableKey } = getSupabaseConfig();
    const responses = await Promise.all(probes.map(async ({ table, column }) => {
      const endpoint = new URL(`/rest/v1/${table}`, url);
      endpoint.searchParams.set("select", column);
      endpoint.searchParams.set("limit", "1");

      return fetch(endpoint, {
        cache: "no-store",
        headers: {
          apikey: publishableKey,
          authorization: `Bearer ${publishableKey}`,
        },
      });
    }));

    const failedProbe = responses.find((response) => !response.ok);
    if (failedProbe) {
      console.error(`Supabase keep-alive failed with status ${failedProbe.status}.`);
      return Response.json({ ok: false }, { status: 502 });
    }

    return Response.json({ ok: true, probes: responses.length });
  } catch (error) {
    console.error("Supabase keep-alive request failed.", error);
    return Response.json({ ok: false }, { status: 502 });
  }
}
