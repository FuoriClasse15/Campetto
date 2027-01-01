self.addEventListener("push", (e) => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(
    self.registration.showNotification(d.title || "Calcetto", {
      body: d.body || "",
      icon: "/icon-192.png",
      data: { url: d.url || "/" },
      badge: "/icon-192.png",
      vibrate: [200, 100, 200],
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(e.notification.data?.url || "/"));
});
