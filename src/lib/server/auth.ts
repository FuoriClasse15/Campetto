import { createHash, timingSafeEqual } from "crypto";

function pin() {
  return process.env.ADMIN_PIN || "1234";
}

export function adminToken(): string {
  return createHash("sha256").update("calcetto-admin:" + pin()).digest("hex");
}

export function checkPin(input: string): boolean {
  const a = Buffer.from(String(input));
  const b = Buffer.from(pin());
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isAdminReq(req: Request): boolean {
  const t = req.headers.get("x-admin-token");
  return !!t && t === adminToken();
}
