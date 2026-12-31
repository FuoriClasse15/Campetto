import { NextResponse } from "next/server";
import { adminToken, checkAdminPin } from "@/lib/server/auth";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { pin?: string };
  if (!body.pin || !checkAdminPin(body.pin)) {
    await new Promise((r) => setTimeout(r, 1500)); // rallenta chi tira a indovinare
    return NextResponse.json({ ok: false, error: "PIN errato" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, token: await adminToken() });
}
