const els={listWrap:$("listWrap"),view:$("view"),subject:$("subject"),meta:$("meta"),otp:$("otp"),
 links:$("links"),body:$("body"),back:$("backBtn"),imgBtn:$("imgBtn"),
 onShow:r=>document.body.dataset.reading=r?"1":""};
const PAGES=["home","riwayat","pesan"];
const TAB_COLORS={home:"#ffffff",riwayat:"#ffffff",pesan:"#ffffff"};
let current=null,viewing=null,page="home";
const cache=new Map(); // addr -> {mails,count,unread,at}
const fetching=new Set();
function deletedSet(email){try{return new Set(JSON.parse(localStorage.getItem("athenia-tempmail-deleted-"+email)||"[]"))}catch(_){return new Set()}}
function markDeleted(email,id){const d=deletedSet(email);d.add(String(id));
 try{localStorage.setItem("athenia-tempmail-deleted-"+email,JSON.stringify([...d].slice(-200)))}catch(_){}}

/* ---------- riwayat (localStorage) ---------- */
const HKEY="athenia-tempmail-history-v2";
function loadHistory(){
 try{const h=JSON.parse(localStorage.getItem(HKEY)||"null");
  if(Array.isArray(h))return h.filter(e=>e&&typeof e.addr==="string")}catch(_){}
 // migrasi dari format lama (daftar alamat tanpa tanggal)
 let old=[];try{old=JSON.parse(localStorage.getItem("athenia-tempmail-list")||"[]")}catch(_){}
 const h=old.filter(a=>typeof a==="string").map(a=>({addr:a,createdAt:null,count:null,unread:null}));
 saveHistory(h);return h}
function saveHistory(h){try{localStorage.setItem(HKEY,JSON.stringify(h))}catch(_){}}
let history=loadHistory();
function histEntry(addr){return history.find(e=>e.addr===addr)}
function ensureHistory(addr,isNew){
 let e=histEntry(addr);
 if(!e){e={addr,createdAt:isNew?Date.now():null,count:null,unread:null};
  history.unshift(e);saveHistory(history)}
 return e}
function sortHistory(){history.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))}

/* ---------- badge ---------- */
function setBadge(id,val){const b=$(id);
 const show=val>0;
 if(show&&b.textContent!==String(val)){b.textContent=val;
  b.classList.remove("pop");void b.offsetWidth;b.classList.add("pop")}
 b.hidden=!show}
function totalUnread(){return history.reduce((s,e)=>s+(e.unread||0),0)}
function renderBadges(){setBadge("badgeRiwayat",history.length);
 setBadge("badgePesan",totalUnread());
 const jr=$("jumpRiwayatCount"),jp=$("jumpPesanCount");
 if(jr)jr.textContent=history.length;
 if(jp)jp.textContent=totalUnread();
}

/* ---------- navigasi tab + skeleton loader perpindahan halaman ----------
   Setiap pindah halaman (welcome masuk, Home/Riwayat/Pesan lewat tab, swipe,
   tombol panah, atau tombol pintas; membuka email; kembali ke inbox)
   menampilkan kerangka abu-abu berdenyut shimmer mengikuti bentuk konten
   halaman tujuan, lalu crossfade halus ke konten asli yang naik perlahan.
   Navbar liquid glass berada di atas lapisan skeleton, tetap terlihat dan
   bisa diketuk selama loading; mengetuk tab lain di tengah loading langsung
   mengganti skeleton ke halaman tujuan baru. Posisi scroll tiap halaman
   disimpan dan dipulihkan. Reduced-motion: ganti langsung tanpa skeleton. */
const pageScroll={home:0,riwayat:0,pesan:0};
let activeSkeleton=null,savedListScroll=0;
const SKEL_MS=620,SKEL_FADE_MS=380;
function reducedMotion(){return window.matchMedia("(prefers-reduced-motion: reduce)").matches}
function finishActiveTrans(){if(activeSkeleton)activeSkeleton.finish()}

