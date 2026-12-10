import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Section, Points, Closing } from "@/components/Layout";
import { CreateCalendar } from "./CreateCalendar";
import { DoorArtwork, faq } from "./PageParts";
import content from "@/content/home.json";
import { uiStringsFor } from "@/lib/ui-strings";

export default function HomePage(){
 const strings=uiStringsFor("en");
 return <><SiteHeader path="/"/><main id="main"><section className="home-opening"><div className="opening"><div className="opening-head"><h1>{content.h1}</h1><p className="lede">{content.heroText}</p></div><CreateCalendar strings={strings}/><a className="opening-link" href="/code/">Already have a code? Open your friend’s calendar</a></div></section>
 <div className="light-section">
 {content.sections.map(section=>{
  if(section.id==="how-it-works")return <Section key={section.id} id={section.id} title={section.title}><p>{section.body}</p><Points ordered items={section.steps?.map((title,i)=>({title,text:section.items?.[i]}))||[]}/></Section>;
  if(section.id==="what-is")return <Section key={section.id} id={section.id} title={section.title} aside={<DoorArtwork variant="vertical" caption={section.image.caption}/>}><p>{section.body}</p><Points items={section.items?.map(text=>({text}))||[]}/></Section>;
  if(section.id==="made-for-group-chats")return <Section key={section.id} id={section.id} title={section.title} band><p>{section.body}</p><Points items={section.items?.map(text=>({text}))||[]}/></Section>;
  if(section.id==="free-calendar")return <Section key={section.id} id={section.id} title={section.title}><p>{section.body}</p><div className="table-wrap"><table className="limits-table"><thead><tr>{section.table.headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{section.table.rows.map(row=><tr key={row[0]}>{row.map((cell,i)=><td key={i} data-label={section.table.headers[i]}>{cell}</td>)}</tr>)}</tbody></table></div><a className="text-link" href="/pricing/">Compare the optional one-time extras</a></Section>;
  if(section.id==="calendar-code")return <Section key={section.id} id={section.id} title={section.title} aside={<DoorArtwork variant="horizontal" caption={section.image.caption}/>}><p>{section.body}</p><a className="text-link" href="/code/">Enter a friend’s calendar code</a></Section>;
  if(section.id==="note-inspiration")return <Section key={section.id} id={section.id} title={section.title} band><p>{section.body}</p><Points items={section.items?.map(text=>({text}))||[]}/></Section>;
  if(section.id==="organizer-tips")return <Section key={section.id} id={section.id} title={section.title} aside={<DoorArtwork variant="vertical" caption={section.image.caption}/>}><p>{section.body}</p><Points items={section.items?.map(text=>({text}))||[]}/></Section>;
  return <Section key={section.id} id={section.id} title={section.title}><p>{section.body}</p>{section.items?<Points items={section.items.map(text=>({text}))}/>:null}</Section>;
 })}
 <Section id="questions" title="Questions, before December begins"><dl className="faq-list">{faq.map(item=><details key={item.question}><summary>{item.question}</summary><p>{item.answer}</p></details>)}</dl><div className="closing-actions"><a className="button" href="#create">Create my calendar link</a><a className="text-link" href="/code/">Or open a friend’s calendar</a></div></Section>
 </div></main><SiteFooter/></>;
}
