/* ===== Londres 21–23 dic · app ===== */
const LS = {
  get(k, d){ try{ const v = localStorage.getItem("ldn_"+k); return v==null? d : JSON.parse(v);}catch(e){return d} },
  set(k, v){ try{ localStorage.setItem("ldn_"+k, JSON.stringify(v)); }catch(e){} }
};
function deepMerge(a,b){ const o=JSON.parse(JSON.stringify(a)); for(const k in b){ if(b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k])) o[k]=deepMerge(o[k]||{},b[k]); else o[k]=b[k]; } return o; }
let CFG = deepMerge(DEFAULT_CONFIG, LS.get("cfg2", {}));
let done = LS.get("done", {});
let gastos = LS.get("gastos", []);
let maleta = LS.get("maleta", {});
let curDay = 0, mapDay = -1, gCur = "GBP", gCat = "comida", curView = "hoy";
const CATS = { comida:["🍽","Comida","#FF9500"], cafe:["☕","Café","#A2845E"], transporte:["🚇","Transporte","#007AFF"], compras:["🛍","Compras","#FF2D55"], otros:["✨","Otros","#8E8E93"] };
const DAYHEX = ["#FF3B30","#007AFF","#FF9500"];
const DAYSHORT = ["Lun 21","Mar 22","Mié 23"];
const DAYLONG = ["Lunes 21","Martes 22","Miércoles 23"];
const $ = s => document.querySelector(s);
const esc = s => String(s??"").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toMin = h => { const [a,b]=h.split(":").map(Number); return a*60+b; };
const toHM = m => { m=Math.max(0,Math.round(m)); return String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0"); };
const nf = (n,d) => (Math.round(n*100)/100).toLocaleString("es-ES",{minimumFractionDigits:d??(n%1?2:0),maximumFractionDigits:2});
const fmtGBP = n => (n<0?"-":"")+"£"+nf(Math.abs(n));
const fmtEUR = n => nf(n)+" €";
const rate = () => Number(CFG.presupuesto.cambioEURporGBP)||1.20;
const budgetGBP = () => (Number(CFG.presupuesto.totalEUR)||0)/rate();
const toGBP = (amt,cur) => cur==="GBP"? amt : amt/rate();
const I = {
  chev:'<svg class="chev" viewBox="0 0 8 13"><path d="M1.5 1.5 6.5 6.5 1.5 11.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check:'<svg viewBox="0 0 14 14"><path d="M3 7.3 5.8 10 11 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  nav:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.6 3.4a.8.8 0 0 0-.9-.2L3.6 10a.8.8 0 0 0 .1 1.5l6.6 1.9 1.9 6.6a.8.8 0 0 0 1.5.1l6.8-16.1a.8.8 0 0 0 .1-.6z"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.2-6.5a1 1 0 0 0 0-1.7L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
  stop:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  loc:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.6 3.4a.8.8 0 0 0-.9-.2L3.6 10a.8.8 0 0 0 .1 1.5l6.6 1.9 1.9 6.6a.8.8 0 0 0 1.5.1l6.8-16.1a.8.8 0 0 0 .1-.6z"/></svg>',
  fit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/></svg>',
  down:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  warn:'<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" style="flex:none"><path d="M12 3.2 1.8 20.5h20.4zM11 9.5h2v6h-2zm0 7.5h2v2h-2z"/></svg>',
  car:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11a2 2 0 0 1 2 2v4a1 1 0 0 1-1 1h-1v1.5a1 1 0 0 1-2 0V18H7v1.5a1 1 0 0 1-2 0V18H4a1 1 0 0 1-1-1v-4a2 2 0 0 1 2-2zm2.2 0h9.6l-1.2-3.5a.8.8 0 0 0-.8-.5H9.2a.8.8 0 0 0-.8.5zM6.5 15.5a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zm11 0a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z"/></svg>'
};
function icon(bg, glyph){ return `<div class="ico" style="background:${bg}">${glyph}</div>`; }
function toast(t){ const el=$("#toast"); el.textContent=t; el.classList.add("on"); clearTimeout(toast._t); toast._t=setTimeout(()=>el.classList.remove("on"),1900); }

function londonNow(){
  const p = new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
  const g = t => p.find(x=>x.type===t).value;
  return { date:`${g("year")}-${g("month")}-${g("day")}`, min:(Number(g("hour"))%24)*60+Number(g("minute")) };
}
function leaveMin(){ const buf = { LHR:220, LGW:210, STN:210, LTN:210, LCY:130 }[CFG.salida.aeropuerto] || 200; return toMin(CFG.salida.hora) - buf; }

function dayItems(di){
  const d = DAYS[di]; const arr = toMin(CFG.llegada.hora);
  const isArr = d.fecha===CFG.llegada.fecha, isDep = d.fecha===CFG.salida.fecha, leave = leaveMin();
  return d.items.map((it,ix)=>{
    let m = it.hora==="llegada"? arr : it.hora==="salida"? leave : toMin(it.hora);
    const s = it.ref && STOPS[it.ref];
    let titulo = it.titulo || (s && s.nombre) || "";
    if(it.hora==="salida") titulo = `Salir hacia Heathrow (vuelo ${CFG.salida.hora})`;
    let skip = false;
    if(isArr && it.hora!=="llegada" && m < arr+75) skip = "Antes de vuestra llegada";
    if(isDep && it.hora!=="salida" && m+45 > leave) skip = "No da tiempo antes del vuelo";
    const cost = it.coste ?? s?.coste ?? 0;
    return { ...it, id:`${di}-${ix}`, di, m, titulo, stop:s, skip, cost, lat: it.lat ?? s?.lat, lon: it.lon ?? s?.lon };
  });
}
function openHotel(){ const it=dayItems(0).find(i=>i.ref==="hotel"); if(it) openItem(0,it.id); }
function hotelLL(){ return [Number(CFG.hotel.lat)||51.5129, Number(CFG.hotel.lon)||-0.0335]; }
function dayProgress(di){ const its = dayItems(di).filter(i=>!i.skip); const n = its.filter(i=>done[i.id]).length; return { n, total: its.length, pct: its.length? Math.round(n/its.length*100) : 0 }; }
function itemColor(it){ return it.tipo==="comida" ? (it.comida==="Café"? "#A2845E" : "#FF9500") : it.tipo==="logistica" ? "#8E8E93" : DAYHEX[it.di]; }
function itemGlyph(it){ return it.tipo==="comida" ? (it.comida==="Café"?"☕":"🍽") : it.tipo==="logistica" ? (it.ref==="hotel"?"🏨":it.ref==="aeropuerto"?"✈️":"🚇") : '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 2.5a7 7 0 0 0-7 7c0 5.2 7 12 7 12s7-6.8 7-12a7 7 0 0 0-7-7zm0 9.7a2.7 2.7 0 1 1 0-5.4 2.7 2.7 0 0 1 0 5.4z"/></svg>'; }

/* Planificado hasta ahora (para comparar con lo gastado) */
function plannedSoFar(){
  const now = londonNow(); let sum = 0;
  DAYS.forEach((d,di)=>{ dayItems(di).forEach(it=>{ if(it.skip) return; if(d.fecha < now.date || (d.fecha===now.date && it.m <= now.min) || done[it.id]) sum += it.cost; }); });
  return sum;
}
const spentGBP = () => gastos.reduce((a,g)=>a+toGBP(g.amt,g.cur),0);

/* ===== Navegación ===== */
document.querySelectorAll("nav.tabs button").forEach(b=>b.onclick=()=>show(b.dataset.v));
addEventListener("scroll", ()=>$("#nav").classList.toggle("scrolled", scrollY > 30), {passive:true});
const TITLES = { hoy:"Hoy", plan:"Plan", mapa:"Mapa", gastos:"Gastos", mas:"Más" };
function show(v){
  curView = v;
  document.querySelectorAll("nav.tabs button").forEach(b=>b.classList.toggle("on",b.dataset.v===v));
  document.querySelectorAll(".view").forEach(s=>s.classList.toggle("on",s.id==="v-"+v));
  $("#htitle").textContent = TITLES[v]; $("#ntitle").textContent = TITLES[v];
  const sub = { hoy: subHoy(), plan:"Toca el círculo para marcar como hecho", mapa:"", gastos:`Presupuesto ${fmtEUR(Number(CFG.presupuesto.totalEUR))} para los dos`, mas:"" }[v];
  $("#hsub").textContent = sub; $("#hsub").style.display = sub? "" : "none";
  R[v](); window.scrollTo(0,0);
}
function subHoy(){ const n = londonNow(); const di = DAYS.findIndex(d=>d.fecha===n.date);
  if(di>=0) return `${DAYLONG[di]} de diciembre · ${toHM(n.min)} en Londres`;
  return `${CFG.viajero} · 21–23 de diciembre`; }
const R = {};

/* ===== Anillo de progreso ===== */
function ring(pct, color, label){
  const r=26, c=2*Math.PI*r, off=c*(1-pct/100);
  return `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}" fill="none" stroke="${color}" stroke-opacity=".2" stroke-width="8"/>
  <circle cx="32" cy="32" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 32 32)"/>
  <text x="32" y="37" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor" font-family="-apple-system,system-ui">${label??pct+"%"}</text></svg>`;
}
function ringsHTML(){
  return `<div class="rings">${DAYS.map((d,i)=>{ const p=dayProgress(i); return `<button class="ringc" onclick="curDay=${i};show('plan')">${ring(p.pct,DAYHEX[i])}<b>${DAYSHORT[i]}</b><span class="fn">${p.n} de ${p.total} hechos</span></button>`; }).join("")}</div>`;
}

/* ===== HOY ===== */
R.hoy = function(){
  const now = londonNow(); const di = DAYS.findIndex(d=>d.fecha===now.date);
  const spent = spentGBP(), tot = budgetGBP(), plan = plannedSoFar();
  let h = "";
  if(di<0 && now.date < DAYS[0].fecha){
    const ms = new Date(CFG.llegada.fecha+"T"+CFG.llegada.hora+":00Z") - new Date();
    const hrs = Math.max(0,Math.floor(ms/3600000));
    h += `<div class="card" style="background:linear-gradient(135deg,#1F3A93,#0A84FF);color:#fff"><div class="sub15" style="opacity:.85">Aterrizáis en Gatwick en</div><div class="big">${hrs>=24? Math.floor(hrs/24)+" d "+(hrs%24)+" h" : hrs+" h"}</div><div class="sub15" style="opacity:.85">Lunes 21 · ${esc(CFG.llegada.hora)} hora de Londres · ${esc(CFG.llegada.vuelo||"")}</div></div>`;
    h += `<div class="hdr">Antes de salir</div><div class="group icons">
      ${[["#34C759","📲","Abrid la app con internet en los dos móviles"],["#007AFF","🗺","Guardad el mapa sin conexión (pestaña Mapa)"],["#FF9500","💶","Pocket «Londres» de 300 € en Revolut"],["#FF3B30","⏱","En Gatwick, pasad la tarjeta a partir de las 9:30"]].map(x=>`<div class="row">${icon(x[0],x[1])}<div class="grow sub15">${x[2]}</div></div>`).join("")}
      <button class="row" onclick="show('mas');setTimeout(()=>openMaleta(),50)">${icon("#5856D6","🧳")}<div class="grow">Lista de la maleta</div>${I.chev}</button></div>`;
  } else if(di<0){
    h += `<div class="card"><b style="font-size:20px">¡Viaje terminado!</b><div class="mut sub15" style="margin-top:4px">Gastasteis ${fmtGBP(spent)} (${fmtEUR(spent*rate())}).</div></div>`;
  }
  if(di>=0){
    const items = dayItems(di).filter(i=>!i.skip);
    let cur=null, next=null;
    for(const it of items){ if(it.m<=now.min) cur=it; else { next=it; break; } }
    const pending = items.find(i=>!done[i.id] && i.m >= (cur?.m ?? 0)) || next;
    h += `<div class="hdr">${esc(DAYLONG[di])}</div><div class="group">`;
    if(cur) h += `<button class="row" onclick="openItem(${di},'${cur.id}')">${icon(itemColor(cur),itemGlyph(cur))}<div class="grow"><div class="fn">AHORA · ${toHM(cur.m)}</div><div style="font-weight:600">${esc(cur.titulo)}</div></div>${I.chev}</button>`;
    if(next) h += `<button class="row" onclick="openItem(${di},'${next.id}')">${icon(itemColor(next),itemGlyph(next))}<div class="grow"><div class="fn">SIGUIENTE · ${toHM(next.m)}</div><div style="font-weight:600">${esc(next.titulo)}</div>${next.ruta?`<div class="s">${esc(next.ruta)}</div>`:""}</div>${I.chev}</button>`;
    if(!next && !cur) h += `<div class="row mut">Nada más por hoy 🛌</div>`;
    h += `</div>`;
    const target = next || cur;
    if(target?.lat) h += `<div class="btns">${directionsBtn(target)}</div>`;
    if(DAYS[di].fecha===CFG.salida.fecha){
      const left = leaveMin()-now.min;
      h += `<div class="${left<60?"alert":"card"}" style="margin-top:12px">✈️ <div><b>Salid hacia Heathrow a las ${toHM(leaveMin())}</b><div class="sub15" style="opacity:.8">${left>0? "Quedan "+Math.floor(left/60)+" h "+(left%60)+" min." : "¡Ya deberíais ir de camino!"} Vuelo a las ${esc(CFG.salida.hora)}.</div></div></div>`;
    }
  }
  h += `<div class="hdr">Progreso del viaje</div>${ringsHTML()}`;
  // presupuesto
  const pct = tot? Math.min(100, spent/tot*100) : 0; const overAll = spent>tot, overPlan = spent>plan+0.5 && plan>0;
  h += `<div class="hdr">Presupuesto</div><button class="card" style="width:100%;border:0;text-align:left;cursor:pointer;display:block" onclick="show('gastos')">
    <div style="display:flex;align-items:baseline;gap:8px"><span class="big ${overAll?"over":""}">${fmtGBP(spent)}</span><span class="mut">de ${fmtGBP(tot)}</span></div>
    <div class="bar" style="margin:10px 0 8px"><i style="width:${pct}%;background:${overAll||overPlan?"var(--red)":"var(--green)"}"></i>${plan?`<span class="mark" style="left:${Math.min(100,plan/tot*100)}%"></span>`:""}</div>
    <div class="fn">${overPlan? `<span class="over">Vais ${fmtGBP(spent-plan)} por encima de lo previsto hasta ahora</span>` : `Previsto hasta ahora: ${fmtGBP(plan)} · quedan ${fmtGBP(Math.max(0,tot-spent))}`}</div></button>`;
  // hotel
  h += `<div class="hdr">Hotel</div><div class="group icons"><button class="row" onclick="openHotel()">${icon("#5856D6","🏨")}<div class="grow"><div>${esc(CFG.hotel.nombre)}</div><div class="s">${esc(CFG.hotel.direccion)}</div></div>${I.chev}</button>
    <button class="row" onclick="taxiMode()">${icon("#34C759",I.car)}<div class="grow" style="color:var(--tint)">Llévame al hotel</div></button></div>`;
  h += `<div class="hdr">El tiempo en diciembre</div><div class="card" style="display:flex;align-items:center;gap:14px"><div style="font-size:38px">🌥</div><div class="grow"><b>4–9 °C, húmedo y con viento</b><div class="fn" style="margin-top:2px">Amanece 8:05 · anochece 15:55</div></div></div>`;
  $("#v-hoy").innerHTML = h;
};

/* ===== Cómo llegar (Google Maps) ===== */
function prevCoords(it){ const its = dayItems(it.di); const ix = its.findIndex(x=>x.id===it.id); for(let k=ix-1;k>=0;k--) if(its[k].lat && !its[k].skip) return [its[k].lat, its[k].lon]; return hotelLL(); }
function distKm(a,b){ const R=6371, dLat=(b[0]-a[0])*Math.PI/180, dLon=(b[1]-a[1])*Math.PI/180; const x=Math.sin(dLat/2)**2+Math.cos(a[0]*Math.PI/180)*Math.cos(b[0]*Math.PI/180)*Math.sin(dLon/2)**2; return 2*R*Math.asin(Math.sqrt(x)); }
function gmode(it){ return distKm(prevCoords(it),[it.lat,it.lon]) < 1.6 ? "walking" : "transit"; }
function directionsBtn(it, mode){ mode = mode || gmode(it);
  return `<button class="btn" onclick="goMaps(${it.lat},${it.lon},'${mode}')">${I.nav} Cómo llegar</button>`; }
function goMaps(lat,lon,mode){
  const web = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=${mode}`;
  const app = `comgooglemaps://?daddr=${lat},${lon}&directionsmode=${mode}`;
  let left = false; const onHide = ()=>{ left = true; };
  document.addEventListener("visibilitychange", onHide, {once:true});
  location.href = app;
  setTimeout(()=>{ document.removeEventListener("visibilitychange", onHide); if(!left && document.visibilityState==="visible") location.href = web; }, 1200);
}

/* ===== PLAN ===== */
R.plan = function(){
  const now = londonNow(); const td = DAYS.findIndex(d=>d.fecha===now.date);
  let h = `<div class="seg">${DAYS.map((d,i)=>`<button class="${i===curDay?"on":""}" onclick="curDay=${i};R.plan()">${DAYSHORT[i]}</button>`).join("")}</div>`;
  const d = DAYS[curDay], items = dayItems(curDay), p = dayProgress(curDay);
  const est = items.filter(i=>!i.skip).reduce((a,i)=>a+i.cost,0);
  h += `<div class="card" style="display:flex;gap:14px;align-items:center"><div style="width:72px;flex:none;color:var(--label)">${ring(p.pct,DAYHEX[curDay])}</div>
    <div class="grow"><b style="font-size:17px">${esc(d.titulo.split("·")[1]?.trim()||d.titulo)}</b><div class="fn" style="margin-top:3px">${p.n} hechos · ${p.total-p.n} pendientes · gasto previsto ${fmtGBP(est)}</div></div></div>
    <p class="ftr" style="margin:10px 4px 0">${esc(d.intro)}</p>`;
  let nowId=null; if(td===curDay){ for(const i of items) if(!i.skip && i.m<=now.min) nowId=i.id; }
  h += `<div class="group" style="margin-top:14px">`;
  for(const it of items){
    const col = itemColor(it);
    h += `<div class="it ${done[it.id]?"done":""} ${it.skip?"skip":""} ${it.id===nowId?"now":""}" onclick="openItem(${curDay},'${it.id}')">
      <button class="chk" style="${done[it.id]?`background:${col}`:""}" onclick="event.stopPropagation();toggleDone('${it.id}')" aria-label="Marcar como hecho">${I.check}</button>
      <div class="grow"><div class="hr" style="color:${col}">${toHM(it.m)}${it.tipo==="comida"?`<span class="badge">${esc(it.comida)}</span>`:""}${it.skip?`<span class="badge" style="color:var(--red)">${esc(it.skip)}</span>`:""}${it.id===nowId?`<span class="badge" style="background:var(--tint);color:#fff">Ahora</span>`:""}</div>
      <div class="tt">${esc(it.titulo)}</div>${it.stop?.resumen&&it.tipo!=="logistica"?`<div class="ss">${esc(it.stop.resumen)}</div>`:""}</div>${I.chev}</div>`;
  }
  h += `</div>`;
  $("#v-plan").innerHTML = h;
};
function toggleDone(id){
  done[id] = !done[id]; if(!done[id]) delete done[id]; LS.set("done",done);
  const di = Number(id.split("-")[0]); const p = dayProgress(di);
  if(done[id]) toast(p.pct===100? `🎉 ¡${DAYSHORT[di]} completado!` : `✓ Hecho · ${p.pct}% del día`);
  if(navigator.vibrate) navigator.vibrate(10);
  R[curView]();
}

/* ===== Hoja de detalle ===== */
let speaking = false;
function sheet(title, body){
  $("#pane").innerHTML = `<div class="sbar"><div class="grab"></div><b>${esc(title)}</b><button class="done" onclick="closeSheet()">OK</button></div><div class="pbody">${body}</div>`;
  $("#sheet").classList.add("on"); $("#pane").scrollTop = 0;
}
function closeSheet(){ $("#sheet").classList.remove("on"); stopSpeak(); }
$("#sheet").addEventListener("click", e=>{ if(e.target.id==="sheet") closeSheet(); });
function openItem(di, id){
  const it = dayItems(di).find(x=>x.id===id); if(!it) return;
  const s = it.stop, col = itemColor(it);
  let h = `<div class="hero" style="background:linear-gradient(135deg,${col},color-mix(in srgb,${col} 60%,#000))"><div class="meta">${esc(DAYLONG[di])} · ${toHM(it.m)}${it.tipo==="comida"?" · "+esc(it.comida):""}</div><h2>${esc(it.titulo)}</h2>${s?.resumen&&it.tipo!=="logistica"?`<div class="meta">${esc(s.resumen)}</div>`:""}</div>`;
  if(it.skip) h += `<div class="alert">${I.warn}<div>${esc(it.skip)}: tomadlo como opcional.</div></div>`;
  h += `<div class="btns">`;
  if(it.lat && it.ref!=="aeropuerto") h += directionsBtn(it);
  h += `<button class="btn ${done[it.id]?"gray":"greenb"}" onclick="toggleDone('${it.id}');openItem(${di},'${it.id}')">${done[it.id]?"Desmarcar":"✓ Hecho"}</button></div>`;
  const rows = [];
  if(it.ruta) rows.push([ "#007AFF","🚶", `<b>Cómo llegar</b><br>${esc(it.ruta)}` ]);
  if(s?.horario) rows.push([ "#FF9500","🕒", esc(s.horario) ]);
  rows.push([ it.cost?"#34C759":"#8E8E93","£", it.cost? `Gasto previsto para los dos: <b>${fmtGBP(it.cost)}</b> (${fmtEUR(it.cost*rate())})` : `<b>Gratis</b>${s?.costeEntrada?` · entrar costaría ${fmtGBP(s.costeEntrada)} los dos (no está en el plan)`:""}` ]);
  h += `<div class="group" style="margin-top:16px">${rows.map(r=>`<div class="info">${icon(r[0],r[1])}<div>${r[2]}</div></div>`).join("")}</div>`;
  if(it.cost) h += `<div class="btns"><button class="btn gray" onclick="openExpense('${it.id}')">${I.plus} Apuntar lo que habéis gastado</button></div>`;
  if(it.ref==="aeropuerto"){
    const ap = AEROPUERTOS[it.hora==="salida"?CFG.salida.aeropuerto:CFG.llegada.aeropuerto];
    h += `<div class="hdr">${esc(ap?.nombre||"")}</div><div class="group">${(ap?.opciones||[]).map(o=>`<div class="row" style="display:block"><b>${esc(o.t)}</b><div class="s" style="margin-top:4px">${esc(o.d)}</div></div>`).join("")}</div>`;
    if(it.hora==="salida") h += `<p class="ftr">Salida calculada con margen: ≈1 h de metro y llegar a Heathrow unas 2 h 30 min antes del vuelo de las ${esc(CFG.salida.hora)}. Mirad la terminal en la tarjeta de embarque: la estación «Heathrow Terminals 2 & 3» sirve para las dos.</p>`;
  }
  if(it.texto) h += `<div class="hdr">${it.tipo==="comida"?"Qué pedir":"Detalles"}</div><div class="card tour" style="font-size:16px"><p style="margin:0">${esc(it.texto)}</p></div>`;
  if(it.alt) h += `<div class="hdr">Alternativas</div><div class="card sub15" style="line-height:1.4">${esc(it.alt)}</div>`;
  if(s?.tour && it.ref!=="aeropuerto"){
    h += `<div class="hdr" style="display:flex;align-items:center">${it.ref==="hotel"?"Vuestro barrio":"La historia, como en un free tour"}</div>
    <button class="btn gray" id="spk" onclick="speak('${it.ref}')">${I.play} Escuchar</button>
    <div class="card tour" style="margin-top:10px">${s.tour}</div>`;
  }
  if(it.ref==="hotel") h += `<div class="btns"><button class="btn gray" onclick="taxiMode()">${I.car} Dirección para el taxi</button></div>`;
  sheet(it.titulo, h);
}
function speak(ref){
  if(!("speechSynthesis" in window)){ toast("Este móvil no puede leer en voz alta"); return; }
  if(speaking){ stopSpeak(); return; }
  const tmp = document.createElement("div"); tmp.innerHTML = STOPS[ref].tour;
  const text = STOPS[ref].nombre + ". " + tmp.textContent.replace(/\s+/g," ");
  const chunks = text.match(/[^.!?]+[.!?]+["»”]?\s*/g) || [text];
  const v = pickVoice();
  speechSynthesis.cancel(); speaking = true; $("#spk").innerHTML = I.stop+" Parar";
  chunks.forEach((c,i)=>{ const u=new SpeechSynthesisUtterance(c); u.lang="es-ES"; if(v) u.voice=v;
    if(i===chunks.length-1) u.onend=()=>{ speaking=false; const b=$("#spk"); if(b) b.innerHTML=I.play+" Escuchar"; };
    speechSynthesis.speak(u); });
}
/* Voz: la elegida en Ajustes o la mejor instalada (Premium > Mejorada > normal, España primero) */
function voiceScore(v){ const id=(v.voiceURI+" "+v.name).toLowerCase(); let sc=0;
  if(v.lang==="es-ES"||v.lang==="es_ES") sc+=100; else if(v.lang.startsWith("es")) sc+=50; else return -1;
  if(id.includes("premium")) sc+=30; else if(id.includes("enhanced")||id.includes("mejorad")) sc+=20;
  if(id.includes("siri")) sc+=10; if(id.includes("eloquence")||id.includes("grandma")||id.includes("grandpa")||id.includes("rocko")||id.includes("shelley")||id.includes("flo")||id.includes("reed")||id.includes("sandy")) sc-=40;
  return sc; }
function esVoices(){ return ("speechSynthesis" in window? speechSynthesis.getVoices():[]).filter(v=>voiceScore(v)>=0).sort((a,b)=>voiceScore(b)-voiceScore(a)); }
function pickVoice(){ const all=esVoices(); const pref=LS.get("voice",""); return all.find(v=>v.voiceURI===pref) || all[0] || null; }
function voiceLabel(v){ const id=(v.voiceURI+" "+v.name).toLowerCase(); return v.name.replace(/\s*\(.*\)/,"")+" · "+(v.lang==="es-ES"?"España":v.lang.replace("es-",""))+(id.includes("premium")?" · Premium":(id.includes("enhanced")||id.includes("mejorad"))?" · Mejorada":""); }
function testVoice(){ if(!("speechSynthesis" in window)) return; speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance("Bienvenidos a Londres. Esta es la voz que os contará la historia de cada parada."); const v=pickVoice(); u.lang="es-ES"; if(v) u.voice=v; speechSynthesis.speak(u); }
function stopSpeak(){ if("speechSynthesis" in window) speechSynthesis.cancel(); speaking=false; const b=$("#spk"); if(b) b.innerHTML=I.play+" Escuchar"; }
function taxiMode(){
  const [la,lo]=hotelLL();
  sheet("Al hotel", `<p class="fn" style="margin:8px 4px 0">Enseñad esta pantalla al taxista</p>
   <div class="taxi">Please take us to:<br>${esc(CFG.hotel.nombre)}<br><span style="font-weight:500">${esc(CFG.hotel.direccion)}</span></div>
   <div class="btns"><button class="btn" onclick="goMaps(${la},${lo},'transit')">${I.nav} Cómo llegar en transporte</button></div>
   <div class="btns"><button class="btn gray" onclick="goMaps(${la},${lo},'walking')">A pie</button></div>`);
}

/* ===== MAPA (MapLibre + OpenFreeMap, guardable sin conexión) ===== */
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const TBOX = { n:51.540, s:51.480, w:-0.160, e:-0.020, z0:10, z1:14 };
let map=null, markers=[], meMarker=null, watchId=null, mapReady=false;
R.mapa = function(){
  const saved = LS.get("tilesSaved2", 0);
  let h = `<div class="seg"><button class="${mapDay<0?"on":""}" onclick="mapDay=-1;drawMap(true)">Todo</button>${DAYS.map((d,i)=>`<button class="${i===mapDay?"on":""}" onclick="mapDay=${i};drawMap(true)">${DAYSHORT[i]}</button>`).join("")}</div>
  <div id="map"><div class="mapbtns"><button onclick="locate()" aria-label="Mi ubicación">${I.loc}</button><button onclick="drawMap(true)" aria-label="Ver todo">${I.fit}</button></div></div>
  <div class="hdr">Sin conexión</div><div class="group icons"><button class="row" onclick="downloadTiles()">${icon("#007AFF",I.down)}<div class="grow"><div style="color:var(--tint)">${saved?"Actualizar el mapa guardado":"Guardar el mapa para usarlo sin internet"}</div><div class="s" id="dlmsg">${saved?`Guardado: ${saved} archivos del mapa del centro y el este`:"Unos 5–10 MB. Hacedlo con wifi."}</div></div></button></div>
  <p class="ftr">Las zonas que veáis con internet también se quedan guardadas. Tocad un número para ver la parada. El punto azul es vuestra posición por GPS, que funciona sin datos.</p>`;
  $("#v-mapa").innerHTML = h;
  mapReady = false; markers = []; meMarker = null;
  if(!window.maplibregl){ $("#map").insertAdjacentHTML("beforeend",'<p class="fn" style="padding:20px">No se pudo cargar el mapa.</p>'); return; }
  map = new maplibregl.Map({ container:"map", style:STYLE_URL, center:[-0.10,51.508], zoom:12.5, attributionControl:{ compact:true }, dragRotate:false, pitchWithRotate:false });
  map.touchZoomRotate.disableRotation();
  map.on("load", ()=>{
    mapReady = true;
    map.addSource("routes", { type:"geojson", data:{ type:"FeatureCollection", features:[] } });
    map.addLayer({ id:"routes", type:"line", source:"routes", layout:{ "line-cap":"round", "line-join":"round" }, paint:{ "line-color":["get","color"], "line-width":4, "line-opacity":.8, "line-dasharray":[0.1,2] } });
    drawMap(true);
  });
  drawMap(true);
};
function drawMap(fit){
  if(!map) return;
  document.querySelectorAll("#v-mapa .seg button").forEach((b,i)=>b.classList.toggle("on", i===mapDay+1));
  markers.forEach(m=>m.remove()); markers=[];
  const days = mapDay<0 ? [0,1,2] : [mapDay]; const pts=[]; const feats=[];
  for(const di of days){
    const list = dayItems(di).filter(i=>i.lat && !i.skip && i.ref!=="hotel" && i.ref!=="aeropuerto");
    feats.push({ type:"Feature", properties:{ color:DAYHEX[di] }, geometry:{ type:"LineString", coordinates:list.map(p=>[p.lon,p.lat]) } });
    let n=0;
    list.forEach(p=>{ const food=p.tipo==="comida"; if(!food) n++;
      const el=document.createElement("div"); el.className="pin"+(done[p.id]?" done":""); el.style.background = food? itemColor(p) : DAYHEX[di];
      el.innerHTML = food? itemGlyph(p) : String(n); el.addEventListener("click", e=>{ e.stopPropagation(); openItem(di,p.id); });
      markers.push(new maplibregl.Marker({ element:el }).setLngLat([p.lon,p.lat]).addTo(map)); pts.push([p.lon,p.lat]); });
  }
  const hl = hotelLL(); const he=document.createElement("div"); he.className="hotelpin"; he.textContent="🏨"; he.addEventListener("click", e=>{ e.stopPropagation(); openHotel(); });
  markers.push(new maplibregl.Marker({ element:he }).setLngLat([hl[1],hl[0]]).addTo(map)); pts.push([hl[1],hl[0]]);
  if(mapReady && map.getSource("routes")) map.getSource("routes").setData({ type:"FeatureCollection", features:feats });
  if(fit && pts.length){
    const b = pts.reduce((bb,p)=>bb.extend(p), new maplibregl.LngLatBounds(pts[0],pts[0]));
    map.resize(); map.fitBounds(b, { padding:40, duration:0, maxZoom:15 });
  }
}
function locate(){
  if(!navigator.geolocation){ toast("Sin GPS disponible"); return; }
  toast("Buscando vuestra posición…");
  if(watchId!=null) navigator.geolocation.clearWatch(watchId);
  let first = true;
  watchId = navigator.geolocation.watchPosition(p=>{
    const ll=[p.coords.longitude,p.coords.latitude];
    if(!meMarker){ const el=document.createElement("div"); el.className="me"; meMarker=new maplibregl.Marker({ element:el }).setLngLat(ll).addTo(map); }
    else meMarker.setLngLat(ll);
    if(first){ map.easeTo({ center:ll, zoom:Math.max(map.getZoom(),15) }); first=false; }
  }, ()=>toast("No se pudo obtener la posición"), { enableHighAccuracy:true, maximumAge:10000 });
}
function tileXY(lat,lon,z){ const n=2**z; return [Math.floor((lon+180)/360*n), Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n)]; }
let dlBusy=false;
async function downloadTiles(){
  if(dlBusy) return; if(!navigator.onLine){ toast("Necesitáis internet"); return; }
  dlBusy=true; const msg=t=>{ const el=$("#dlmsg"); if(el) el.textContent=t; };
  try{
    msg("Preparando…");
    const cache = await caches.open("londres-tiles");
    const getJSON = async u => { let r = await fetch(u); if(r.ok) await cache.put(u, r.clone()); return r.json(); };
    const style = await getJSON(STYLE_URL);
    const list = [];
    for(const src of Object.values(style.sources)){
      let tiles = src.tiles, maxz = src.maxzoom ?? 14;
      if(src.url){ const tj = await getJSON(src.url); tiles = tj.tiles; maxz = tj.maxzoom ?? maxz; }
      if(!tiles) continue;
      for(let z=(src.type==="raster"?0:TBOX.z0); z<=Math.min(TBOX.z1, maxz); z++){
        const [x0,y0]=tileXY(TBOX.n,TBOX.w,z), [x1,y1]=tileXY(TBOX.s,TBOX.e,z);
        for(let x=x0;x<=x1;x++) for(let y=y0;y<=y1;y++) list.push(tiles[0].replace("{z}",z).replace("{x}",x).replace("{y}",y));
      }
    }
    if(style.sprite){ const sp = typeof style.sprite==="string"? [style.sprite] : style.sprite.map(s=>s.url); sp.forEach(b=>["",".json",".png","@2x.json","@2x.png"].slice(1).forEach(ext=>list.push(b+ext))); }
    const fonts = new Set(); style.layers.forEach(l=>{ const f=l.layout?.["text-font"]; if(Array.isArray(f) && typeof f[0]==="string") fonts.add(f.join(",")); });
    fonts.forEach(f=>["0-255","256-511","8192-8447"].forEach(r=>list.push(style.glyphs.replace("{fontstack}",encodeURIComponent(f)).replace("{range}",r))));
    let ok=0, i=0;
    async function worker(){ while(i<list.length){ const url=list[i++]; try{ if(!(await cache.match(url))){ const r=await fetch(url); if(r.ok) await cache.put(url,r); } ok++; }catch(e){} if(ok%10===0) msg(`Guardando… ${ok} de ${list.length}`); } }
    await Promise.all([worker(),worker(),worker(),worker(),worker(),worker()]);
    LS.set("tilesSaved2", ok); msg(`Guardado: ${ok} archivos del mapa del centro y el este`);
    toast(ok>=list.length*0.95? "✓ Mapa guardado sin conexión" : `Guardados ${ok} de ${list.length}. Repetid con mejor wifi.`);
  }catch(e){ msg("No se pudo guardar. Probad otra vez con wifi."); }
  dlBusy=false;
}

/* ===== GASTOS ===== */
R.gastos = function(){
  const tot = budgetGBP(), spent = spentGBP(), plan = plannedSoFar(), left = tot-spent;
  const now = londonNow(); let daysLeft = DAYS.filter(d=>d.fecha>=now.date).length || 1; if(now.date<DAYS[0].fecha) daysLeft=3;
  const fullPlan = DAYS.reduce((a,d,i)=>a+dayItems(i).filter(x=>!x.skip).reduce((b,x)=>b+x.cost,0),0);
  const overAll = spent>tot, overPlan = plan>0 && spent>plan+0.5;
  let h = `<div class="card"><div class="fn">GASTADO</div><div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><span class="big ${overAll||overPlan?"over":""}">${fmtGBP(spent)}</span><span class="mut">${fmtEUR(spent*rate())}</span></div>
    <div class="bar" style="margin:12px 0 8px"><i style="width:${tot?Math.min(100,spent/tot*100):0}%;background:${overAll||overPlan?"var(--red)":"var(--green)"}"></i>${plan?`<span class="mark" style="left:${Math.min(100,plan/tot*100)}%"></span>`:""}</div>
    <div style="display:flex" class="fn"><div class="grow">┃ Previsto hasta ahora: ${fmtGBP(plan)}</div><div>Total ${fmtGBP(tot)}</div></div></div>`;
  if(overAll) h += `<div class="alert">${I.warn}<div>Os habéis pasado del presupuesto total en ${fmtGBP(spent-tot)} (${fmtEUR((spent-tot)*rate())}).</div></div>`;
  else if(overPlan) h += `<div class="alert">${I.warn}<div>Vais ${fmtGBP(spent-plan)} por encima de lo previsto hasta ahora. Para compensar, elegid las opciones baratas (meal deal, Greggs, autobús).</div></div>`;
  else if(spent>0) h += `<div class="okmsg">✓ Vais bien: ${fmtGBP(plan-spent)} por debajo de lo previsto hasta ahora.</div>`;
  h += `<div class="group" style="margin-top:12px">
    <div class="row"><div class="grow">Os quedan</div><div class="v num ${left<0?"over":""}" style="font-weight:600;color:${left<0?"":"var(--green)"}">${fmtGBP(left)}</div></div>
    <div class="row"><div class="grow">Para cada día que queda</div><div class="v num">${fmtGBP(Math.max(0,left)/daysLeft)}</div></div>
    <div class="row"><div class="grow">El plan completo cuesta</div><div class="v num">${fmtGBP(fullPlan)}</div></div></div>`;
  h += `<div class="btns"><button class="btn" onclick="openExpense()">${I.plus} Añadir gasto</button></div>`;
  const byCat = {}; gastos.forEach(g=>byCat[g.cat]=(byCat[g.cat]||0)+toGBP(g.amt,g.cur));
  if(gastos.length){
    h += `<div class="hdr">Por categoría</div><div class="group icons">${Object.entries(CATS).filter(([k])=>byCat[k]).map(([k,v])=>`<div class="row">${icon(v[2],v[0])}<div class="grow"><div style="display:flex"><span class="grow">${v[1]}</span><span class="num">${fmtGBP(byCat[k])}</span></div><div class="bar" style="height:5px;margin-top:6px"><i style="width:${byCat[k]/spent*100}%;background:${v[2]}"></i></div></div></div>`).join("")}</div>`;
    h += `<div class="hdr">Movimientos</div><div class="group icons">${gastos.slice().reverse().map(g=>{
      const gb = toGBP(g.amt,g.cur); const over = g.est!=null && gb > g.est + 0.01;
      return `<div class="row">${icon(CATS[g.cat]?.[2]||"#8E8E93",CATS[g.cat]?.[0]||"•")}<div class="grow"><div>${esc(g.note||CATS[g.cat]?.[1])}</div><div class="s">${esc(g.when)}${g.est!=null?` · previsto ${fmtGBP(g.est)}`:""}</div>${over?`<div class="s over">${fmtGBP(gb-g.est)} más de lo previsto</div>`:""}</div>
        <div style="text-align:right"><div class="num ${over?"over":""}" style="font-weight:600">${g.cur==="GBP"?fmtGBP(g.amt):fmtEUR(g.amt)}</div>${g.cur==="EUR"?`<div class="fn">${fmtGBP(gb)}</div>`:""}</div>
        <button onclick="delExpense(${g.id})" style="border:0;background:none;color:var(--red);padding:4px;cursor:pointer" aria-label="Borrar">✕</button></div>`; }).join("")}</div>`;
  }
  h += `<p class="ftr">Cambio usado: 1 £ = ${rate()} €. Los gastos se guardan en este móvil. Lo previsto se va sumando según la hora y lo que marcáis como hecho.</p>`;
  $("#v-gastos").innerHTML = h;
};
function openExpense(itemId){
  let it=null; if(itemId){ const di=Number(itemId.split("-")[0]); it=dayItems(di).find(x=>x.id===itemId); }
  gCur="GBP"; gCat = it? (it.tipo==="comida"? (it.comida==="Café"?"cafe":"comida") : it.tipo==="logistica"? "transporte" : "otros") : "comida";
  const body = `<div class="card" style="margin-top:8px"><div class="seg" id="curSeg" style="margin:0 0 6px"><button class="on" data-c="GBP">£ Libras</button><button data-c="EUR">€ Euros</button></div>
    <input id="gAmt" class="amount num" type="number" inputmode="decimal" placeholder="0" ${it?`value="${it.cost}"`:""}>
    ${it?`<div class="fn" style="text-align:center">Previsto: ${fmtGBP(it.cost)} para los dos</div>`:""}</div>
    <div class="hdr">Categoría</div><div class="chips" id="catChips">${Object.entries(CATS).map(([k,v])=>`<button data-k="${k}" class="${gCat===k?"on":""}">${v[0]} ${v[1]}</button>`).join("")}</div>
    <div class="hdr">Concepto</div><div class="group"><div class="row"><input id="gNote" placeholder="p. ej. pinta en The Grapes" value="${it?esc(it.titulo):""}"></div></div>
    <div class="btns"><button class="btn" id="gSave">Guardar gasto</button></div>`;
  sheet(it? "Apuntar gasto" : "Nuevo gasto", body);
  document.querySelectorAll("#curSeg button").forEach(b=>b.onclick=()=>{ gCur=b.dataset.c; document.querySelectorAll("#curSeg button").forEach(x=>x.classList.toggle("on",x===b)); });
  document.querySelectorAll("#catChips button").forEach(b=>b.onclick=()=>{ gCat=b.dataset.k; document.querySelectorAll("#catChips button").forEach(x=>x.classList.toggle("on",x===b)); });
  $("#gSave").onclick=()=>{
    const amt = parseFloat(String($("#gAmt").value).replace(",","."));
    if(!(amt>0)){ toast("Poned un importe"); return; }
    const n=new Date();
    const g = { id:Date.now(), amt, cur:gCur, cat:gCat, note:$("#gNote").value.trim(), when:n.toLocaleDateString("es-ES",{weekday:"short",day:"numeric",timeZone:"Europe/London"})+" · "+n.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/London"}) };
    if(it){ g.item=it.id; g.est=it.cost; }
    gastos.push(g); LS.set("gastos",gastos);
    const over = it && toGBP(amt,gCur) > it.cost + 0.01;
    closeSheet(); toast(over? `⚠️ ${fmtGBP(toGBP(amt,gCur)-it.cost)} más de lo previsto` : "✓ Gasto guardado");
    R[curView]();
  };
  setTimeout(()=>$("#gAmt")?.focus(), 400);
}
let delArm=null;
function delExpense(id){ if(delArm!==id){ delArm=id; toast("Tocad otra vez ✕ para borrar"); setTimeout(()=>{ if(delArm===id) delArm=null; },3000); return; } delArm=null; gastos=gastos.filter(g=>g.id!==id); LS.set("gastos",gastos); R.gastos(); }

/* ===== MÁS ===== */
R.mas = function(){
  const L1 = [
    ["#FF9500","💡","Consejos prácticos","consejos"],["#34C759","🎄","Más planes si os sobra tiempo","planesExtra"],["#007AFF","💬","Frases y palabras británicas","frases"],
    ["#5856D6","✈️","Del aeropuerto al centro","aeropuertos"],["#FF3B30","🚨","Emergencias","emergencias"],["#30B0C7","🧳","Lista de la maleta","maleta"],["#FFCC00","📝","Notas","notas"]
  ];
  let h = `<div class="group icons" style="margin-top:8px">${L1.map(x=>`<button class="row" onclick="openMas('${x[3]}')">${icon(x[0],x[1])}<div class="grow">${x[2]}</div>${I.chev}</button>`).join("")}</div>`;
  h += `<div class="hdr">Viaje</div><div class="group">
    <div class="row"><div class="grow">Ida</div><div class="v sub15">${esc(CFG.llegada.vuelo)} · ${esc(CFG.llegada.hora)}</div></div>
    <div class="row"><div class="grow">Vuelta</div><div class="v sub15">${esc(CFG.salida.vuelo.split(" (")[0])} · ${esc(CFG.salida.hora)}</div></div>
    <div class="row"><div class="grow">Hotel</div><div class="v sub15">${esc(CFG.hotel.nombre)}</div></div></div>
  <div class="hdr">Ajustes</div><div class="group">
    <div class="row"><div class="grow">Presupuesto (€)</div><input id="s_pt" type="number" inputmode="decimal" style="width:90px;text-align:right;color:var(--label2)" value="${esc(CFG.presupuesto.totalEUR)}"></div>
    <div class="row"><div class="grow">1 £ en euros</div><input id="s_rt" inputmode="decimal" style="width:90px;text-align:right;color:var(--label2)" value="${esc(CFG.presupuesto.cambioEURporGBP)}"></div>
    <button class="row" onclick="saveCfg()"><div class="grow" style="color:var(--tint)">Guardar ajustes</div></button>
    <button class="row" id="resetBtn" onclick="if(this.dataset.arm){Object.keys(localStorage).filter(k=>k.startsWith('ldn_')&&!['ldn_pw','ldn_data'].includes(k)).forEach(k=>localStorage.removeItem(k));location.reload()}else{this.dataset.arm=1;this.querySelector('div').textContent='Tocad otra vez para borrar gastos y marcas'}"><div class="grow" style="color:var(--red)">Borrar gastos y marcas</div></button>
  </div>
  <div class="hdr">Voz de las explicaciones</div><div class="group">
    <div class="row"><select id="s_voice" onchange="LS.set('voice',this.value);testVoice()" style="color:var(--label)">${(()=>{ const vs=esVoices(); const cur=pickVoice()?.voiceURI; return vs.length? vs.map(v=>`<option value="${esc(v.voiceURI)}" ${v.voiceURI===cur?"selected":""}>${esc(voiceLabel(v))}</option>`).join("") : `<option>No hay voces en español instaladas</option>`; })()}</select></div>
    <button class="row" onclick="testVoice()"><div class="grow" style="color:var(--tint)">▶︎ Probar voz</div></button>
</div>
  <p class="ftr">Para una voz más natural: Ajustes del iPhone → Accesibilidad → Contenido leído → Voces → Español (España) → descargad una voz «Mejorada» o «Premium» (p. ej. Mónica o Jorge). Luego elegidla aquí. Por defecto se usa la mejor que tengáis instalada.</p>
  <p class="ftr" style="text-align:center;margin-top:24px">Hecha para el viaje del 21 al 23 de diciembre de 2026.<br>Los horarios de Navidad pueden cambiar: si algo es importante, confirmadlo en su web.</p>`;
  $("#v-mas").innerHTML = h;
};
function saveCfg(){
  CFG.presupuesto.totalEUR = parseFloat($("#s_pt").value.replace(",","."))||CFG.presupuesto.totalEUR;
  CFG.presupuesto.cambioEURporGBP = parseFloat($("#s_rt").value.replace(",","."))||CFG.presupuesto.cambioEURporGBP;
  LS.set("cfg2", { presupuesto: CFG.presupuesto }); toast("✓ Ajustes guardados");
}
function openMaleta(){ openMas("maleta"); }
function openMas(k){
  const E = EXTRAS; let t="", h="";
  if(k==="consejos"){ t="Consejos prácticos"; h = `<div class="group" style="margin-top:8px">${E.consejos.map(c=>`<div class="row" style="display:block"><b>${esc(c[0])}</b><div class="s" style="margin-top:3px;line-height:1.38">${esc(c[1])}</div></div>`).join("")}</div>`; }
  if(k==="planesExtra"){ t="Más planes"; h = `<div class="group" style="margin-top:8px">${E.planesExtra.map(c=>`<div class="row" style="display:block"><b>${esc(c[0])}</b><div class="s" style="margin-top:3px;line-height:1.38">${esc(c[1])}</div></div>`).join("")}</div>`; }
  if(k==="frases"){ t="Frases útiles"; h = `<div class="group" style="margin-top:8px">${E.frases.map(c=>`<div class="row" style="display:block"><b>${esc(c[0])}</b><div class="s">${esc(c[1])}</div></div>`).join("")}</div>`; }
  if(k==="aeropuertos"){ t="Aeropuertos"; h = Object.values(AEROPUERTOS).map(a=>`<div class="hdr">${esc(a.nombre)}</div><div class="group">${a.opciones.map(o=>`<div class="row" style="display:block"><b>${esc(o.t)}</b><div class="s" style="margin-top:3px;line-height:1.38">${esc(o.d)}</div></div>`).join("")}</div>`).join(""); }
  if(k==="emergencias"){ t="Emergencias"; h = `<div class="group" style="margin-top:8px">${E.emergencias.map(c=>c[2]?`<a class="row" href="${esc(c[2])}"><div class="grow"><div>${esc(c[0])}</div><div class="s" style="color:var(--tint)">${esc(c[1])}</div></div></a>`:`<div class="row"><div class="grow"><div>${esc(c[0])}</div><div class="s">${esc(c[1])}</div></div></div>`).join("")}</div>`; }
  if(k==="maleta"){ t="Maleta"; h = `<div class="group" style="margin-top:8px">${E.maleta.map((m,i)=>`<div class="it ${maleta[i]?"done":""}" onclick="maleta[${i}]=!maleta[${i}];LS.set('maleta',maleta);openMas('maleta')"><button class="chk" style="${maleta[i]?"background:var(--green)":""}">${I.check}</button><div class="grow tt" style="font-weight:400">${esc(m)}</div></div>`).join("")}</div>`; }
  if(k==="notas"){ t="Notas"; h = `<div class="group" style="margin-top:8px"><textarea id="notas" placeholder="Reservas, códigos, cosas que no queréis olvidar…" oninput="LS.set('notas',this.value)">${esc(LS.get("notas",""))}</textarea></div>`; }
  sheet(t, h);
}

/* ===== Arranque ===== */
function netState(){ document.body.classList.toggle("isoff", !navigator.onLine); }
addEventListener("online",netState); addEventListener("offline",netState); netState();
if("speechSynthesis" in window){ speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged=()=>{ if(curView==="mas" && !$("#sheet").classList.contains("on")) R.mas(); }; }
(function(){ const now=londonNow(); const di=DAYS.findIndex(d=>d.fecha===now.date); if(di>=0){ curDay=di; mapDay=di; } })();
show("hoy");
setInterval(()=>{ if(curView==="hoy" && !$("#sheet").classList.contains("on")) R.hoy(); }, 60000);
if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(()=>{});
