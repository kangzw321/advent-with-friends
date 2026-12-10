import type { ReactNode } from "react";
import { Points } from "@/components/Layout";
import type { ContentSection } from "@/lib/content";
import { renderCopy } from "./CopyText";

export function CopyParagraph({ children, className }: { children: string; className?: string }) {
  return <p className={className}>{renderCopy(children)}</p>;
}

export function SectionBody({ section }: { section: ContentSection }) {
  return <>
    {section.body ? <CopyParagraph>{section.body}</CopyParagraph> : null}
    {section.steps ? <Points ordered items={section.steps.map((step) => ({ title: step.title, text: renderCopy(step.body) }))} /> : null}
    {section.items ? <Points items={section.items.map((item) => ({ title: item.title, text: renderCopy(item.body) }))} /> : null}
    {section.table ? <figure className="table-figure"><div className="table-scroll"><table><caption>{section.table.caption}</caption><thead><tr>{section.table.columns.map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead><tbody>{section.table.rows.map((row, index) => <tr key={row.recordKey || index}>{row.cells.map((cell, cellIndex) => cellIndex === 0 ? <th scope="row" key={cellIndex}>{cell}</th> : <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div>{section.table.lastCheckedAt ? <figcaption>Checked <time dateTime={section.table.lastCheckedAt}>{new Date(section.table.lastCheckedAt).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric" })}</time></figcaption> : null}</figure> : null}
  </>;
}

export function FaqList({ items }: { items?: Array<{ question: string; answer: string }> }) {
  return <div className="faq-list">{(items || []).map((item) => <details key={item.question}><summary>{item.question}</summary><CopyParagraph>{item.answer}</CopyParagraph></details>)}</div>;
}