/* --- pembangun kerangka skeleton mengikuti bentuk halaman tujuan --- */
function sk(parent,cls,w,h){
 const d=document.createElement("div");d.className="sk "+(cls||"");
 if(w)d.style.width=w;if(h)d.style.height=h;
 parent.appendChild(d);return d}
function skBox(parent,cls){const d=document.createElement("div");
 d.className=cls;parent.appendChild(d);return d}
function skHero(inner,titleW){
 const hero=skBox(inner,"sk-hero");
 sk(hero,"sk-chip","128px","24px");
 sk(hero,"sk-title",titleW[0],"46px");
 if(titleW[1])sk(hero,"sk-title",titleW[1],"46px");
 sk(hero,"sk-line","92%","15px");
 sk(hero,"sk-line","84%","15px");
 sk(hero,"sk-line","64%","15px");
 return hero}
function skCard(inner){
 const card=skBox(inner,"sk-cell");
 sk(card,"","150px","20px");
 return card}
function buildSkeleton(kind){
 const layer=document.createElement("div");
 layer.className="skeleton-layer";layer.setAttribute("aria-hidden","true");
 const inner=skBox(layer,"skeleton-inner");
 /* header: brand kiri + tombol pill kanan, seperti topbar asli */
 const top=skBox(inner,"sk-topbar");
 sk(top,"","168px","20px");sk(top,"sk-pill","118px","42px");
 if(kind==="home"){
  skHero(inner,["78%","58%"]);
  const c1=skCard(inner);
  if(!$("addrInput")){ /* TempMail: alamat + Salin/Alamat baru + Hapus */
   sk(c1,"sk-addr","100%","58px");
   const r=skBox(c1,"sk-grid2");sk(r,"sk-pill","100%","46px");sk(r,"sk-pill","100%","46px");
   sk(c1,"sk-pill sk-gap","100%","46px");
   const c2=skCard(inner);
   sk(c2,"sk-gap","110px","14px");sk(c2,"sk-field","100%","50px");
   sk(c2,"sk-pill sk-gap","100%","46px");
  }else{ /* Inbox: label + input alamat + petunjuk + tombol Buka inbox */
   sk(c1,"sk-gap","150px","14px");sk(c1,"sk-field","100%","52px");
   sk(c1,"sk-line sk-gap","96%","14px");sk(c1,"sk-line","72%","14px");
   sk(c1,"sk-pill sk-gap","100%","52px");
   const c2=skCard(inner);
   sk(c2,"sk-gap","140px","14px");sk(c2,"sk-addr","100%","58px");
   sk(c2,"sk-pill sk-gap","100%","52px");
  }
  const jump=skBox(inner,"sk-jumpgrid");
  [0,1].forEach(()=>{const cell=skBox(jump,"sk-jumpcell");
   sk(cell,"sk-num","44px","34px");sk(cell,"","96px","15px")});
 }else if(kind==="riwayat"){
  skHero(inner,["72%",null]);
  const cell=skBox(inner,"sk-cell");
  for(let i=0;i<3;i++){const card=skBox(cell,"sk-histcard");
   const head=skBox(card,"sk-row");sk(head,"","62%","17px");sk(head,"sk-chip","104px","24px");
   sk(card,"sk-line sk-gap","48%","13px");sk(card,"sk-line","38%","13px");
   const btns=skBox(card,"sk-grid2 sk-gap");
   for(let j=0;j<4;j++)sk(btns,"sk-pill","100%","42px")}
 }else if(kind==="mail"){
  const cell=skBox(inner,"sk-cell");
  sk(cell,"sk-pill","168px","46px");
  sk(cell,"sk-subject","86%","28px");sk(cell,"sk-subject","54%","28px");
  sk(cell,"sk-line sk-gap","44%","14px");sk(cell,"sk-line","58%","14px");
  sk(cell,"sk-otp","100%","84px");
  const body=skBox(cell,"sk-body");
  ["96%","100%","88%","100%","76%","92%","60%"].forEach(w=>sk(body,"sk-line",w,"15px"));
  sk(cell,"sk-pill sk-gap","100%","46px");
 }else{ /* pesan: hero + pemilih akun + daftar baris pesan */
  const hero=skBox(inner,"sk-hero");
  sk(hero,"sk-chip","128px","24px");
  sk(hero,"sk-title","66%","46px");
  sk(hero,"sk-gap","130px","14px");sk(hero,"sk-field","100%","50px");
  const cell=skBox(inner,"sk-cell");
  const head=skBox(cell,"sk-row");sk(head,"","150px","20px");sk(head,"sk-pill","96px","42px");
  sk(cell,"sk-line sk-gap","52%","13px");
  const list=skBox(cell,"sk-list");
  for(let i=0;i<4;i++){const row=skBox(list,"sk-mailrow");
   sk(row,"sk-dot","8px","8px");
   const main=skBox(row,"sk-mailmain");
   sk(main,"","46%","16px");sk(main,"sk-line","78%","13px");
   sk(row,"","44px","13px")}
 }
 return layer}

