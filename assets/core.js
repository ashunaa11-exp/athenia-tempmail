const DOMAINS=["mailto.plus","fexpost.com","fexbox.org","mailbox.in.ua","rover.info","fextemp.com","any.pink","merepost.com"];
const $=id=>document.getElementById(id);
const esc=s=>String(s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const stripEmoji=s=>String(s||"").replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}️‍⃣]/gu,"").replace(/[ \t]{2,}/g," ").trim();
async function api(p){const r=await fetch("https://atheniachat.my.id"+p,{headers:{Accept:"application/json"}});let d=null;try{d=await r.json()}catch(_){}
 if(!r.ok||!d||d.ok===false)throw new Error((d&&d.error)||("HTTP "+r.status));return d}
function parseDate(t){if(!t)return null;const d=new Date(String(t).replace(" ","T"));return isNaN(d)?null:d}
function fmtFull(t){const d=parseDate(t);return d?d.toLocaleString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"}):String(t||"")}
function relTime(t){const d=parseDate(t);if(!d)return String(t||"");const s=(Date.now()-d)/1000;
 if(s<60)return"baru saja";if(s<3600)return Math.floor(s/60)+" mnt lalu";if(s<86400)return Math.floor(s/3600)+" jam lalu";
 return d.toLocaleDateString("id-ID",{day:"numeric",month:"short"})}
function findOtp(text){const s=String(text||"");const l=s.match(/(?:kode|code|otp|verifikasi|verification|pin)[^0-9]{0,40}(\d{4,8})/i);
 if(l)return l[1];const m=s.match(/\b(\d{6})\b/)||s.match(/\b(\d{4,8})\b/);return m?m[1]:null}
function sanitizeHtml(html){const doc=new DOMParser().parseFromString(html||"","text/html");
 doc.querySelectorAll("script,style,iframe,form,object,embed,link,meta,base,select,input,button,textarea").forEach(n=>n.remove());
 doc.querySelectorAll("*").forEach(n=>{[...n.attributes].forEach(a=>{const nm=a.name.toLowerCase();
  if(nm.startsWith("on")||nm==="style")n.removeAttribute(a.name);
  if((nm==="href"||nm==="src")&&/^\s*(javascript|data|vbscript):/i.test(a.value||""))n.removeAttribute(a.name)});
  if(n.tagName==="A"){n.setAttribute("target","_blank");n.setAttribute("rel","noopener noreferrer")}
  if(n.tagName==="IMG"&&n.getAttribute("src")){n.setAttribute("data-src",n.getAttribute("src"));n.removeAttribute("src");n.setAttribute("alt","[gambar di email]")}});
 return doc}
function extractLinks(doc,text){const seen=new Set(),out=[];
 doc.querySelectorAll("a[href]").forEach(a=>{const u=a.getAttribute("href");
  if(/^https?:\/\//i.test(u)&&!seen.has(u)){seen.add(u);out.push({label:stripEmoji(a.textContent)||u,url:u})}});
 (String(text||"").match(/https?:\/\/[^\s<>"')]+/g)||[]).forEach(u=>{if(!seen.has(u)){seen.add(u);out.push({label:u,url:u})}});
 return out.slice(0,10)}
async function copyText(t,btn){try{await navigator.clipboard.writeText(t)}catch(_){const ta=document.createElement("textarea");
 ta.value=t;document.body.appendChild(ta);ta.select();document.execCommand("copy");ta.remove()}
 if(btn){const o=btn.textContent;btn.textContent="Tersalin!";setTimeout(()=>btn.textContent=o,2000)}}
function seenSet(email){try{return new Set(JSON.parse(localStorage.getItem("athenia-seen-"+email)||"[]"))}catch(_){return new Set()}}
function markSeen(email,id){const s=seenSet(email);s.add(String(id));
 localStorage.setItem("athenia-seen-"+email,JSON.stringify([...s].slice(-200)))}
async function openMail(email,id,els,onBack){
 els.listWrap.style.display="none";els.view.style.display="block";
 if(els.onShow)els.onShow(true);
 els.subject.textContent="Memuat pesan…";els.meta.textContent="";els.body.innerHTML="";
 els.otp.style.display="none";els.links.style.display="none";els.imgBtn.style.display="none";
 markSeen(email,id);
 try{const m=await api("/api/tempmail/mail?email="+encodeURIComponent(email)+"&id="+encodeURIComponent(id));
  els.subject.textContent=stripEmoji(m.subject);els.meta.textContent="Dari: "+stripEmoji(m.from)+(m.date?"\n"+fmtFull(m.date):"");
  const doc=sanitizeHtml(m.html);doc.body.querySelectorAll("img").forEach(i=>{const a=(i.getAttribute("alt")||"")+ (i.getAttribute("data-src")||"");if(/emoji|twemoji|noto/i.test(a))i.remove()});const walker=doc.createTreeWalker(doc.body,NodeFilter.SHOW_TEXT);let tn;while(tn=walker.nextNode())tn.nodeValue=stripEmoji(tn.nodeValue);const plain=stripEmoji(m.text||doc.body.textContent||"");
  const otp=findOtp(m.subject+" "+plain);
  if(otp){els.otp.style.display="flex";
   els.otp.innerHTML='<div><div class="lab">Kode verifikasi</div><div class="code">'+esc(otp)+'</div></div>';
   const b=document.createElement("button");b.className="btn";b.textContent="Salin";
   b.onclick=()=>copyText(otp,b);els.otp.appendChild(b)}
  const links=extractLinks(doc,plain);
  if(links.length){els.links.style.display="block";
   els.links.innerHTML='<div class="lhead">Link di email ini ('+links.length+')</div>';
   links.forEach(l=>{const row=document.createElement("div");row.className="linkrow";
    row.innerHTML="<strong>"+esc(l.label)+'</strong><div class="url">'+esc(l.url)+"</div>";
    const o=document.createElement("button");o.className="btn primary";o.textContent="Buka link";
    o.onclick=()=>window.open(l.url,"_blank","noopener");
    const c=document.createElement("button");c.className="btn";c.textContent="Salin";c.style.marginLeft="12px";
    c.onclick=()=>copyText(l.url,c);row.append(o,c);els.links.appendChild(row)})}
  if(m.html){els.body.innerHTML=doc.body.innerHTML;
   const imgs=els.body.querySelectorAll("img[data-src]");
   if(imgs.length){els.imgBtn.style.display="block";
    els.imgBtn.onclick=()=>{imgs.forEach(i=>{i.src=i.getAttribute("data-src");i.removeAttribute("data-src")});
     els.imgBtn.style.display="none"}}}
  else els.body.innerHTML='<div style="font-size:14px;white-space:pre-wrap">'+
   esc(plain).replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>')+"</div>";
 }catch(e){els.subject.textContent="Pesan gagal dimuat";
  els.body.innerHTML="";
  const msg=document.createElement("p");msg.className="errbox";msg.style.display="block";msg.textContent=e.message;
  const rb=document.createElement("button");rb.className="btn primary";rb.textContent="Coba lagi";
  rb.onclick=()=>openMail(email,id,els,onBack);
  els.body.append(msg,rb)}
 els.back.onclick=()=>{if(els.onBackClick){els.onBackClick();return}
  els.view.style.display="none";els.listWrap.style.display="block";
  if(els.onShow)els.onShow(false);if(onBack)onBack()}}
function makeInbox(opts){let email=null,timer=null,known=new Set(),has=false;
 async function refresh(manual){if(!email)return;
  if(opts.refreshBtn)opts.refreshBtn.classList.add("spin");
  try{const data=await api("/api/tempmail/inbox?email="+encodeURIComponent(email));
   opts.notice.style.display="none";has=true;
   const seen=seenSet(email);
   const fresh=data.mails.filter(m=>!known.has(m.id)&&known.size);
   known=new Set(data.mails.map(m=>m.id));opts.list.innerHTML="";
   if(!data.mails.length)opts.list.innerHTML='<div class="empty">'+opts.emptyText+"</div>";
   data.mails.forEach(m=>{const isNew=!seen.has(String(m.id));
    const b=document.createElement("button");b.className="mailrow";
    b.innerHTML='<span class="box'+(isNew?" new":"")+'"></span><span class="main"><span class="from">'+esc(m.from)+
     '</span><span class="subj" style="display:block">'+esc(m.subject)+'</span></span><span class="time">'+
     esc(relTime(m.time))+'</span><span class="chev">&gt;</span>';
    b.onclick=()=>opts.onOpen(email,m.id);opts.list.appendChild(b)});
   const now=new Date().toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
   if(opts.status)opts.status.textContent=opts.statusText(now,data.count);
   if(opts.onCount)opts.onCount(data.count,data.mails.filter(m=>!seen.has(String(m.id))).length,fresh.length);
  }catch(e){opts.notice.textContent=opts.failText(e);opts.notice.style.display="block";
   if(manual&&!has)opts.list.innerHTML='<div class="empty">Inbox belum bisa dimuat. Periksa koneksi lalu coba lagi.</div>'}
  if(opts.refreshBtn)opts.refreshBtn.classList.remove("spin")}
 return{start(addr){email=addr;known=new Set();has=false;refresh(true);
   clearInterval(timer);timer=setInterval(()=>{if(opts.view.style.display==="none")refresh(false)},opts.interval)},
  refresh:()=>refresh(true),get email(){return email}}}
