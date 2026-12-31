"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { slugify } from "@/lib/format";
import { getDictionary } from "@/i18n";
import { href, locales } from "@/i18n/config";
import { formLocale, zodErrors, str } from "./helpers";
import type { FormState } from "./state";

const blogSchema = z.object({
  title: str(8, 140),
  summary: str(40, 300),
  body: str(200, 40000),
  postLocale: z.enum(locales),
  authorName: str(2, 80),
  city: z.string().optional(),
  category: z.string().optional(),
  coverUrl: z.string().regex(/^\/images\/[a-z0-9/_-]+\.jpg$/).optional().or(z.literal("")),
  intent: z.enum(["draft", "publish"]),
});

async function requireAdminUser() {
  const u = await getCurrentUser();
  if (!can.isAdmin(u)) throw new Error("Forbidden");
  return u!;
}

async function uniqueSlug(title: string, ignoreId?: string) {
  const base = slugify(title).slice(0, 80) || "post";
  let slug = base;
  for (let i = 2; ; i++) {
    const hit = await db.blogPost.findUnique({ where: { slug } });
    if (!hit || hit.id === ignoreId) return slug;
    slug = `${base}-${i}`;
  }
}

function revalidate(locale: string) {
  revalidatePath(`/${locale}/blog`);
  revalidatePath(`/${locale}/admin`);
}

export async function saveBlogPostAction(_: FormState, fd: FormData): Promise<FormState> {
  const locale = formLocale(fd);
  const t = getDictionary(locale);
  const user = await getCurrentUser();
  if (!can.isAdmin(user)) return { error: t.common.forbidden };
  const parsed = blogSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodErrors(parsed.error, locale);
  const [city, category] = await Promise.all([
    parsed.data.city ? db.city.findUnique({ where: { slug: parsed.data.city } }) : null,
    parsed.data.category ? db.category.findUnique({ where: { slug: parsed.data.category } }) : null,
  ]);
  const id = String(fd.get("postId") ?? "");
  const existing = id ? await db.blogPost.findUnique({ where: { id } }) : null;
  const publish = parsed.data.intent === "publish";
  const data = {
    title: parsed.data.title,
    summary: parsed.data.summary,
    body: parsed.data.body,
    locale: parsed.data.postLocale,
    authorName: parsed.data.authorName,
    coverUrl: parsed.data.coverUrl || null,
    cityId: city?.id ?? null,
    categoryId: category?.id ?? null,
    status: publish ? "PUBLISHED" : "DRAFT",
    publishedAt: publish ? existing?.publishedAt ?? new Date() : existing?.publishedAt ?? null,
  };
  if (existing) await db.blogPost.update({ where: { id: existing.id }, data: { ...data, ...(existing.status === "DRAFT" ? { slug: await uniqueSlug(parsed.data.title, existing.id) } : {}) } });
  else await db.blogPost.create({ data: { ...data, slug: await uniqueSlug(parsed.data.title) } });
  revalidate(locale);
  revalidatePath(`/${parsed.data.postLocale}/blog`);
  return { ok: true, message: publish ? t.admin.blogPublished : t.common.saved, redirectTo: href(locale, "/admin", { tab: "blog" }) };
}

export async function setBlogStatusAction(fd: FormData) {
  await requireAdminUser();
  const id = String(fd.get("postId"));
  const status = String(fd.get("status"));
  if (!["DRAFT", "PUBLISHED"].includes(status)) return;
  const post = await db.blogPost.findUnique({ where: { id } });
  if (!post) return;
  await db.blogPost.update({ where: { id }, data: { status, publishedAt: status === "PUBLISHED" ? post.publishedAt ?? new Date() : post.publishedAt } });
  revalidate(formLocale(fd));
  revalidatePath(`/${post.locale}/blog`);
}

export async function deleteBlogPostAction(fd: FormData) {
  await requireAdminUser();
  const id = String(fd.get("postId"));
  const post = await db.blogPost.findUnique({ where: { id } });
  if (!post) return;
  await db.blogPost.delete({ where: { id } });
  revalidate(formLocale(fd));
  revalidatePath(`/${post.locale}/blog`);
}
