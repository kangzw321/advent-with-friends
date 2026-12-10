import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Container } from "@/components/Layout";
import { OpenCalendar } from "@/components/native/OpenCalendar";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig as config } from "@/lib/site-config";

export function generateStaticParams() { return [{ token: "calendar" }]; }

export default async function CalendarPage({ params }: { params: Promise<{ token: string }> }) {
  const { token: _token } = await params;
  return <><SiteHeader config={config} /><main id="main-content"><div className="code-shell"><div className="page-opening"><Container><h1>A calendar from your friend</h1><p className="lead">Choose an open door and add a little December magic.</p></Container></div><Container><div className="code-tool"><OpenCalendar strings={uiStringsFor("en")} /></div></Container></div></main><SiteFooter config={config} /></>;
}
