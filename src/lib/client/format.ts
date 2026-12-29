export function fmtDay(iso: string) {
  return new Date(iso).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
}
export function fmtShort(iso: string) {
  return new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" });
}
export function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}
export function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function toLocalInput(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function shortName(name: string) {
  const parts = name.split(" ");
  if (parts.length === 1) return name;
  return `${parts[0]} ${parts[1].charAt(0)}.`;
}
