import { resolveLocale } from "@/i18n";
import { href, locales, type Locale } from "@/i18n/config";
import { buildMetadata, breadcrumbLd, collectionLd } from "@/lib/seo";
import { db } from "@/lib/db";
import { getBlogPosts } from "@/lib/queries";
import { Breadcrumbs, EmptyState, JsonLd } from "@/components/ui";
import { BlogCard } from "@/components/BlogCard";

type Props = { params: Promise<{ locale: string }> };

async function localesWithPosts() {
  const rows = await db.blogPost.groupBy({ by: ["locale"], where: { status: "PUBLISHED" }, _count: { _all: true } });
  return locales.filter((l) => rows.some((r) => r.locale === l));
}

export async function generateMetadata({ params }: Props) {
  const { locale, t } = await resolveLocale(params);
  const have = await localesWithPosts();
  // The blog is only indexed once a real article exists in this language
  return buildMetadata({ locale, path: "/blog", title: t.blog.metaTitle, description: t.blog.metaDescription, alternateLocales: have.length ? have : [locale], noindex: !have.includes(locale) });
}

export default async function BlogPage({ params }: Props) {
  const { locale, t } = await resolveLocale(params);
  const posts = await getBlogPosts(locale as Locale);
  return (
    <>
      <JsonLd data={[breadcrumbLd([{ name: t.nav.home, url: href(locale) }, { name: t.blog.title, url: href(locale, "/blog") }]), ...(posts.length ? [collectionLd({ name: t.blog.title, description: t.blog.metaDescription, url: href(locale, "/blog"), items: posts.map((p) => ({ name: p.title, url: href(locale, `/blog/${p.slug}`) })) })] : [])]} />
      <div className="container-x pt-4"><Breadcrumbs items={[{ name: t.nav.home, href: href(locale) }, { name: t.blog.title }]} /></div>
      <header className="container-x mt-4 max-w-[760px]">
        <h1 className="text-[44px] md:text-[52px] leading-tight">{t.blog.title}</h1>
        <p className="text-ink-2 mt-2 text-[17px]">{t.blog.subtitle}</p>
      </header>
      <div className="container-x mt-8">
        {posts.length ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">{posts.map((p) => <BlogCard key={p.id} p={p} locale={locale} t={t} />)}</div>
        ) : (
          <EmptyState text={t.blog.text} cta={t.nav.questions} href={href(locale, "/questions")} />
        )}
      </div>
      <div className="h-12" />
    </>
  );
}
