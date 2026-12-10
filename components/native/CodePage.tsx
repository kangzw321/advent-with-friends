import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Container, Section } from "@/components/Layout";
import { OpenCalendar } from "./OpenCalendar";
import { renderCopy } from "./CopyText";
import { SectionBody, FaqList } from "./PageParts";
import rawContent from "@/content/code.json";
import type { ContentDocument } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig as config } from "@/lib/site-config";

const content = rawContent as unknown as ContentDocument;

export default function CodePage() {
  const s = uiStringsFor(content.locale);
  return <><SiteHeader config={config} /><main id="main-content"><div className="code-shell"><div className="page-opening"><Container><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></Container></div><Container><OpenCalendar strings={s} /></Container></div>{content.sections.map((section, i) => <Section key={section.id} id={section.id} title={section.title} band={i % 2 === 1} aside={section.image ? <figure className="paper-picture"><img src={section.image.src} alt={section.image.alt} width={section.image.width} height={section.image.height} /><figcaption>{section.image.caption}</figcaption></figure> : undefined}><SectionBody section={section} /></Section>)}<Section id="code-faq" title="Opening a calendar, answered"><FaqList items={content.faq} /><div className="closing-actions"><a className="button" href={content.ctas[0]?.href || "/#create-calendar"}>{content.ctas[0]?.label || s.createCalendarLink}</a></div></Section></main><SiteFooter config={config} /></>;
}
