"use client";

import { usePathname } from "next/navigation";
import { Header, Footer } from "@/components/Layout";
import { siteConfig as defaultConfig } from "@/lib/site-config";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

function Brand({ config }: { config: SiteConfig }) {
  return <a className="brand" href="/" aria-label={`${config.brandName} home`}>
    {config.brandLogo ? <img className="brand-logo" src={config.brandLogo} alt="" /> : <span className="brand-door" aria-hidden="true"><i>24</i></span>}
    <span>Advent <em>with Friends</em></span>
  </a>;
}

export function SiteHeader({ config = defaultConfig, currentPath }: { config?: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  const activePath = currentPath ?? pathname;
  const s = uiStringsFor(config.language);
  const links = config.nav.map((item) => <a key={item.href} href={item.href} aria-current={activePath === item.href ? "page" : undefined}>{item.label}</a>);
  return <Header brand={<Brand config={config} />} links={links} actions={<a className="button button-small header-cta" href="/#create">{s.createCalendar}</a>} menuLabel={s.menu} className="site-header" />;
}

export function SiteFooter({ config = defaultConfig }: { config?: SiteConfig }) {
  return <Footer className="site-footer" smallprint={<><span>{config.footerNote}</span><span>© {new Date().getFullYear()} Advent with Friends</span></>}>
    {(config.footerGroups || []).map((group) => <div key={group.title}><h2>{group.title}</h2>{group.links.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}</div>)}
  </Footer>;
}