/* tampilkan skeleton, lalu crossfade ke konten asli yang naik perlahan.
   Konten tujuan sudah ditampilkan di bawah lapisan skeleton (putih pekat),
   jadi saat lapisan memudar kontennya muncul tanpa lompatan. */
function showSkeleton(kind,contentEl){
 finishActiveTrans();
 if(reducedMotion())return;
 const frame=$("frame");if(!frame)return;
 const layer=buildSkeleton(kind);
 frame.appendChild(layer);
 document.body.setAttribute("aria-busy","true");
 const timers=[];
 const t={finish(){
   if(activeSkeleton!==t)return;activeSkeleton=null;
   timers.forEach(clearTimeout);layer.remove();
   if(contentEl)contentEl.classList.remove("content-enter");
   document.body.removeAttribute("aria-busy")}};
 activeSkeleton=t;
 timers.push(setTimeout(()=>{
  layer.classList.add("out");
  if(contentEl){contentEl.classList.remove("content-enter");
   void contentEl.offsetWidth;contentEl.classList.add("content-enter")}
 },SKEL_MS));
 timers.push(setTimeout(()=>t.finish(),SKEL_MS+SKEL_FADE_MS+140))}

function goPage(p){
 const scroller=$("scroll");
 if(p===page){ /* halaman sama: tanpa skeleton, cukup segarkan isinya */
  if(p==="riwayat"){renderHistory();refreshAllCounts()}
  if(p==="pesan"){renderAccountOptions();fetchAccount(viewing,true)}
  return}
 pageScroll[page]=scroller.scrollTop;
 page=p;document.body.dataset.page=p;
 PAGES.forEach(name=>$("tab-"+name).classList.toggle("on",name===p));
 const ind=$("tabInd");
 ind.style.transform="translateX("+(PAGES.indexOf(p)*100)+"%)";
 ind.classList.remove("liquid");void ind.offsetWidth;ind.classList.add("liquid");
 /* isi halaman tujuan disiapkan dulu di bawah skeleton */
 if(p==="riwayat"){renderHistory();refreshAllCounts()}
 if(p==="pesan"){renderAccountOptions();fetchAccount(viewing,true)}
 PAGES.forEach(name=>$("page-"+name).hidden=name!==p);
 scroller.scrollTop=pageScroll[p];
 showSkeleton(p==="pesan"&&els.view.style.display!=="none"?"mail":p,$("page-"+p))}

/* ---------- buka/tutup email: skeleton bentuk isi pesan / daftar inbox ---------- */
function animateMailOpen(){
 /* tombol kembali selalu memakai skeleton ini, bukan ganti instan;
    onBackClick dibaca core.js supaya tidak tertimpa setelah email termuat */
 els.onBackClick=()=>animateMailClose(()=>fetchAccount(viewing,true));
 els.back.onclick=els.onBackClick;
 if(page!=="pesan"||els.view.style.display==="none")return;
 $("scroll").scrollTop=els.view.parentElement.offsetTop;
 showSkeleton("mail",els.view)}
