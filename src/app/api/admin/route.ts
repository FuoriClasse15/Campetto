import { NextResponse } from "next/server";
import { adminToken, checkPin } from "@/lib/server/auth";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { pin?: string };
  if (!body.pin || !checkPin(body.pin)) {
    return NextResponse.json({ ok: false, error: "PIN errato" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, token: adminToken() });
}
