import Link from "next/link";
import type { ReactNode } from "react";

/** Minimal, safe markdown subset (no raw HTML): ## / ### headings, - lists, 1. lists, **bold**, [text](url). */
function safeUrl(u: string) {
  return /^(https?:\/\/|\/|#|mailto:)/i.test(u) ? u : null;
}

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const key = `${keyBase}-${i++}`;
    if (m[1] !== undefined) out.push(<strong key={key}>{m[1]}</strong>);
    else {
      const url = safeUrl(m[3]);
      if (!url) out.push(m[2]);
      else if (url.startsWith("/")) out.push(<Link key={key} href={url} className="link-orange">{m[2]}</Link>);
      else out.push(<a key={key} href={url} className="link-orange" rel="nofollow noopener noreferrer" target="_blank">{m[2]}</a>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let n = 0;
  const flushPara = () => {
    if (para.length) blocks.push(<p key={`b${n++}`}>{inline(para.join(" "), `p${n}`)}</p>);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}>{inline(it, `l${n}-${i}`)}</li>);
    blocks.push(list.ordered ? <ol key={`b${n++}`}>{items}</ol> : <ul key={`b${n++}`}>{items}</ul>);
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trim();
    let m: RegExpMatchArray | null;
    if (!line) { flushPara(); flushList(); continue; }
    if ((m = line.match(/^(#{2,3})\s+(.+)$/))) {
      flushPara(); flushList();
      blocks.push(m[1].length === 2 ? <h2 key={`b${n++}`}>{inline(m[2], `h${n}`)}</h2> : <h3 key={`b${n++}`}>{inline(m[2], `h${n}`)}</h3>);
    } else if ((m = line.match(/^[-*]\s+(.+)$/))) {
      flushPara();
      if (!list || list.ordered) { flushList(); list = { ordered: false, items: [] }; }
      list.items.push(m[1]);
    } else if ((m = line.match(/^\d+\.\s+(.+)$/))) {
      flushPara();
      if (!list || !list.ordered) { flushList(); list = { ordered: true, items: [] }; }
      list.items.push(m[1]);
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara(); flushList();
  return <div className="prose-ar text-[16.5px] text-ink leading-relaxed [&_h2]:text-[28px] [&_h2]:mt-8 [&_h2]:mb-2 [&_h3]:text-[22px] [&_h3]:mt-6 [&_p]:mt-3 [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6 [&_ul]:mt-3 [&_ol]:mt-3 [&_li]:mt-1">{blocks}</div>;
}

/** words / 200 wpm, at least 1 minute */
export function readingMinutes(text: string) {
  return Math.max(1, Math.round(text.trim().split(/\s+/).length / 200));
}
