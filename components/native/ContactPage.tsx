import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Container, Section } from "@/components/Layout";
import { ContactForm } from "./ContactForm";
import { renderCopy } from "./CopyText";
import { SectionBody } from "./PageParts";
import rawContent from "@/content/contact.json";
import type { ContentDocument } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig as config } from "@/lib/site-config";

const content = rawContent as unknown as ContentDocument;

export default function ContactPage() {
  const strings = uiStringsFor(content.locale);
  return <>
    <SiteHeader config={config} />
    <main id="main-content">
      <div className="page-opening"><Container><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></Container></div>
      <Container><ContactForm s={strings} /></Container>
      {content.sections.map((section, index) => <Section key={section.id} id={section.id} title={section.title} band={index % 2 === 1}><SectionBody section={section} /></Section>)}
    </main>
    <SiteFooter config={config} />
  </>;
}
