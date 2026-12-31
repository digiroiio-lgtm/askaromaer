import Link from "next/link";
import Image from "next/image";
import { href, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/tr";
import { date, fmt } from "@/lib/format";
import { readingMinutes } from "./Markdown";
import type { BlogView } from "@/lib/queries";

export function BlogCard({ p, locale, t }: { p: BlogView; locale: Locale; t: Dictionary }) {
  return (
    <article className="card overflow-hidden flex flex-col">
      {p.coverUrl && (
        <Link href={href(locale, `/blog/${p.slug}`)} className="relative block h-[160px]" tabIndex={-1} aria-hidden>
          <Image src={p.coverUrl} alt="" fill sizes="(max-width:768px) 100vw, 360px" className="object-cover" />
        </Link>
      )}
      <div className="p-4 flex-1 flex flex-col">
        <p className="text-[12.5px] text-muted">{[p.cityName ?? p.categoryName, p.publishedAt ? date(p.publishedAt, locale) : null, fmt(t.blog.readMinutes, { n: readingMinutes(p.body) })].filter(Boolean).join(" · ")}</p>
        <h3 className="text-[21px] leading-snug mt-1"><Link href={href(locale, `/blog/${p.slug}`)} className="hover:text-brand">{p.title}</Link></h3>
        <p className="text-[14px] text-ink-2 mt-1.5 leading-relaxed line-clamp-3">{p.summary}</p>
      </div>
    </article>
  );
}
