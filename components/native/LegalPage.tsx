import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Container, Section } from "@/components/Layout";
import type { ContentDocument } from "@/lib/content";
import { siteConfig as config } from "@/lib/site-config";
import { SectionBody } from "./PageParts";
import { renderCopy } from "./CopyText";
import { uiStringsFor } from "@/lib/ui-strings";

export function LegalPage({ content }: { content: ContentDocument; path: string }) {
  const s = uiStringsFor(content.locale);
  return <>
    <SiteHeader config={config} />
    <main id="main-content">
      <div className="page-opening"><Container><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></Container></div>
      {content.sections.map(section => <Section key={section.id} id={section.id} title={section.title}><SectionBody section={section} /></Section>)}
      <Section id="back-to-calendar" title={s.legalClosingTitle} band><p>{s.legalClosingBody}</p><div className="closing-actions"><a className="button" href="/#create">{s.createCalendarLink}</a></div></Section>
    </main>
    <SiteFooter config={config} />
  </>;
}
