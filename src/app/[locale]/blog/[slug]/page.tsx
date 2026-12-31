import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { resolveLocale } from "@/i18n";
import { href, type Locale } from "@/i18n/config";
import { buildMetadata, breadcrumbLd, articleLd } from "@/lib/seo";
import { getBlogPostBySlug, getBlogPosts } from "@/lib/queries";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { date, fmt } from "@/lib/format";
import { Breadcrumbs, HubCta, JsonLd, Notice } from "@/components/ui";
import { Markdown, readingMinutes } from "@/components/Markdown";
import { BlogCard } from "@/components/BlogCard";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await resolveLocale(params);
  const { slug } = await params;
  const p = await getBlogPostBySlug(locale, slug);
  if (!p) return {};
  const pl = p.locale as Locale;
  return buildMetadata({ locale: pl, path: `/blog/${slug}`, title: `${p.title} | AskARoamer`, description: p.summary, image: p.coverUrl ?? undefined, alternateLocales: [pl], noindex: p.status !== "PUBLISHED", type: "article" });
}

export default async function BlogPostPage({ params }: Props) {
  const { locale, t } = await resolveLocale(params);
  const { slug } = await params;
  const [p, user] = await Promise.all([getBlogPostBySlug(locale, slug), getCurrentUser()]);
  if (!p) notFound();
  if (p.locale !== locale) permanentRedirect(href(p.locale as Locale, `/blog/${slug}`));
  if (p.status !== "PUBLISHED" && !can.isAdmin(user)) notFound();
  const [sameCity, sameCat] = await Promise.all([
    p.citySlug ? getBlogPosts(locale, { city: p.citySlug, take: 4, excludeId: p.id }) : Promise.resolve([]),
    p.categorySlug ? getBlogPosts(locale, { category: p.categorySlug, take: 4, excludeId: p.id }) : Promise.resolve([]),
  ]);
  const related = [...sameCity, ...sameCat].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i).slice(0, 3);
  const url = href(locale, `/blog/${slug}`);
  const crumbs = [{ name: t.nav.home, url: href(locale) }, { name: t.blog.title, url: href(locale, "/blog") }, { name: p.title, url }];
  const askParams: Record<string, string> = {};
  if (p.citySlug) askParams.city = p.citySlug;
  if (p.categorySlug) askParams.category = p.categorySlug;
  return (
    <>
      <JsonLd data={[articleLd({ url, title: p.title, description: p.summary, image: p.coverUrl ?? undefined, author: p.authorName, published: p.publishedAt, modified: p.updatedAt, locale: p.locale, section: p.categoryName }), breadcrumbLd(crumbs)]} />
      <div className="container-x pt-4"><Breadcrumbs items={[{ name: t.nav.home, href: href(locale) }, { name: t.blog.title, href: href(locale, "/blog") }, { name: p.title }]} /></div>
      <article className="container-x mt-4 max-w-[760px]">
        {p.status !== "PUBLISHED" && <div className="mb-4"><Notice kind="warn">{t.statuses.DRAFT}</Notice></div>}
        <h1 className="text-[38px] md:text-[48px] leading-tight">{p.title}</h1>
        <p className="mt-2 text-[14px] text-ink-2">{[fmt(t.blog.by, { name: p.authorName }), p.publishedAt ? date(p.publishedAt, locale) : null, fmt(t.blog.readMinutes, { n: readingMinutes(p.body) })].filter(Boolean).join(" · ")}</p>
        <p className="mt-4 text-[18px] text-ink-2 leading-relaxed">{p.summary}</p>
        {p.coverUrl && <div className="relative h-[240px] md:h-[360px] rounded-[16px] overflow-hidden mt-6"><Image src={p.coverUrl} alt="" fill priority sizes="760px" className="object-cover" /></div>}
        <div className="mt-6"><Markdown source={p.body} /></div>
        {(p.citySlug || p.categorySlug) && (
          <div className="mt-8 flex flex-wrap gap-2">
            {p.citySlug && <Link className="chip hover:bg-brand-50" href={href(locale, `/cities/${p.citySlug}`)}>{fmt(t.blog.cityLink, { city: p.cityName ?? "" })}</Link>}
            {p.categorySlug && <Link className="chip hover:bg-brand-50" href={href(locale, `/categories/${p.categorySlug}`)}>{p.categoryName}</Link>}
            {p.citySlug && p.categorySlug && <Link className="chip hover:bg-brand-50" href={href(locale, `/cities/${p.citySlug}/${p.categorySlug}`)}>{p.cityName} · {p.categoryName}</Link>}
          </div>
        )}
      </article>
      <HubCta trackPage="blog" className="container-x mt-10 max-w-[760px]" title={t.blog.ctaTitle} primary={t.questions.askButton} primaryHref={href(locale, "/questions/ask", askParams)} secondary={t.nav.roamers} secondaryHref={p.citySlug ? href(locale, `/roamers/${p.citySlug}`) : href(locale, "/roamers")} />
      {related.length > 0 && (
        <section className="container-x mt-10">
          <h2 className="text-[26px] mb-4">{t.blog.related}</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">{related.map((r) => <BlogCard key={r.id} p={r} locale={locale} t={t} />)}</div>
        </section>
      )}
      <div className="h-12" />
    </>
  );
}