function animateMailClose(done){
 if(els.view.style.display==="none"){if(done)done();return}
 els.view.style.display="none";els.listWrap.style.display="block";
 document.body.dataset.reading="";
 const scroller=$("scroll");
 scroller.scrollTop=savedListScroll;pageScroll.pesan=savedListScroll;
 if(done)done();
 showSkeleton("pesan",$("page-pesan"))}
document.querySelectorAll(".tab").forEach(t=>t.onclick=()=>goPage(t.dataset.page));
/* kilau liquid glass mengikuti pointer di navbar */
(function(){const bar=$("tabbar");if(!bar)return;
 bar.addEventListener("pointermove",e=>{const r=bar.getBoundingClientRect();
  bar.style.setProperty("--mx",(((e.clientX-r.left)/r.width)*100).toFixed(1)+"%");
  bar.style.setProperty("--my",(((e.clientY-r.top)/r.height)*100).toFixed(1)+"%")},{passive:true});
 bar.addEventListener("pointerleave",()=>{bar.style.removeProperty("--mx");bar.style.removeProperty("--my")});})();

/* ---------- alamat ---------- */
DOMAINS.forEach(d=>{const o=document.createElement("option");o.value=d;o.textContent="@"+d;$("domainSel").appendChild(o)});
function randomName(){const a=["athenia","bintang","senja","kopi","langit","rembulan","garuda","pelangi"];
 return a[Math.floor(Math.random()*a.length)]+"."+Math.random().toString(36).slice(2,8)}
function validateName(n){if(n.length<3)return"Nama terlalu pendek, minimal 3 karakter.";
 if(n.length>30)return"Nama terlalu panjang, maksimal 30 karakter.";
 if(!/^[a-z0-9]/.test(n))return"Nama harus diawali huruf atau angka.";
 if(!/[a-z0-9]$/.test(n))return"Nama harus diakhiri huruf atau angka.";
 if(!/^[a-z0-9._-]+$/.test(n))return"Hanya huruf kecil, angka, titik, strip, dan underscore.";
 if(/[._-]{2}/.test(n))return"Titik/strip/underscore tidak boleh berurutan.";return null}
function setActive(addr,isNew){
 if(addr)ensureHistory(addr,isNew);
 sortHistory();saveHistory(history);
 current=addr;viewing=addr;
 if(addr)localStorage.setItem("athenia-tempmail-addr",addr);
 else localStorage.removeItem("athenia-tempmail-addr");
 localStorage.setItem("athenia-tempmail-list",JSON.stringify(history.map(e=>e.addr)));
 $("addr").textContent=addr||"Belum ada alamat";
 $("copyBtn").disabled=!addr;$("deleteAddrBtn").disabled=!addr;
 $("pinBanner").style.display="none";
 els.view.style.display="none";els.listWrap.style.display="block";document.body.dataset.reading="";
 renderBadges();renderAccountOptions();renderHistory();
 if(addr)fetchAccount(addr,true);else renderInboxFromCache()}
function newRandom(){const addr=randomName()+"@"+$("domainSel").value;
 $("addr").textContent="Membuat…";
 setTimeout(()=>setActive(addr,true),350)}
function deleteAddress(addr){
 history=history.filter(x=>x.addr!==addr);saveHistory(history);cache.delete(addr);
 localStorage.setItem("athenia-tempmail-list",JSON.stringify(history.map(x=>x.addr)));
 if(addr===current)setActive(history.length?history[0].addr:null,false);
 else{if(viewing===addr)viewing=current;
  renderBadges();renderAccountOptions();renderHistory()}}
function twoTap(btn,label,fn){let armed=false;
 btn.onclick=()=>{if(!armed){armed=true;btn.textContent="Yakin? Ketuk lagi";
   btn.style.background="#dc2626";btn.style.color="#fff";
   setTimeout(()=>{armed=false;btn.textContent=label;btn.style.background="";btn.style.color=""},3000);return}
  armed=false;btn.textContent=label;btn.style.background="";btn.style.color="";fn()}}
