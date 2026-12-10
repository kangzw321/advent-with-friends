import { Cards, Container, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import rawContent from "@/content/pricing.json";
import type { ContentDocument } from "@/lib/content";

import { siteConfig as config } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { FaqList, SectionBody } from "./PageParts";
import { renderCopy } from "./CopyText";

const content = rawContent as unknown as ContentDocument;
const strings = uiStringsFor(content.locale);
const plans = content.sections.find((section) => section.id === "plans");

function Price({ body }: { body: string }) {
  const match = body.match(/^\$([\d.]+)/);
  return <><p className="price"><sup>$</sup>{match?.[1] || body}</p><span className="price-note">{strings.oneTime}</span></>;
}

export default function PricingPage() {
  return <><SiteHeader config={config} /><main id="main-content"><div className="page-opening pricing-intro"><Container><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></Container></div><div className="pricing-content"><Container><Section id="plans" title={plans?.title} lead={plans?.body}><Cards><article className="price-card free-card"><h2>{strings.free}</h2><p className="price"><sup>$</sup>0</p><span className="price-note">{strings.noCharge}</span><ul><li>{strings.twentyFourDoors}</li><li>{strings.unlimitedVisitors}</li><li>{strings.fiveNotesPerPerson}</li></ul><a className="button button-secondary" href="/#create-calendar">{content.ctas[0]?.label || strings.createCalendarLink}</a></article>{(plans?.items || []).map((item, index) => <article className={`price-card${index === 2 ? " featured" : ""}`} key={item.title}><h2>{item.title}</h2><Price body={item.body} /><ul>{(strings.pricingBenefits[index] || []).map((benefit) => <li key={benefit}>{benefit}</li>)}</ul></article>)}</Cards></Section></Container>{content.sections.filter((section) => section.id !== "plans" && section.id !== "faq").map((section) => <Section key={section.id} id={section.id} title={section.title} lead={section.body} band><SectionBody section={section} /></Section>)}<Section id="faq" title={content.sections.find((section) => section.id === "faq")?.title} lead={content.sections.find((section) => section.id === "faq")?.body}><FaqList items={content.faq} /><p><a className="text-link" href="/refund-policy/">{strings.readRefundPolicy}</a></p></Section></div></main><SiteFooter config={config} /></>;
}
