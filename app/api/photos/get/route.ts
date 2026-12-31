import { NextRequest, NextResponse } from "next/server";
import { getPhoto } from "@/lib/flickr";

export async function GET(request: NextRequest) {
  const photo = await getPhoto(request.nextUrl.searchParams.get("id") ?? "");
  if (!photo) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(photo);
}