$("copyBtn").onclick=e=>{if(current)copyText(current,e.target)};
$("randomBtn").onclick=newRandom;$("headNew").onclick=()=>{newRandom();goPage("home")};
twoTap($("deleteAddrBtn"),"Hapus alamat",()=>{if(current)deleteAddress(current)});
$("jumpRiwayat").onclick=()=>goPage("riwayat");
$("jumpPesan").onclick=()=>{viewing=current||viewing;goPage("pesan")};
$("pinNewBtn").onclick=()=>{newRandom();goPage("home")};
$("domainSel").onchange=()=>$("customDomain").textContent="@"+$("domainSel").value;
$("customToggle").onclick=()=>{const f=$("customForm");
 f.style.display=f.style.display==="none"?"block":"none"};
$("useBtn").onclick=()=>{const name=$("customName").value.trim().toLowerCase();
 const err=validateName(name),box=$("nameErr");
 if(err){box.textContent=err;box.style.display="block";return}
 box.style.display="none";const addr=name+"@"+$("domainSel").value;
 $("addr").textContent="Membuat…";goPage("home");
 setTimeout(()=>setActive(addr,true),350)};

/* ---------- riwayat: render + aksi ---------- */
function fmtCreated(ts){if(!ts)return"Tanggal dibuat tidak tercatat";
 return"Dibuat "+new Date(ts).toLocaleString("id-ID",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})}
function renderHistory(){
 const wrap=$("histList");wrap.innerHTML="";wrap.className="stagger";
 if(!history.length){wrap.innerHTML='<div class="empty">Belum ada riwayat</div>';return}
 sortHistory();
 history.forEach((e,i)=>{
  const card=document.createElement("article");
  card.className="histcard"+(e.addr===current?" aktif":"");
  card.style.setProperty("--i",i);
  const countTxt=e.count===null?"Pesan: belum dicek":
   "Pesan: "+e.count+(e.unread?" ("+e.unread+" belum dibaca)":"");
  card.innerHTML='<div class="histhead"><div class="histaddr"></div>'+
   '<span class="chip '+(e.addr===current?"primary":"")+'">'+
   (e.addr===current?"Aktif sekarang":"Tersimpan")+'</span></div><div class="histmeta"></div>';
  card.querySelector(".histaddr").textContent=e.addr;
  card.querySelector(".histmeta").textContent=fmtCreated(e.createdAt)+"\n"+countTxt;
  const btns=document.createElement("div");btns.className="histbtns";
  const mk=(label,cls,fn)=>{const b=document.createElement("button");
   b.className="btn "+cls;b.textContent=label;b.onclick=()=>fn(b);btns.appendChild(b);return b};
  mk("Lihat pesan","secondary",()=>{viewing=e.addr;
   els.view.style.display="none";els.listWrap.style.display="block";goPage("pesan")});
  const actBtn=mk("Jadikan aktif",e.addr===current?"primary":"",b=>{
   if(e.addr!==current){setActive(e.addr,false);renderHistory()}});
  actBtn.disabled=e.addr===current;
  mk("Salin","",b=>copyText(e.addr,b));
  const delBtn=mk("Hapus","danger",()=>{});
  twoTap(delBtn,"Hapus",()=>deleteAddress(e.addr));
  card.appendChild(btns);wrap.appendChild(card)});
 renderBadges()}

/* ---------- pesan per akun ---------- */
function renderAccountOptions(){
 const sel=$("accountSel");sel.innerHTML="";
 sortHistory();
 history.forEach(e=>{const o=document.createElement("option");o.value=e.addr;
  o.textContent=e.addr;sel.appendChild(o)});
 if(!history.length){const o=document.createElement("option");o.value="";
  o.textContent="Belum ada akun";sel.appendChild(o)}
 if(viewing)sel.value=viewing}
