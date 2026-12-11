export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

export const ymd = (d: Date) => {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};
export const todayStr = () => ymd(new Date());
export const addDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return ymd(d);
};

export const daysBetween = (a: string, b: string) =>
  Math.round((+new Date(a + "T00:00") - +new Date(b + "T00:00")) / 86400000);

export function dueLabel(
  due: string,
  t: (k: "due.today" | "due.tomorrow" | "due.in2" | "due.late", p?: Record<string, string | number>) => string,
  locale: string,
): string {
  const today = todayStr();
  if (due === today) return t("due.today");
  if (due === addDays(1)) return t("due.tomorrow");
  if (due === addDays(2)) return t("due.in2");
  if (due < today) return t("due.late", { n: daysBetween(today, due) });
  try {
    return new Date(due + "T00:00").toLocaleDateString(locale, { day: "numeric", month: "short" });
  } catch {
    return due;
  }
}

export const money = (n: number) => Math.round(n).toLocaleString("en-US");

export function waLink(phone: string, text: string): string {
  let p = phone.replace(/\D/g, "");
  if (p.startsWith("0")) p = "92" + p.slice(1);
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}

export async function resizeImage(file: File, max = 480): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("image"))), "image/jpeg", 0.75),
  );
}

export const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });

export const dataUrlToBlob = async (u: string) => (await fetch(u)).blob();
