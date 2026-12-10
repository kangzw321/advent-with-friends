"use client";
import { useEffect, useRef, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";

type Calendar = { token:string; code:string; manage_password:string; share_url:string; owner_name:string; style:string; season_year:number; filled_doors:number; total_doors:number };
const styles = [{id:"gingerbread",label:"Gingerbread",color:"#a9693f"},{id:"snowy",label:"Snowy night",color:"#28546b"},{id:"candy-cane",label:"Candy cane",color:"#b64237"}];

function drawStory(canvas: HTMLCanvasElement, cal: Calendar) {
  canvas.width=1080; canvas.height=1920; const c=canvas.getContext("2d"); if(!c)return;
  c.fillStyle="#0e3b2e";c.fillRect(0,0,1080,1920);c.fillStyle="#ffb4a2";
  for(let i=0;i<45;i++){const x=(i*197)%1040+20,y=(i*313)%1820+30;c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill();}
  c.textAlign="center";c.fillStyle="#fff8e8";c.font="bold 62px Georgia";c.fillText("Advent with Friends",540,190);
  c.font="bold 106px Georgia";c.fillText(`${cal.owner_name}’s`,540,390);c.fillText("Advent calendar",540,520);
  c.fillStyle="#f2c14e";c.font="bold 48px Arial";c.fillText("Write a secret note behind a door",540,660);
  const color=styles.find(s=>s.id===cal.style)?.color||"#b64237";c.fillStyle=color;c.fillRect(210,760,660,480);
  c.fillStyle="#fff8e8";c.font="bold 76px Arial";c.fillText("24 doors · one each day",540,880);
  c.font="bold 118px monospace";const code=`${cal.code.slice(0,5)} ${cal.code.slice(5)}`;c.fillText(code,540,1070);
  c.fillStyle="#fff8e8";c.font="44px Arial";c.fillText("Enter this code at Advent with Friends",540,1390);
  c.font="bold 54px Arial";c.fillText("No app · no sign-up",540,1490);
  c.fillStyle="#ffb4a2";c.font="bold 60px Georgia";c.fillText("Your people, behind every door.",540,1690);
}

export function CreateCalendar({ strings:s }: { strings:UiStrings }) {
  const [name,setName]=useState(""); const [style,setStyle]=useState("gingerbread");
  const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [calendar,setCalendar]=useState<Calendar|null>(null);
  const [toast,setToast]=useState(""); const [storyOpen,setStoryOpen]=useState(false); const [password,setPassword]=useState(""); const [deleted,setDeleted]=useState(false);
  const nameRef=useRef<HTMLInputElement>(null); const resultRef=useRef<HTMLDivElement>(null); const canvasRef=useRef<HTMLCanvasElement>(null); const previewRef=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{if(calendar){drawStory(previewRef.current!,calendar);resultRef.current?.scrollIntoView({block:"nearest",behavior:"smooth"});}},[calendar]);
  useEffect(()=>{if(storyOpen&&calendar)drawStory(canvasRef.current!,calendar);},[storyOpen,calendar]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(""),2200);return()=>clearTimeout(t);},[toast]);
  async function copy(value:string){await navigator.clipboard.writeText(value);setToast(s.copied);}
  async function create(ownerName=name){
    if(!ownerName.trim()){setError(s.enterNameFirst);nameRef.current?.focus();return;}
    setBusy(true);setError("");
    try{
      const response=await fetch("/api/calendars",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({owner_name:ownerName.trim(),style,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,start_mode:"december1"})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||s.couldNotCreate);
      setCalendar(data);setDeleted(false);setPassword("");
    }catch(e){setError(e instanceof Error?e.message:s.couldNotCreate);}finally{setBusy(false);}
  }
  function download(){if(!calendar)return;const canvas=document.createElement("canvas");drawStory(canvas,calendar);const a=document.createElement("a");a.download=`${calendar.owner_name.toLowerCase().replace(/[^a-z0-9]+/g,"-")}-advent-story.png`;a.href=canvas.toDataURL("image/png");a.click();}
  async function remove(){if(!calendar||!password)return;setBusy(true);setError("");try{const r=await fetch(`/api/calendars/${calendar.token}`,{method:"DELETE",headers:{"content-type":"application/json"},body:JSON.stringify({manage_password:password})});const d=await r.json();if(!r.ok)throw new Error(d.error);setDeleted(true);}catch(e){setError(e instanceof Error?e.message:s.networkError)}finally{setBusy(false);}}
  const shareText=`Write a secret note in ${name||calendar?.owner_name||"my"}'s advent calendar`;
  return <div id="create" className="tool-card" data-tool-id="create-calendar" data-tool-primary>
    {calendar&&!deleted ? <div className="success-state" data-tool-output ref={resultRef}>
      <div className="calendar-summary"><div><h2>{s.calendarReady}</h2><p>{calendar.owner_name} · {calendar.season_year} · <span data-door-count>{calendar.filled_doors}/{calendar.total_doors} {s.doorsFilled}</span></p></div><span className="door-count">{calendar.code.slice(0,5)} {calendar.code.slice(5)}</span></div>
      <div className="mini-doors" aria-label="24 calendar doors">{Array.from({length:24},(_,i)=><span className="mini-door" key={i}>{i+1}</span>)}</div>
      <div className="share-row"><label className="field"><span>{s.shareLink}</span><input readOnly value={calendar.share_url} onFocus={e=>e.currentTarget.select()} /></label><button className="button button-secondary" onClick={()=>copy(calendar.share_url)}>{s.copyLink}</button><a className="button button-quiet" href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${calendar.share_url}`)}`} target="_blank" rel="noreferrer">{s.share}</a></div>
      <div className="credential-grid"><div className="credential"><strong>{s.calendarCode}</strong><code>{calendar.code.slice(0,5)} {calendar.code.slice(5)}</code><a href={`/code/?code=${calendar.code}`}>Open with this code</a></div><div className="credential"><strong>{s.managePassword}</strong><code data-manage-password>{calendar.manage_password}</code><button className="text-link" onClick={()=>copy(calendar.manage_password)}>{s.copyPassword}</button><small>{s.passwordWarning}</small></div></div>
      <div className="story-result"><canvas ref={previewRef} className="story-thumb" aria-label={s.storyAlt} /><div><h3>Share it to your story</h3><p>The picture carries your code, so friends can join even without the link.</p><div className="result-actions"><button className="button button-secondary" onClick={()=>setStoryOpen(true)}>{s.viewStory}</button><button className="button button-quiet" onClick={download}>{s.downloadStory}</button></div></div></div>
      <details className="manage-area"><summary>{s.deleteCalendar}</summary><p>{s.deleteConfirm}</p><div className="manage-row"><label className="field"><span>{s.deletePasswordLabel}</span><input type="password" value={password} onChange={e=>setPassword(e.target.value)} /></label><button className="button button-quiet" aria-busy={busy} onClick={remove}>{busy?s.deleting:s.deleteCalendar}</button></div></details>
      <div className="result-actions" style={{marginTop:18}}><a className="text-link" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(calendar.share_url)}`} target="_blank" rel="noreferrer">Share on X</a><a className="text-link" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(calendar.share_url)}`} target="_blank" rel="noreferrer">Share on Facebook</a><button className="text-link" onClick={()=>setCalendar(null)}>{s.startAnother}</button></div>
    </div> : deleted ? <div className="success-state" data-tool-output><h2>{s.deleted}</h2><button className="button" style={{marginTop:18}} onClick={()=>{setDeleted(false);setCalendar(null);}}>{s.startAnother}</button></div> : <>
      <h2 className="tool-title">{s.createYourCalendar}</h2>
      <form onSubmit={e=>{e.preventDefault();void create();}}>
        <label className="field"><span>Your first name</span><input ref={nameRef} name="calendar-name" autoComplete="given-name" maxLength={40} placeholder="e.g. Maya" value={name} aria-invalid={Boolean(error)} onChange={e=>{setName(e.target.value);setError("");}} /></label>
        <fieldset className="style-picker"><legend>Pick your calendar style</legend>{styles.map(item=><div className="style-option" key={item.id}><input id={`style-${item.id}`} type="radio" name="calendar-style" value={item.id} checked={style===item.id} onChange={()=>setStyle(item.id)} /><label htmlFor={`style-${item.id}`}><span className="style-swatch" style={{"--swatch":item.color} as React.CSSProperties} aria-hidden="true" />{item.label}</label></div>)}</fieldset>
        <button className="button primary-wide" type="submit" aria-disabled={!name.trim()} aria-busy={busy}>{busy?s.creatingCalendar:name.trim()?s.createCalendarLink:s.enterNameFirst}</button>
        <p className="form-hint">Free forever · 24 doors · no accounts for anyone</p>
      </form>
    </>}
    {error?<p className="error-text" role="alert">{error}</p>:null}
    {toast?<div className="toast" role="status">{toast}</div>:null}
    {storyOpen&&calendar?<div className="dialog-backdrop" role="presentation" onClick={e=>{if(e.target===e.currentTarget)setStoryOpen(false)}}><div className="story-dialog" role="dialog" aria-modal="true" aria-labelledby="story-title"><div className="dialog-head"><h2 id="story-title">Your story picture</h2><button className="icon-button" autoFocus onClick={()=>setStoryOpen(false)} aria-label={s.close}>×</button></div><canvas ref={canvasRef} /><button className="button primary-wide" onClick={download}>{s.downloadStory}</button></div></div>:null}
  </div>;
}