$("accountSel").onchange=e=>{viewing=e.target.value;
 els.view.style.display="none";els.listWrap.style.display="block";document.body.dataset.reading="";
 renderInboxFromCache();fetchAccount(viewing,true);
 if(page==="pesan")showSkeleton("pesan",$("page-pesan"))};
$("refreshBtn").onclick=()=>fetchAccount(viewing,true);

function renderInboxFromCache(){
 const c=cache.get(viewing),list=$("list");
 list.className="stagger";list.innerHTML="";
 if(!viewing){list.innerHTML='<div class="empty">Belum ada akun</div>';
  $("newBadge").style.display="none";$("status").textContent="";return}
 if(!c){list.innerHTML='<div class="empty">Memuat inbox '+esc(viewing||"")+"…</div>";
  $("newBadge").style.display="none";return}
 const seen=seenSet(viewing);
 if(!c.mails.length)list.innerHTML='<div class="empty">Belum ada email masuk</div>';
 c.mails.forEach((m,i)=>{const isNew=!seen.has(String(m.id));
  const b=document.createElement("button");b.className="mailrow";
  b.style.setProperty("--i",i);
  b.innerHTML='<span class="box'+(isNew?" new":"")+'"></span><span class="main"><span class="from"></span>'+
   '<span class="subj" style="display:block"></span></span><span class="time"></span><span class="chev">&gt;</span>';
  b.querySelector(".from").textContent=stripEmoji(m.from)||"(pengirim tidak diketahui)";
  b.querySelector(".subj").textContent=stripEmoji(m.subject)||"(tanpa subjek)";
  b.querySelector(".time").textContent=relTime(m.time);
  b.onclick=()=>{const addr=viewing,id=m.id;
   const del=$("deleteMailBtn");del.textContent="Hapus email ini";
   twoTap(del,"Hapus email ini",()=>{markDeleted(addr,id);
    const cc=cache.get(addr);
    if(cc){cc.mails=cc.mails.filter(x=>String(x.id)!==String(id));
     cc.count=cc.mails.length;
     const seen=seenSet(addr);
     cc.unread=cc.mails.filter(x=>!seen.has(String(x.id))).length;
     const he=histEntry(addr);if(he){he.count=cc.count;he.unread=cc.unread;saveHistory(history)}}
    animateMailClose(()=>{renderBadges();renderInboxFromCache()})});
   savedListScroll=$("scroll").scrollTop;
   openMail(addr,id,els,()=>fetchAccount(addr,true));
   animateMailOpen()};
  list.appendChild(b)});
 const nb=$("newBadge");
 nb.style.display=c.unread?"inline-block":"none";
 nb.textContent=c.unread+" baru";
 $("status").textContent="Terakhir dicek "+
  new Date(c.at).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",second:"2-digit"})+
  " • cek otomatis tiap 10 detik"}

async function fetchAccount(addr,render){
 if(!addr||fetching.has(addr))return;
 fetching.add(addr);
 try{const data=await api("/api/tempmail/inbox?email="+encodeURIComponent(addr));
  const seen=seenSet(addr),deleted=deletedSet(addr);
  const mails=data.mails.filter(m=>!deleted.has(String(m.id)));
  const unread=mails.filter(m=>!seen.has(String(m.id))).length;
  cache.set(addr,{mails,count:mails.length,unread,at:Date.now()});
  const e=histEntry(addr);
  if(e){e.count=mails.length;e.unread=unread;saveHistory(history)}
  $("notice").style.display="none";$("pinBanner").style.display="none";
  renderBadges();
  if(page==="pesan"&&viewing===addr&&els.view.style.display==="none")renderInboxFromCache();
  if(page==="riwayat")renderHistory();
  renderAccountOptions();
 }catch(err){
  if(addr===viewing||addr===current){
   if(/pin/i.test(err.message)){$("pinBanner").style.display="flex"}
   else{const n=$("notice");n.innerHTML="";
    const t=document.createElement("span");
    t.textContent="Gagal memeriksa inbox ("+err.message+") Pesan yang sudah tampil tetap ada, mencoba lagi otomatis. ";
    const rb=document.createElement("button");rb.className="btn primary";rb.textContent="Coba lagi";
    rb.onclick=()=>fetchAccount(addr,true);
    n.append(t,rb);n.style.display="block"}
   if(page==="pesan"&&viewing===addr&&!cache.has(addr)){
    const list=$("list");list.innerHTML='<div class="empty">Inbox belum bisa dimuat. Periksa koneksi lalu coba lagi.</div>';
    const rb=document.createElement("button");rb.className="btn primary";rb.textContent="Coba lagi";
    rb.style.cssText="display:block;margin:0 auto 16px";
    rb.onclick=()=>fetchAccount(addr,true);list.appendChild(rb)}}
 }finally{fetching.delete(addr)}}

