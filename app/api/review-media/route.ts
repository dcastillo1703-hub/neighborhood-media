import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("key");
  const db = await getSupabaseServerClient();
  if (!key || !db) return new NextResponse(null, { status: 404 });
  const { data, error } = await db.storage.from("approval-media").createSignedUrl(key, 3600);
  if (error || !data) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "private, no-store" } });
}
