export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** Iscrive questo telefono alle notifiche della giornata. Il permesso deve essere già concesso. */
export async function subscribePush(test = false): Promise<{ sent?: number; status?: number }> {
  await navigator.serviceWorker.register("/sw.js");
  const reg = await navigator.serviceWorker.ready;
  const { publicKey } = (await (await fetch("/api/push")).json()) as { publicKey: string };
  const bin = atob(publicKey.replace(/-/g, "+").replace(/_/g, "/"));
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(bin, (c) => c.charCodeAt(0)) }));
  const res = await fetch("/api/push", {
    method: "POST",
    headers: { "content-type": "application/json", "x-player-token": localStorage.getItem("calcetto_session") ?? "" },
    body: JSON.stringify({ sub: sub.toJSON(), test }),
  });
  if (!res.ok) throw new Error("Il server non ha salvato l'iscrizione.");
  return res.json();
}
