import type { ReactNode } from "react";
import { Section, Points, Cards } from "@/components/Layout";
import { contentFor, type PageContent, type ContentSection, type ContentFaq, type ContentItem } from "@/lib/content";

export function Opening({ content, children, className = "" }: { content: PageContent; children?: ReactNode; className?: string }) {
  return <section className={`page-opening ${className}`}><div className="ss-container"><h1>{content.h1}</h1>{content.heroText ? <p className="lead">{content.heroText}</p> : null}{children}</div></section>;
}

function Body({ text }: { text?: string }) {
  if (!text) return null;
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return <p>{parts.map((part, i) => {
    const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    return match ? <a key={i} href={match[2]}>{match[1]}</a> : part;
  })}</p>;
}

export function CopySection({ section }: { section: ContentSection }) {
  const items = (section.items ?? section.steps ?? []) as ContentItem[];
  return <Section id={section.id} title={section.title} lead={section.body}>
    {items.length ? <Points ordered={Boolean(section.steps)} items={items.map((item) => ({ title: item.title, text: <Body text={item.body} /> }))} /> : null}
    {section.table ? <div className="table-wrap"><table><caption>{section.table.caption}</caption><thead><tr>{section.table.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{section.table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{cell}</td>)}</tr>)}</tbody></table></div> : null}
  </Section>;
}

export function FaqSection({ faq, id = "faq", title = "Frequently asked questions" }: { faq?: ContentFaq[]; id?: string; title?: string }) {
  if (!faq?.length) return null;
  return <Section id={id} title={title}><div className="faq-list">{faq.map((item) => <details key={item.question}><summary>{item.question}</summary><Body text={item.answer} /></details>)}</div></Section>;
}

export function DoorPicture({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  return <figure className="paper-picture"><img src={src} alt={alt} />{caption ? <figcaption>{caption}</figcaption> : null}</figure>;
}

export { contentFor, Cards };
