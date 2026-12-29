// Times the frames of nine Reveals in one game, in an installed Chrome / Edge with a throwaway profile.
// node reveal-bench.mjs <folder of page.html versions> [out.txt] [runs] [dpr] [chrome path]   (no packages needed; Node 22+)
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const [dir=".",outFile="result.txt",runs="2",dpr="1",exe0]=process.argv.slice(2);
const {seq,save}=JSON.parse(readFileSync(join(dir,"seq.json"),"utf8"));
const styles=(process.env.STYLES??"none,insignia,painted2").split(",");
const exe=[exe0,process.env.CHROME,"C:/Program Files/Google/Chrome/Application/chrome.exe","C:/Program Files (x86)/Google/Chrome/Application/chrome.exe","C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(p=>p&&existsSync(p));
if(!exe)throw new Error("no Chrome or Edge found");
const lines=[];const say=(s)=>{console.log(s);lines.push(s);writeFileSync(outFile,lines.join("\n"))};
const srv=createServer((q,r)=>{const n=q.url.split("?")[0].slice(1);if(/^[\w-]+\.html$/.test(n)&&existsSync(join(dir,n))){r.setHeader("content-type","text/html; charset=utf-8");r.end(readFileSync(join(dir,n)))}else{r.statusCode=404;r.end()}});
await new Promise(r=>srv.listen(0,"127.0.0.1",r));const port=srv.address().port;
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const med=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
const inPage=(style,soft)=>`localStorage.setItem("aphelion5.intro","off");${soft?'localStorage.setItem("aphelion5.softgl","1");':""}localStorage.setItem("aphelion5.features",JSON.stringify({unitArt:"${style}"}));
{const M=window.__m={on:false,f:[],t:{}};const G=WebGL2RenderingContext.prototype;for(const n of ["texImage2D","readPixels","getProgramParameter","checkFramebufferStatus","drawElements","drawArraysInstanced","drawArrays"]){const f=G[n];G[n]=function(...a){if(!M.on)return f.apply(this,a);const s=performance.now();const r=f.apply(this,a);M.t[n]=(M.t[n]??0)+performance.now()-s;return r}}
let last=0;const tick=()=>{const t=performance.now();if(M.on)M.f.push(t-last);last=t;requestAnimationFrame(tick)};requestAnimationFrame(tick);
window.__btn=(re,sel="button")=>{const b=[...document.querySelectorAll(sel)].find(e=>new RegExp(re).test(e.textContent)||new RegExp(re).test(e.getAttribute("aria-label")||""));if(!b)throw new Error("no "+re);b.click()};}`;
async function one(page,style){
  const prof=mkdtempSync(join(tmpdir(),"aph-bench-"));
  const soft=process.platform==="linux";
  const p=spawn(exe,["--headless=new","--remote-debugging-port=0",`--user-data-dir=${prof}`,"--no-first-run","--no-default-browser-check","--mute-audio","--window-size=1400,900",...(soft?["--no-sandbox"]:["--enable-gpu"]),"about:blank"],{stdio:["ignore","ignore","pipe"]});
  try{
    const wsUrl=await new Promise((res,rej)=>{let b="";p.stderr.on("data",d=>{b+=d;const m=/DevTools listening on (\S+)/.exec(b);if(m)res(m[1])});setTimeout(()=>rej(new Error("browser did not start")),20000)});
    const list=await (await fetch(`http://127.0.0.1:${new URL(wsUrl).port}/json`)).json();
    const ws=new WebSocket(list.find(t=>t.type==="page").webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
    let id=0;const open=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(open.has(m.id)){open.get(m.id)(m);open.delete(m.id)}};
    const cdp=(method,params={})=>new Promise((r,j)=>{const i=++id;open.set(i,m=>m.error?j(new Error(m.error.message)):r(m.result));ws.send(JSON.stringify({id:i,method,params}))});
    const ev=async(x)=>{const r=await cdp("Runtime.evaluate",{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description??"eval");return r.result.value};
    const until=async(x,ms=20000)=>{const t=Date.now();while(!(await ev(x).catch(()=>false))){if(Date.now()-t>ms)throw new Error("timeout: "+x);await wait(60)}};
    const click=async(x,y)=>{for(const type of ["mouseMoved","mousePressed","mouseReleased"]){await cdp("Input.dispatchMouseEvent",{type,x,y,button:type==="mouseMoved"?"none":"left",clickCount:type==="mouseMoved"?0:1});}};
    await cdp("Page.enable");await cdp("Emulation.setDeviceMetricsOverride",{width:1400,height:900,deviceScaleFactor:+dpr,mobile:false});
    await cdp("Page.addScriptToEvaluateOnNewDocument",{source:inPage(style,soft)});
    await cdp("Page.navigate",{url:`http://127.0.0.1:${port}/${page}`});
    await until(`!!document.querySelector(".brief[data-step=campaign]")`,40000);
    const gpu=await ev(`(()=>{const g=document.createElement("canvas").getContext("webgl2");const e=g.getExtension("WEBGL_debug_renderer_info");return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()`);
    await ev(`__btn("System options")`);await until(`[...document.querySelectorAll("button")].some(b=>/Paste a save/.test(b.textContent))`);await ev(`__btn("Paste a save")`);
    await until(`!!document.querySelector("#textbox-text")`);
    await ev(`(()=>{const t=document.querySelector("#textbox-text");Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(t,${JSON.stringify(JSON.stringify(save))});t.dispatchEvent(new Event("input",{bubbles:true}))})()`);
    await wait(200);await ev(`__btn("^Load$")`);
    await until(`!!document.querySelector(".game[data-prompt] .field[data-sectors] canvas")`);await ev(`(()=>{const M=__m;M.t={};M.f=[];M.on=true})()`);await wait(5000);await ev(`new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
    const load=await ev(`(()=>{const M=__m;M.on=false;return{worst:Math.max(...M.f),t:M.t}})()`);
    const out=[];
    for(const s of seq){
      const at=await ev(`(()=>{const f=document.querySelector(".field"),b=f.getBoundingClientRect(),p=JSON.parse(f.dataset.sectors)["${s.sector}"];return [b.left+p[0],b.top+p[1]]})()`);
      await click(...at);await until(`[...document.querySelectorAll(".popup [role=menuitem]")].some(e=>/Reveal/.test(e.textContent))`,4000);await wait(500);
      await ev(`(()=>{const M=__m;M.t={};M.f=[];M.on=true;__btn("Reveal",".popup [role=menuitem]")})()`);
      await wait(1500);await ev(`new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
      const m=await ev(`(()=>{const M=__m;M.on=false;return{f:M.f,t:M.t}})()`);
      out.push({unit:s.unit,worst:Math.max(...m.f),base:med(m.f),lost:m.f.reduce((a,x)=>a+Math.max(0,x-25),0),t:Object.fromEntries(Object.entries(m.t).filter(([,v])=>v>=.5).map(([k,v])=>[k,+v.toFixed(1)]))});
      await until(`document.querySelector(".field").dataset.anim==="0"`,9000).catch(()=>{});await wait(600);
    }
    await cdp("Browser.close").catch(()=>{});return{out,gpu,load};
  }finally{p.kill();await wait(400);try{rmSync(prof,{recursive:true,force:true})}catch{}}
}
let told=false;const sum=[];
const only=(process.env.PAGES??"").split(",").filter(Boolean);
for(const page of readdirSync(dir).filter(f=>f.endsWith(".html")&&(!only.length||only.includes(f))).sort())for(const st of styles){
  const all=[];for(let i=0;i<+runs;i++){try{const r=await one(page,st);if(!told){told=true;say(`GPU: ${r.gpu}  dpr ${dpr}`)}all.push(r.out);say(`  [${page} ${st}] 5 s after loading, before any Reveal: worst frame ${r.load.worst.toFixed(0)} ms ${JSON.stringify(Object.fromEntries(Object.entries(r.load.t).filter(([,v])=>v>=5).map(([k,v])=>[k,Math.round(v)])))}`)}catch(e){say(`${page} ${st}: ${e.message}`)}}
  if(!all.length)continue;
  say(`== ${page} ${st}`);
  const w=seq.map((s,i)=>med(all.map(r=>r[i].worst)));
  seq.forEach((s,i)=>say(`  ${s.unit} ${s.type.padEnd(8)} worst frame ${w[i].toFixed(0).padStart(5)} ms (usual ${med(all.map(r=>r[i].base)).toFixed(1)}), over 25 ms in all ${med(all.map(r=>r[i].lost)).toFixed(0)} ${JSON.stringify(all[0][i].t)}`));
  sum.push(`${page} ${st}: first Reveal ${w[0].toFixed(0)} ms, later Reveals median ${med(w.slice(1)).toFixed(0)}, max ${Math.max(...w.slice(1)).toFixed(0)}`);
}
say("SUMMARY");sum.forEach(say);srv.close();
