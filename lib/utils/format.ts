export const TIMEZONE = "Asia/Karachi";

export function formatMoney(value: number | string) {
  const amount = Number(value);
  if (Number.isNaN(amount)) return "Rs. 0";
  return `Rs. ${Math.round(amount).toLocaleString("en-US")}`;
}

export function formatDate(value: string | Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: TIMEZONE,
  }).format(new Date(value));
}

export function formatReceiptDate(value: string | Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: TIMEZONE,
  })
    .format(new Date(value))
    .replace(/ /g, "-");
}

export function formatTime(value: string | Date) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: TIMEZONE,
  }).format(new Date(value));
}

export function todayStartIso() {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return `${date}T00:00:00+05:00`;
}

export function todayDateInput() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function dayRangeIso(dateYmd: string) {
  return {
    start: `${dateYmd}T00:00:00+05:00`,
    end: `${dateYmd}T23:59:59.999+05:00`,
  };
}

export function paymentLabel(method: string) {
  return method === "card" ? "Card" : "Cash";
}

export function relationName(
  rel: { name: string } | { name: string }[] | null | undefined
) {
  if (!rel) return "—";
  return Array.isArray(rel) ? (rel[0]?.name ?? "—") : rel.name;
}
