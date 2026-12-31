import "server-only";
import { cookies } from "next/headers";

/** Queue a GA4 event from a server action; the browser fires it on the next page view (only if analytics were accepted). */
export async function queueEvent(name: string, params: Record<string, string | number> = {}) {
  const jar = await cookies();
  let list: unknown[] = [];
  try { list = JSON.parse(jar.get("ar_evt")?.value ?? "[]"); } catch { list = []; }
  list.push({ name, params });
  jar.set("ar_evt", JSON.stringify(list.slice(-5)), { path: "/", maxAge: 120, sameSite: "lax", httpOnly: false });
}
