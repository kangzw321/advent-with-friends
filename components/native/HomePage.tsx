import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Container, Section, Closing } from "@/components/Layout";
import { CreateCalendar } from "./CreateCalendar";
import { renderCopy } from "./CopyText";
import { SectionBody, FaqList } from "./PageParts";
import rawContent from "@/content/home.json";
import type { ContentDocument } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig as config } from "@/lib/site-config";

const content = rawContent as unknown as ContentDocument;

export default function HomePage() {
  return <><SiteHeader config={config} /><main id="main-content"><div className="home-opening"><Container><div className="home-hero"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></div><div id="create" className="home-tool-wrap"><CreateCalendar strings={uiStringsFor(content.locale)} /></div></Container></div><div className="home-sections">{content.sections.map((section, i) => <Section key={section.id} id={section.id} title={section.title} band={i % 2 === 1} aside={section.image ? <figure className="paper-picture"><img src={section.image.src} alt={section.image.alt} width={section.image.width} height={section.image.height} /><figcaption>{section.image.caption}</figcaption></figure> : undefined}><SectionBody section={section} /></Section>)}<Section id="home-faq" title="A few things worth knowing"><FaqList items={content.faq} /></Section><Closing title={content.closingTitle} line={renderCopy(content.closingBody || "")} action={<Link className="button" href="#create">{content.closingCta?.label || "Create my calendar link"}</Link>} /></div></main><SiteFooter config={config} /></>;
}
