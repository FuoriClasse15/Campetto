export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** Iscrive questo telefono alle notifiche della giornata. Il permesso deve essere già concesso. */
export async function subscribePush(playerId: number | null) {
  await navigator.serviceWorker.register("/sw.js");
  const reg = await navigator.serviceWorker.ready;
  const { publicKey } = (await (await fetch("/api/push")).json()) as { publicKey: string };
  const bin = atob(publicKey.replace(/-/g, "+").replace(/_/g, "/"));
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(bin, (c) => c.charCodeAt(0)) }));
  const res = await fetch("/api/push", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sub: sub.toJSON(), playerId }),
  });
  if (!res.ok) throw new Error("subscribe failed");
}