async function refreshAllCounts(manual){
 // cek jumlah pesan tiap akun, maks 3 bersamaan
 const queue=history.map(e=>e.addr);
 const workers=Array.from({length:Math.min(3,queue.length)},async()=>{
  while(queue.length)await fetchAccount(queue.shift(),false)});
 await Promise.all(workers);
 if(page==="riwayat")renderHistory()}

/* polling: akun yang sedang dilihat tiap 10 detik, semua akun tiap 60 detik */
setInterval(()=>{if(els.view.style.display==="none")fetchAccount(viewing,false)},10000);
setInterval(()=>refreshAllCounts(false),60000);

/* ---------- welcome + swipe ---------- */
let entered=false;
function enter(){
 if(entered)return;entered=true;
 const bar=$("tabbar");if(bar)bar.classList.add("in");
 $("welcome").style.display="none";
 $("scroll").scrollTop=pageScroll.home;
 showSkeleton("home",$("page-home"))}
$("startBtn").onclick=enter;
document.addEventListener("keydown",e=>{
 if(!entered){if(e.key==="ArrowRight")enter();return}
 const i=PAGES.indexOf(page);
 if(e.key==="ArrowRight"&&i<PAGES.length-1)goPage(PAGES[i+1]);
 else if(e.key==="ArrowLeft"&&i>0)goPage(PAGES[i-1])});
