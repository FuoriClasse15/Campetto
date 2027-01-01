import { createCipheriv, createECDH, createPrivateKey, generateKeyPairSync, hkdfSync, randomBytes, sign, type JsonWebKey } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pushSubs, settings } from "@/db/schema";

// Web Push (RFC 8291 + VAPID) usando solo il modulo crypto di Node.
const b64u = (b: Buffer) => b.toString("base64url");

export type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };

const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;

export function validSub(s: unknown): s is Sub {
  const x = s as Sub;
  try {
    const u = new URL(x.endpoint);
    return (
      u.protocol === "https:" &&
      PUSH_HOSTS.test(u.hostname) &&
      Buffer.from(x.keys.p256dh, "base64url").length === 65 &&
      Buffer.from(x.keys.auth, "base64url").length === 16
    );
  } catch {
    return false;
  }
}

/** Le chiavi VAPID vengono create una volta sola e salvate nel database. */
export async function vapid(): Promise<{ publicKey: string; jwk: JsonWebKey }> {
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  await db
    .insert(settings)
    .values({ key: "vapid", value: JSON.stringify(privateKey.export({ format: "jwk" })) })
    .onConflictDoNothing();
  const [row] = await db.select().from(settings).where(eq(settings.key, "vapid"));
  const jwk = JSON.parse(row.value) as JsonWebKey;
  const publicKey = b64u(Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, "base64url"), Buffer.from(jwk.y!, "base64url")]));
  return { publicKey, jwk };
}

export function encrypt(sub: Sub, payload: string): Buffer {
  const uaPublic = Buffer.from(sub.keys.p256dh, "base64url");
  const auth = Buffer.from(sub.keys.auth, "base64url");
  const as = createECDH("prime256v1");
  const asPublic = as.generateKeys();
  const hkdf = (salt: Buffer, ikm: Buffer, info: Buffer, len: number) => Buffer.from(hkdfSync("sha256", ikm, salt, info, len));
  const ikm = hkdf(auth, as.computeSecret(uaPublic), Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic]), 32);
  const salt = randomBytes(16);
  const cipher = createCipheriv("aes-128-gcm", hkdf(salt, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16), hkdf(salt, ikm, Buffer.from("Content-Encoding: nonce\0"), 12));
  const body = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

type Msg = { title: string; body: string; url: string };

/** Invia la notifica agli iscritti (tutti, alcuni giocatori o un solo telefono). */
export async function sendPush(msg: Msg, origin: string, only: { playerIds?: number[]; endpoint?: string } = {}) {
  const { publicKey, jwk } = await vapid();
  const key = createPrivateKey({ key: jwk, format: "jwk" });
  const subs = (await db.select().from(pushSubs)).filter(
    (s) =>
      (!only.endpoint || s.endpoint === only.endpoint) &&
      (!only.playerIds || (s.playerId != null && only.playerIds.includes(s.playerId))),
  );
  let status = 0;
  const results = await Promise.all(
    subs.map(async (s) => {
      try {
        const head = b64u(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
        const claims = b64u(Buffer.from(JSON.stringify({ aud: new URL(s.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: origin })));
        const sig = b64u(sign("sha256", Buffer.from(`${head}.${claims}`), { key, dsaEncoding: "ieee-p1363" }));
        const res = await fetch(s.endpoint, {
          method: "POST",
          headers: {
            Authorization: `vapid t=${head}.${claims}.${sig}, k=${publicKey}`,
            "Content-Encoding": "aes128gcm",
            "Content-Type": "application/octet-stream",
            TTL: "86400",
            Urgency: "high",
          },
          body: new Uint8Array(encrypt({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg))),
          signal: AbortSignal.timeout(5000),
        });
        if (res.status === 404 || res.status === 410) await db.delete(pushSubs).where(eq(pushSubs.endpoint, s.endpoint));
        status = res.status;
        if (!res.ok) console.error("push rifiutata", new URL(s.endpoint).hostname, res.status, await res.text());
        return res.ok;
      } catch (e) {
        console.error("push non inviata", e);
        return false;
      }
    }),
  );
  return { sent: results.filter(Boolean).length, status };
}

export const notifyAll = async (msg: Msg, origin: string) => (await sendPush(msg, origin)).sent;
