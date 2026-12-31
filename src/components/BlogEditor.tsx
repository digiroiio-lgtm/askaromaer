import { locales, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/tr";
import { ActionForm, Input, Select, Textarea } from "./forms";
import { saveBlogPostAction } from "@/actions/blog";

type P = { id: string; title: string; summary: string; body: string; locale: string; authorName: string; citySlug: string | null; categorySlug: string | null; coverUrl: string | null };

export function BlogEditor({ locale, t, post, cities, cats, authorDefault }: { locale: Locale; t: Dictionary; post?: P; authorDefault: string; cities: { slug: string; name: string }[]; cats: { slug: string; name: string }[] }) {
  const none = { value: "", label: "—" };
  const covers = [{ value: "", label: "—" }, ...cities.map((c) => ({ value: `/images/cities/${c.slug}.jpg`, label: c.name })), ...cats.map((c) => ({ value: `/images/categories/${c.slug}.jpg`, label: c.name }))];
  return (
    <ActionForm action={saveBlogPostAction} locale={locale} hidden={post ? { postId: post.id } : undefined} className="space-y-4">
      <Input name="title" label={t.admin.blogTitle} defaultValue={post?.title} required />
      <Textarea name="summary" label={t.admin.blogSummary} defaultValue={post?.summary} rows={2} required />
      <Textarea name="body" label={t.admin.blogBody} defaultValue={post?.body} rows={18} required />
      <p className="text-[12.5px] text-muted -mt-2">{t.admin.blogMarkdownHint}</p>
      <div className="grid sm:grid-cols-4 gap-4">
        <Select name="postLocale" label={t.panel.guideLanguage} defaultValue={post?.locale ?? locale} options={locales.map((l) => ({ value: l, label: t.languages[l] }))} />
        <Select name="city" label={t.panel.guideCity} defaultValue={post?.citySlug ?? ""} options={[none, ...cities.map((c) => ({ value: c.slug, label: c.name }))]} />
        <Select name="category" label={t.panel.guideCategory} defaultValue={post?.categorySlug ?? ""} options={[none, ...cats.map((c) => ({ value: c.slug, label: c.name }))]} />
        <Select name="coverUrl" label="Cover" defaultValue={post?.coverUrl ?? ""} options={covers} />
      </div>
      <Input name="authorName" label={t.admin.blogAuthor} defaultValue={post?.authorName ?? authorDefault} required />
      <div className="flex flex-wrap gap-3">
        <button type="submit" name="intent" value="draft" className="btn btn-outline px-6 py-3">{t.admin.blogSaveDraft}</button>
        <button type="submit" name="intent" value="publish" className="btn btn-primary px-6 py-3">{t.admin.blogPublish}</button>
      </div>
    </ActionForm>
  );
}