let tx=null,ty=null;
document.addEventListener("touchstart",e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
document.addEventListener("touchend",e=>{if(tx===null)return;
 const dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;
 if(Math.abs(dx)>=64&&Math.abs(dx)>Math.abs(dy)*1.6){
  if(!entered){if(dx<0)enter()}
  else if(els.view.style.display!=="none"){if(dx>0)animateMailClose(()=>fetchAccount(viewing,true))}
  else{const i=PAGES.indexOf(page);
   if(dx<0&&i<PAGES.length-1)goPage(PAGES[i+1]);
   else if(dx>0&&i>0)goPage(PAGES[i-1])}}
 tx=ty=null},{passive:true});

/* ---------- mulai ---------- */
const saved=localStorage.getItem("athenia-tempmail-addr");
if(saved&&DOMAINS.some(d=>saved.endsWith("@"+d))){
 $("domainSel").value=saved.split("@")[1];$("customDomain").textContent="@"+saved.split("@")[1];
 setActive(saved,false);
}else if(history.length)setActive(history[0].addr,false);
else setActive(randomName()+"@mailto.plus",true);
goPage("home");
refreshAllCounts(false);

/* ---------- efek parallax ---------- */
(function(){
 const frame=$("frame"),scroller=$("scroll");
 if(!frame)return;
 const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
 /* bentuk dekor per bagian .graph; depth = kedalaman gerak (0.35 jauh, 0.65 tengah, 1 dekat) */
 const SETS=[
  [{cls:"pd-at",txt:"@",depth:1,css:{right:"-30px",top:"2%"}},
   {cls:"pd-circle",depth:.65,css:{left:"-34px",bottom:"10%"}},
   {cls:"pd-square",depth:.35,rot:14,css:{right:"12%",bottom:"8%"}},
   {cls:"pd-plus",txt:"+",depth:.85,css:{left:"8%",top:"10%"}},
   {cls:"pd-ring",depth:.5,css:{right:"16%",top:"14%"}}],
  [{cls:"pd-circle",depth:.7,css:{right:"-40px",top:"-30px"}},
   {cls:"pd-ring",depth:.4,css:{left:"-26px",bottom:"-20px"}},
   {cls:"pd-plus",txt:"+",depth:1,css:{right:"22%",bottom:"10px"}}],
  [{cls:"pd-square",depth:.55,rot:12,css:{right:"18px",bottom:"16px"}},
   {cls:"pd-plus",txt:"+",depth:.9,css:{left:"46%",top:"8px"}},
   {cls:"pd-circle",depth:.35,css:{left:"-44px",top:"30%"}}],
  [{cls:"pd-ring",depth:.65,css:{right:"-24px",top:"12px"}},
   {cls:"pd-square",depth:.4,rot:-10,css:{left:"14%",bottom:"12px"}},
   {cls:"pd-plus",txt:"+",depth:1,css:{right:"34%",bottom:"6px"}}]
 ];
 const shapes=[];
 document.querySelectorAll(".graph").forEach((box,i)=>{
  SETS[i%SETS.length].forEach(cfg=>{
   const s=document.createElement("span");
   s.className="pdecor "+cfg.cls;
   if(cfg.txt)s.textContent=cfg.txt;
   Object.assign(s.style,cfg.css);
   s.setAttribute("aria-hidden","true");
   box.prepend(s);
   shapes.push({el:s,box,depth:cfg.depth,rot:cfg.rot||0});
  });
 });
 if(reduced.matches)return; /* dekor tetap tampil statis, tanpa gerakan */
 let tx=0,ty=0,px=0,py=0,raf=null;
 function pointerTo(cx,cy){
  const r=frame.getBoundingClientRect();
  tx=Math.max(-1,Math.min(1,((cx-r.left)/r.width)*2-1));
  ty=Math.max(-1,Math.min(1,((cy-r.top)/r.height)*2-1));
  kick();
 }
 frame.addEventListener("pointermove",e=>pointerTo(e.clientX,e.clientY),{passive:true});
 frame.addEventListener("touchmove",e=>{
  if(e.touches.length)pointerTo(e.touches[0].clientX,e.touches[0].clientY);
 },{passive:true});
 frame.addEventListener("pointerleave",()=>{tx=0;ty=0;kick()});
 if(scroller)scroller.addEventListener("scroll",kick,{passive:true});
 function kick(){if(raf===null)raf=requestAnimationFrame(tick)}
 function tick(){
  raf=null;
  px+=(tx-px)*.07;py+=(ty-py)*.07; /* lerp: gerakan halus mengejar pointer */
  const st=scroller?scroller.scrollTop:0;
  frame.style.setProperty("--px",px.toFixed(4));
  frame.style.setProperty("--py",py.toFixed(4));
  /* grid kertas bergeser di belakang teks, ikut scroll (pola 28px, jadi mulus) */
  frame.style.setProperty("--gx",(px*-14).toFixed(2));
  frame.style.setProperty("--gy",(py*-10-(st*.25)%28).toFixed(2));
  const fr=frame.getBoundingClientRect();
  shapes.forEach(sh=>{
   const r=sh.box.getBoundingClientRect();
   if(r.bottom<fr.top-80||r.top>fr.bottom+80)return; /* di luar layar: lewati */
   const sy=Math.max(-46,Math.min(72,(fr.top-r.top)*.16*sh.depth));
   const x=px*20*sh.depth,y=py*14*sh.depth+sy;
   sh.el.style.transform="translate3d("+x.toFixed(1)+"px,"+y.toFixed(1)+"px,0) rotate("+(sh.rot+px*7*sh.depth).toFixed(1)+"deg)";
  });
  if(Math.abs(tx-px)>.001||Math.abs(ty-py)>.001)kick();
 }
 kick();
})();
