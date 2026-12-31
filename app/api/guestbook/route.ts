import { NextResponse } from "next/server";
import { getEntries } from "@/lib/guestbook";

export const dynamic = "force-dynamic";

export async function GET() {
  const entries = await getEntries();
  return NextResponse.json(entries.map(({ name, content, timestamp }) => ({ name, content, timestamp })));
}
