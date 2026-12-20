/* ============ Estado ============ */
const LS = {
  get(k, d){ try{ const v = localStorage.getItem("ldn_"+k); return v==null? d : JSON.parse(v);}catch(e){return d} },
  set(k, v){ localStorage.setItem("ldn_"+k, JSON.stringify(v)); }
};
function deepMerge(a,b){ const o=JSON.parse(JSON.stringify(a)); for(const k in b){ if(b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k])) o[k]=deepMerge(o[k]||{},b[k]); else o[k]=b[k]; } return o; }
let CFG = deepMerge(DEFAULT_CONFIG, LS.get("cfg", {}));
let done = LS.get("done", {});
let gastos = LS.get("gastos", []);
let notas = LS.get("notas", "");
let maleta = LS.get("maleta", {});
let curDay = 0, mapDay = -1, gCur = "GBP", gCat = "comida";
const CATS = { comida:["🍔","Comida"], transporte:["🚇","Transp."], entradas:["🎟️","Entradas"], compras:["🛍️","Compras"], otros:["✨","Otros"] };
const DAYCOL = ["var(--d1)","var(--d2)","var(--d3)"];
const DAYHEX = ["#e0393e","#3b82f6","#f5c451"];

const $ = s => document.querySelector(s);
const esc = s => String(s??"").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toMin = h => { const [a,b]=h.split(":").map(Number); return a*60+b; };
const toHM = m => { m=Math.max(0,Math.round(m)); return String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0"); };
const fmtGBP = n => "£"+(Math.round(n*100)/100).toLocaleString("es-ES",{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2});
const fmtEUR = n => (Math.round(n*100)/100).toLocaleString("es-ES",{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2})+" €";
const rate = () => Number(CFG.presupuesto.cambioEURporGBP)||1.20;
const budgetGBP = () => (Number(CFG.presupuesto.totalEUR)||0)/rate();
const toGBP = (amt,cur) => cur==="GBP"? amt : amt/rate();
function toast(t){ const el=$("#toast"); el.textContent=t; el.style.display="block"; clearTimeout(toast._t); toast._t=setTimeout(()=>el.style.display="none",1800); }

/* Hora actual en Londres */
function londonNow(){
  const p = new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
  const g = t => p.find(x=>x.type===t).value;
  return { date:`${g("year")}-${g("month")}-${g("day")}`, min: (Number(g("hour"))%24)*60+Number(g("minute")) };
}
/* Margen para ir al aeropuerto */
function leaveMin(){
  const ap = CFG.salida.aeropuerto;
  const buf = { LHR:220, LGW:210, STN:210, LTN:210, LCY:130 }[ap] || 200;
  return toMin(CFG.salida.hora) - buf;
}

/* Construye la lista de un día con horas reales */
function dayItems(di){
  const d = DAYS[di]; const arr = toMin(CFG.llegada.hora);
  const isArrDay = d.fecha===CFG.llegada.fecha, isDepDay = d.fecha===CFG.salida.fecha;
  const leave = leaveMin();
  return d.items.map((it,ix)=>{
    let m, label;
    if(it.hora==="llegada"){ m=arr; }
    else if(it.hora==="+90"){ m=arr+90; }
    else if(it.hora==="salida"){ m=leave; }
    else m=toMin(it.hora);
    const s = it.ref && STOPS[it.ref];
    let titulo = it.titulo || (s && s.nombre) || "";
    let texto = it.texto || "";
    if(it.hora==="salida") titulo = `Salir hacia el aeropuerto (vuelo ${CFG.salida.hora})`;
    if(it.hora==="llegada") titulo = it.titulo || `Aterrizaje en ${AEROPUERTOS[CFG.llegada.aeropuerto]?.nombre||CFG.llegada.aeropuerto}`;
    let skip = false;
    if(isArrDay && !["llegada","+90"].includes(it.hora) && m < arr+75) skip = "Antes de vuestra llegada";
    if(isDepDay && it.hora!=="salida" && m+45 > leave) skip = "No da tiempo antes del vuelo";
    // Ajuste: si llegas tarde, desplaza visitas de la tarde que aún caben
    const id = `${di}-${ix}`;
    return { ...it, id, m, titulo, texto, stop:s, skip, lat: it.lat ?? s?.lat, lon: it.lon ?? s?.lon };
  });
}
function hotelLL(){ return [Number(CFG.hotel.lat)||51.51, Number(CFG.hotel.lon)||-0.13]; }

/* ============ Navegación ============ */
document.querySelectorAll("nav.tabs button").forEach(b=>b.onclick=()=>show(b.dataset.v));
function show(v){
  document.querySelectorAll("nav.tabs button").forEach(b=>b.classList.toggle("on",b.dataset.v===v));
  document.querySelectorAll(".view").forEach(s=>s.classList.toggle("on",s.id==="v-"+v));
  const T = {hoy:["Londres",(CFG.viajero||"")+" · 21–23 dic 2026"],plan:["Plan","Ruta día a día"],mapa:["Mapa","Funciona sin internet con tu GPS"],gastos:["Presupuesto","Control de gastos"],mas:["Más","Guía práctica, emergencias y ajustes"]}[v];
  $("#htitle").textContent=T[0]; $("#hsub").textContent=T[1];
  R[v](); window.scrollTo(0,0);
}

/* ============ HOY ============ */
const R = {};
R.hoy = function(){
  const now = londonNow(); const di = DAYS.findIndex(d=>d.fecha===now.date);
  const spent = gastos.reduce((a,g)=>a+toGBP(g.amt,g.cur),0); const tot = budgetGBP();
  let h = "";
  if(di<0 && now.date < DAYS[0].fecha){
    const ms = new Date(CFG.llegada.fecha+"T"+CFG.llegada.hora+":00Z") - new Date();
    const hrs = Math.max(0,Math.floor(ms/3600000));
    h += `<div class="card"><div class="mut small">Cuenta atrás para aterrizar</div><div class="big">${hrs>=24? Math.floor(hrs/24)+" d "+(hrs%24)+" h" : hrs+" h"}</div>
      <div class="mut small">Llegada ${esc(CFG.llegada.fecha.split("-").reverse().join("/"))} a las ${esc(CFG.llegada.hora)} (hora de Londres) · ${esc(AEROPUERTOS[CFG.llegada.aeropuerto]?.nombre||"")}</div></div>
      <div class="card"><h3>Antes de salir de casa</h3><div class="small">
      ✅ Abrid la app en los dos móviles con internet: ya queda guardada sin conexión.<br>
      ✅ Descarga el mapa de Londres en Apple Maps (Más → Consejos).<br>
      ✅ Revisa la lista de la maleta (Más).<br>
      ✅ Reserva del Sky Garden: lunes 21 a las 14:00 (skygarden.london).<br>
      ✅ Pocket «Londres» de 300 € en Revolut.<br>
      ✅ Antes de las 9:30 no paséis la tarjeta en Gatwick: ahorráis £17.</div></div>`;
  } else if(di<0){
    h += `<div class="card"><h2>¡Viaje terminado!</h2><div class="mut">Gastaste ${fmtGBP(spent)} (${fmtEUR(spent*rate())}) de ${fmtGBP(tot)}.</div></div>`;
  }
  const showDay = di<0 ? 0 : di;
  if(di>=0 || now.date < DAYS[0].fecha){
    const items = dayItems(showDay).filter(i=>!i.skip);
    const nowM = di>=0 ? now.min : -1;
    let cur = null, next = null;
    for(let i=0;i<items.length;i++){ if(items[i].m<=nowM) cur=items[i]; else { next=items[i]; break; } }
    if(di>=0){
      h += `<div class="card" style="border-color:${DAYHEX[di]}"><div class="mut small">${esc(DAYS[di].titulo)} · ahora son las ${toHM(now.min)}</div>`;
      if(cur) h += `<div style="margin-top:6px"><span class="pill">AHORA</span><b>${esc(cur.titulo)}</b></div>`;
      if(next) h += `<div style="margin-top:6px"><span class="pill">${toHM(next.m)}</span><b>${esc(next.titulo)}</b>${next.ruta?`<div class="small mut" style="margin-top:4px">➜ ${esc(next.ruta)}</div>`:""}</div>`;
      if(!next) h += `<div class="mut" style="margin-top:6px">No quedan más paradas hoy. 🛌</div>`;
      h += `<div class="btns">${(next||cur)?.stop?`<button class="btn blue" onclick="openItem(${showDay},'${(next||cur).id}')">Abrir parada</button>`:""}<button class="btn" onclick="show('plan')">Ver el día</button></div></div>`;
      if(DAYS[di].fecha===CFG.salida.fecha){
        const left = leaveMin()-now.min;
        h += `<div class="card" style="border-color:var(--red)"><h3>✈️ Sal al aeropuerto a las ${toHM(leaveMin())}</h3><div class="mut small">${left>0? "Te quedan "+Math.floor(left/60)+" h "+(left%60)+" min de Londres." : "¡Ya deberías ir camino del aeropuerto!"} Vuelo a las ${esc(CFG.salida.hora)}.</div></div>`;
      }
    } else {
      h += `<div class="card"><h3>Primer día</h3><div class="mut small">${esc(DAYS[0].intro)}</div><div class="btns"><button class="btn" onclick="show('plan')">Ver plan</button></div></div>`;
    }
  }
  // Presupuesto mini
  const pct = Math.min(100, spent/tot*100);
  h += `<div class="card" onclick="show('gastos')"><div class="row"><div class="grow"><div class="mut small">Presupuesto</div><b>${fmtGBP(spent)}</b> <span class="mut">de ${fmtGBP(tot)}</span></div><div class="mut small">${fmtGBP(Math.max(0,tot-spent))} libres</div></div>
    <div class="bar ${pct>100?"over":pct>80?"warn":""}" style="margin-top:8px"><i style="width:${pct}%"></i></div></div>`;
  // Hotel
  h += `<div class="card"><div class="row"><div class="grow"><div class="mut small">Tu hotel</div><b>${esc(CFG.hotel.nombre)}</b><div class="small mut">${esc(CFG.hotel.direccion||"Añade la dirección en Más → Ajustes")}</div></div></div>
    <div class="btns"><button class="btn pri" onclick="taxiMode()">🚕 Llévame al hotel</button>${CFG.hotel.telefono?`<a class="btn" href="tel:${esc(CFG.hotel.telefono)}">📞 Llamar</a>`:""}</div></div>`;
  h += `<div class="card"><div class="row"><div class="grow"><b>Frío, y de noche a las 16:00</b><div class="small mut">Amanece 8:05 · anochece 15:55 · 4–9 °C</div></div><div style="font-size:30px">🌥️</div></div></div>`;
  $("#v-hoy").innerHTML = h;
};

/* ============ PLAN ============ */
R.plan = function(){
  const now = londonNow(); const td = DAYS.findIndex(d=>d.fecha===now.date);
  let h = `<div class="daytabs">${DAYS.map((d,i)=>`<button class="${i===curDay?"on":""}" style="${i===curDay?"background:"+DAYHEX[i]+";color:"+(i===2?"#000":"#fff"):""}" onclick="curDay=${i};R.plan()">${["Lun 21","Mar 22","Mié 23"][i]}</button>`).join("")}</div>`;
  const d = DAYS[curDay]; const items = dayItems(curDay);
  const est = items.filter(i=>!i.skip).reduce((a,i)=>a+(i.coste ?? i.stop?.coste ?? 0),0);
  h += `<div class="card"><h2>${esc(d.titulo)}</h2><div class="small mut">${esc(d.intro)}</div><div class="small" style="margin-top:6px">Gasto estimado del día para los dos: <b>${fmtGBP(est)}</b> (${fmtEUR(est*rate())})</div></div>`;
  let nowId = null;
  if(td===curDay){ for(const i of items){ if(!i.skip && i.m<=now.min) nowId=i.id; } }
  h += `<div class="tl">`;
  for(const it of items){
    const isDone = done[it.id];
    const tag = it.tipo==="comida"?`<span class="tag comida">${esc(it.comida||"Comida")}</span>`: it.tipo==="logistica"?`<span class="tag log">Logística</span>`:"";
    h += `<div class="it ${isDone?"done":""} ${it.skip?"skip":""} ${it.id===nowId?"now":""}" onclick="openItem(${curDay},'${it.id}')">
      <div class="dot" style="background:${it.tipo==="visita"?DAYHEX[curDay]:it.tipo==="comida"?"var(--gold)":"var(--mut)"}"></div>
      <div class="card"><div><span class="hr">${toHM(it.m)}</span>${tag}${it.opcional?'<span class="tag opt">Opcional</span>':""}${it.skip?`<span class="tag skip">${esc(it.skip)}</span>`:""}</div>
      <div class="t">${esc(it.titulo)}</div>
      ${it.stop?.resumen?`<div class="small mut">${esc(it.stop.resumen)}</div>`:""}
      ${it.ruta?`<div class="ruta">➜ ${esc(it.ruta)}</div>`:""}</div></div>`;
  }
  h += `</div><div class="mut small" style="text-align:center">Toca cualquier parada para leer su explicación y marcarla como vista.</div>`;
  $("#v-plan").innerHTML = h;
};

/* ============ Hoja de detalle ============ */
let speaking = false;
function openItem(di, id){
  const it = dayItems(di).find(x=>x.id===id); if(!it) return;
  const s = it.stop; let h = `<div class="grab"></div><button class="close" onclick="closeSheet()">✕</button>`;
  h += `<div class="mut small">${esc(DAYS[di].titulo)} · ${toHM(it.m)}</div><h2 style="margin:4px 0 8px;font-size:24px">${esc(it.titulo)}</h2>`;
  if(it.skip) h += `<div class="info" style="color:#ff8f93">⚠️ ${esc(it.skip)}: tómalo como opcional.</div>`;
  if(it.ruta) h += `<div class="info">🚶 <b>Cómo llegar:</b> ${esc(it.ruta)}</div>`;
  if(s?.horario) h += `<div class="info">🕒 ${esc(s.horario)}</div>`;
  const cost = it.coste ?? s?.coste ?? 0;
  if(cost || s?.costeEntrada) h += `<div class="info">💷 ${cost?`Gasto estimado para los dos: <b>${fmtGBP(cost)}</b>`:"<b>Gratis</b>"}${s?.costeEntrada && !cost?` · entrar costaría ${fmtGBP(s.costeEntrada)} los dos (no está en el plan)`:""}</div>`;
  if(it.ref==="aeropuerto"){
    const ap = AEROPUERTOS[it.hora==="salida"?CFG.salida.aeropuerto:CFG.llegada.aeropuerto];
    h += `<div class="tour"><p><b>${esc(ap?.nombre||"")}</b></p>${(ap?.opciones||[]).map(o=>`<p><b>${esc(o.t)}</b><br>${esc(o.d)}</p>`).join("")}</div>`;
    if(it.hora==="salida") h += `<div class="info">Salida calculada con margen: ≈1 h de metro y llegar a Heathrow unas 2 h 30 min antes del vuelo de las ${esc(CFG.salida.hora)}. ${esc(CFG.salida.vuelo||"")}. Mirad la terminal en la tarjeta de embarque: la estación «Heathrow Terminals 2 & 3» sirve para las dos.</div>`;
  } else if(it.ref==="hotel"){
    h += `<div class="info"><b>${esc(CFG.hotel.nombre)}</b><br>${esc(CFG.hotel.direccion)}</div><div class="tour">${s.tour}</div>`;
  } else if(s){
    h += `<div class="btns"><button class="btn blue" id="spk" onclick="speak('${it.ref}')">🔊 Escuchar la explicación</button></div>`;
    h += `<div class="tour" style="margin-top:14px">${s.tour}</div>`;
  }
  if(it.texto) h += `<div class="tour"><p>${esc(it.texto)}</p></div>`;
  if(it.alt) h += `<div class="info">💡 ${esc(it.alt)}</div>`;
  h += `<div class="btns">`;
  if(it.lat && it.ref!=="hotel" && it.ref!=="aeropuerto") h += `<a class="btn" href="https://maps.apple.com/?daddr=${it.lat},${it.lon}&dirflg=w">🧭 Ir en Apple Maps</a>`;
  if(it.ref==="hotel") h += `<button class="btn" onclick="taxiMode()">🚕 Dirección para el taxi</button>`;
  h += `<button class="btn ${done[it.id]?"":"pri"}" onclick="toggleDone('${it.id}',${di})">${done[it.id]?"↩︎ Desmarcar":"✓ Marcar como hecho"}</button></div>`;
  if(cost) h += `<div class="btns"><button class="btn full" onclick="quickExpense(${cost},'${it.tipo==="comida"?"comida":it.ref==="aeropuerto"?"transporte":"entradas"}','${esc(it.titulo).replace(/'/g,"")}')">＋ Apuntar gasto (${fmtGBP(cost)})</button></div><div id="qbox"></div>`;
  $("#pane").innerHTML = h; $("#sheet").classList.add("on"); $("#pane").scrollTop=0;
}
function closeSheet(){ $("#sheet").classList.remove("on"); stopSpeak(); }
$("#sheet").addEventListener("click", e=>{ if(e.target.id==="sheet") closeSheet(); });
function toggleDone(id,di){ done[id]=!done[id]; LS.set("done",done); openItem(di,id); R.plan(); }

/* Lectura en voz alta (funciona sin internet con las voces del iPhone) */
function speak(ref){
  if(!("speechSynthesis" in window)){ toast("Tu navegador no puede leer en voz alta"); return; }
  if(speaking){ stopSpeak(); return; }
  const tmp = document.createElement("div"); tmp.innerHTML = STOPS[ref].tour;
  const text = STOPS[ref].nombre + ". " + tmp.textContent.replace(/\s+/g," ");
  const chunks = text.match(/[^.!?]+[.!?]+["»”]?\s*/g) || [text];
  const voices = speechSynthesis.getVoices(); const v = voices.find(v=>v.lang==="es-ES") || voices.find(v=>v.lang.startsWith("es"));
  speechSynthesis.cancel(); speaking = true; $("#spk").textContent="⏹ Parar";
  chunks.forEach((c,i)=>{ const u=new SpeechSynthesisUtterance(c); u.lang="es-ES"; if(v) u.voice=v; u.rate=1;
    if(i===chunks.length-1) u.onend=()=>{ speaking=false; const b=$("#spk"); if(b) b.textContent="🔊 Escuchar la explicación"; };
    speechSynthesis.speak(u); });
}
function stopSpeak(){ if("speechSynthesis" in window) speechSynthesis.cancel(); speaking=false; const b=$("#spk"); if(b) b.textContent="🔊 Escuchar la explicación"; }

function taxiMode(){
  const [la,lo]=hotelLL();
  $("#pane").innerHTML = `<div class="grab"></div><button class="close" onclick="closeSheet()">✕</button>
   <div class="mut small">Enséñale esta pantalla al taxista</div>
   <div class="taxi">Please take me to:<br>${esc(CFG.hotel.nombre)}<br><span style="font-weight:500">${esc(CFG.hotel.direccion||"(añade la dirección en Ajustes)")}</span></div>
   <div class="btns"><a class="btn blue" href="https://maps.apple.com/?daddr=${la},${lo}&dirflg=r">🚇 Ruta en transporte (Apple Maps)</a><a class="btn" href="https://maps.apple.com/?daddr=${la},${lo}&dirflg=w">🚶 A pie</a></div>
   ${CFG.hotel.telefono?`<div class="btns"><a class="btn" href="tel:${esc(CFG.hotel.telefono)}">📞 Llamar al hotel</a></div>`:""}`;
  $("#sheet").classList.add("on");
}

/* ============ MAPA (sin internet) ============ */
const THAMES = [[51.4810,-0.1600],[51.4830,-0.1480],[51.4860,-0.1330],[51.4875,-0.1270],[51.4943,-0.1233],[51.5008,-0.1219],[51.5065,-0.1213],[51.5087,-0.1167],[51.5100,-0.1100],[51.5098,-0.1040],[51.5095,-0.0985],[51.5085,-0.0945],[51.5079,-0.0877],[51.5066,-0.0800],[51.5055,-0.0754],[51.5062,-0.0680],[51.5045,-0.0580],[51.5050,-0.0500],[51.5078,-0.0420],[51.5083,-0.0350],[51.5050,-0.0280],[51.4990,-0.0250],[51.4910,-0.0240],[51.4870,-0.0120],[51.4930,-0.0040]];
const PARKS = [
  {n:"Hyde Park",p:[[51.5101,-0.1870],[51.5133,-0.1586],[51.5031,-0.1510],[51.5025,-0.1700],[51.5060,-0.1870]]},
  {n:"Green Park",p:[[51.5070,-0.1470],[51.5043,-0.1390],[51.5021,-0.1432],[51.5030,-0.1500]]},
  {n:"St James's Park",p:[[51.5045,-0.1390],[51.5055,-0.1300],[51.5022,-0.1290],[51.5010,-0.1370]]},
  {n:"Regent's Park",p:[[51.5340,-0.1620],[51.5370,-0.1480],[51.5240,-0.1450],[51.5230,-0.1570]]}
];
let view = {cx:-0.110, cy:51.508, s:16000}; // s = px por grado de longitud
function proj(lat,lon){ const W=1000,H=1200; const k=Math.cos(51.5*Math.PI/180); return [W/2+(lon-view.cx)*view.s*k, H/2-(lat-view.cy)*view.s]; }
let myPos = null, watchId = null;
R.mapa = function(){
  let h = `<div class="daytabs"><button class="${mapDay<0?"on":""}" style="${mapDay<0?"background:#555":""}" onclick="mapDay=-1;R.mapa()">Todo</button>${DAYS.map((d,i)=>`<button class="${i===mapDay?"on":""}" style="${i===mapDay?"background:"+DAYHEX[i]+";color:"+(i===2?"#000":"#fff"):""}" onclick="mapDay=${i};R.mapa()">${["Lun 21","Mar 22","Mié 23"][i]}</button>`).join("")}</div>`;
  h += `<svg id="map" viewBox="0 0 1000 1200"></svg>
  <div class="btns"><button class="btn blue" onclick="locate()">📍 Dónde estoy</button><button class="btn" onclick="zoom(1.4)">＋</button><button class="btn" onclick="zoom(1/1.4)">－</button><button class="btn" onclick="resetMap()">⟲</button></div>
  <div class="small mut" style="margin-top:8px">Mapa esquemático: el río, los parques y tus paradas numeradas en orden. Arrastra para moverlo. Tu posición sale por GPS, que funciona sin datos. Para navegar calle a calle usa Apple Maps con el mapa descargado.</div>`;
  $("#v-mapa").innerHTML = h; if(!myPos) fitView(); drawMap(); bindPan();
};
function drawMap(){
  const svg = $("#map"); if(!svg) return; let g = "";
  // cuadrícula
  g += `<rect width="1000" height="1200" fill="#0e1830"/>`;
  for(const pk of PARKS){ g += `<polygon points="${pk.p.map(p=>proj(...p).join(",")).join(" ")}" fill="#17402d" stroke="#1f5a3d"/>`; const c=proj(pk.p.reduce((a,p)=>a+p[0],0)/pk.p.length, pk.p.reduce((a,p)=>a+p[1],0)/pk.p.length); g+=`<text x="${c[0]}" y="${c[1]}" fill="#5fb88a" font-size="20" text-anchor="middle" font-family="-apple-system">${pk.n}</text>`; }
  g += `<polyline points="${THAMES.map(p=>proj(...p).join(",")).join(" ")}" fill="none" stroke="#2a5d9c" stroke-width="${Math.max(8,view.s/900)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  g += `<text x="${proj(51.5045,-0.1000)[0]}" y="${proj(51.5045,-0.1000)[1]}" fill="#4f86c6" font-size="22" font-style="italic" text-anchor="middle">Támesis</text>`;
  const days = mapDay<0 ? [0,1,2] : [mapDay];
  for(const di of days){
    const pts = dayItems(di).filter(i=>i.lat && !i.skip && i.ref!=="hotel" && i.ref!=="aeropuerto");
    g += `<polyline points="${pts.map(p=>proj(p.lat,p.lon).join(",")).join(" ")}" fill="none" stroke="${DAYHEX[di]}" stroke-width="3" stroke-dasharray="8 6" opacity=".8"/>`;
    pts.forEach((p,n)=>{ const [x,y]=proj(p.lat,p.lon); const food=p.tipo==="comida";
      g += `<g onclick="openItem(${di},'${p.id}')" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="17" fill="${food?"#0e1830":DAYHEX[di]}" stroke="${DAYHEX[di]}" stroke-width="3" opacity="${done[p.id]?.5:1}"/><text x="${x}" y="${y+6}" text-anchor="middle" font-size="${food?16:17}" font-weight="700" fill="${food?DAYHEX[di]:(di===2?"#000":"#fff")}" font-family="-apple-system">${food?"🍴":n+1}</text></g>`;
      if(view.s>30000) g += `<text x="${x+22}" y="${y+5}" font-size="16" fill="#cfd8e8" font-family="-apple-system">${esc((p.titulo||"").slice(0,28))}</text>`;
    });
  }
  const [hx,hy] = proj(...hotelLL());
  g += `<g onclick="taxiMode()"><rect x="${hx-18}" y="${hy-18}" width="36" height="36" rx="9" fill="#fff"/><text x="${hx}" y="${hy+8}" text-anchor="middle" font-size="22">🏨</text></g>`;
  if(myPos){ const [mx,my]=proj(myPos[0],myPos[1]); g += `<circle cx="${mx}" cy="${my}" r="26" fill="#3b82f6" opacity=".25"/><circle cx="${mx}" cy="${my}" r="10" fill="#3b82f6" stroke="#fff" stroke-width="3"/>`; }
  svg.innerHTML = g;
}
function zoom(f){ view.s=Math.min(150000,Math.max(4000,view.s*f)); drawMap(); }
function fitView(){
  const days = mapDay<0 ? [0,1,2] : [mapDay];
  const pts = days.flatMap(di=>dayItems(di).filter(i=>i.lat && !i.skip && i.ref!=="hotel" && i.ref!=="aeropuerto").map(i=>[i.lat,i.lon]));
  pts.push(hotelLL());
  const la=pts.map(p=>p[0]), lo=pts.map(p=>p[1]); const k=Math.cos(51.5*Math.PI/180);
  view.cy=(Math.max(...la)+Math.min(...la))/2; view.cx=(Math.max(...lo)+Math.min(...lo))/2;
  const sx=860/((Math.max(...lo)-Math.min(...lo))*k||0.01), sy=1060/((Math.max(...la)-Math.min(...la))||0.01);
  view.s=Math.min(60000,Math.min(sx,sy));
}
function resetMap(){ fitView(); drawMap(); }
function locate(){
  if(!navigator.geolocation){ toast("Sin GPS disponible"); return; }
  toast("Buscando tu posición…");
  if(watchId!=null) navigator.geolocation.clearWatch(watchId);
  watchId = navigator.geolocation.watchPosition(p=>{ const first=!myPos; myPos=[p.coords.latitude,p.coords.longitude]; if(first){ view.cx=myPos[1]; view.cy=myPos[0]; view.s=Math.max(view.s,40000);} drawMap(); }, e=>toast("No pude obtener tu posición"), {enableHighAccuracy:true,maximumAge:10000});
}
function bindPan(){
  const svg=$("#map"); let st=null, pinch=null;
  const scale = ()=> 1000/svg.getBoundingClientRect().width;
  svg.addEventListener("touchstart",e=>{ if(e.touches.length===1) st={x:e.touches[0].clientX,y:e.touches[0].clientY,cx:view.cx,cy:view.cy};
    else if(e.touches.length===2){ st=null; pinch={d:Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY),s:view.s}; } },{passive:true});
  svg.addEventListener("touchmove",e=>{ e.preventDefault(); const k=Math.cos(51.5*Math.PI/180);
    if(st && e.touches.length===1){ const dx=(e.touches[0].clientX-st.x)*scale(), dy=(e.touches[0].clientY-st.y)*scale(); view.cx=st.cx-dx/(view.s*k); view.cy=st.cy+dy/view.s; drawMap(); }
    else if(pinch && e.touches.length===2){ const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY); view.s=Math.min(150000,Math.max(4000,pinch.s*d/pinch.d)); drawMap(); } },{passive:false});
  svg.addEventListener("touchend",()=>{ st=null; pinch=null; });
  let ms=null; svg.addEventListener("mousedown",e=>ms={x:e.clientX,y:e.clientY,cx:view.cx,cy:view.cy});
  window.addEventListener("mousemove",e=>{ if(!ms) return; const k=Math.cos(51.5*Math.PI/180); view.cx=ms.cx-(e.clientX-ms.x)*scale()/(view.s*k); view.cy=ms.cy+(e.clientY-ms.y)*scale()/view.s; drawMap(); });
  window.addEventListener("mouseup",()=>ms=null);
}

/* ============ GASTOS ============ */
R.gastos = function(){
  const tot = budgetGBP();
  const spent = gastos.reduce((a,g)=>a+toGBP(g.amt,g.cur),0);
  const left = tot-spent; const pct = tot? spent/tot*100 : 0;
  const now = londonNow(); let daysLeft = DAYS.filter(d=>d.fecha>=now.date).length || 1; if(now.date<DAYS[0].fecha) daysLeft=3;
  const plan = DAYS.reduce((a,d,i)=>a+dayItems(i).filter(x=>!x.skip).reduce((b,x)=>b+(x.coste ?? x.stop?.coste ?? 0),0),0);
  let h = `<div class="card"><div class="mut small">Gastado</div><div class="big">${fmtGBP(spent)}</div><div class="mut small">${fmtEUR(spent*rate())} · presupuesto ${fmtEUR(Number(CFG.presupuesto.totalEUR))} (≈${fmtGBP(tot)})</div>
    <div class="bar ${pct>100?"over":pct>80?"warn":""}" style="margin:10px 0 6px"><i style="width:${Math.min(100,pct)}%"></i></div>
    <div class="row small"><div class="grow">Te quedan <b style="color:${left<0?"var(--red)":"var(--green)"}">${fmtGBP(left)}</b></div><div class="mut">≈ ${fmtGBP(Math.max(0,left)/daysLeft)}/día</div></div>
    <div class="small mut" style="margin-top:6px">El plan completo cuesta unos ${fmtGBP(plan)} para los dos (${fmtEUR(plan*rate())}): comidas, cafés y transporte. Todas las visitas son gratis.</div></div>`;
  h += `<div class="card"><h3>Añadir gasto</h3>
    <div class="row"><input id="gAmt" type="number" inputmode="decimal" placeholder="Importe" style="flex:2"><div class="seg" style="flex:1.3"><button class="${gCur==="GBP"?"on":""}" onclick="gCur='GBP';R.gastos()">£</button><button class="${gCur==="EUR"?"on":""}" onclick="gCur='EUR';R.gastos()">€</button></div></div>
    <label>Categoría</label><div class="cats">${Object.entries(CATS).map(([k,v])=>`<button class="${gCat===k?"on":""}" onclick="gCat='${k}';document.querySelectorAll('.cats button').forEach(b=>b.classList.remove('on'));this.classList.add('on')">${v[0]}<small>${v[1]}</small></button>`).join("")}</div>
    <label>Concepto (opcional)</label><input id="gNote" placeholder="p. ej. pinta en The Lamb & Flag">
    <div class="btns"><button class="btn pri full" onclick="addExpense()">Guardar gasto</button></div></div>`;
  // por categoría
  const byCat = {}; gastos.forEach(g=>byCat[g.cat]=(byCat[g.cat]||0)+toGBP(g.amt,g.cur));
  if(gastos.length){
    h += `<div class="card"><h3>Por categoría</h3>${Object.entries(CATS).filter(([k])=>byCat[k]).map(([k,v])=>`<div class="row small" style="margin-top:8px"><div style="width:22px">${v[0]}</div><div class="grow"><div class="bar"><i style="width:${byCat[k]/spent*100}%;background:var(--blue)"></i></div></div><div style="width:70px;text-align:right">${fmtGBP(byCat[k])}</div></div>`).join("")}</div>`;
    h += `<div class="card"><h3>Movimientos</h3>${gastos.slice().reverse().map(g=>`<div class="exp"><div style="font-size:22px">${CATS[g.cat]?.[0]||"•"}</div><div class="grow"><div>${esc(g.note||CATS[g.cat]?.[1])}</div><div class="small mut">${esc(g.when)}</div></div><div style="text-align:right"><b>${g.cur==="GBP"?fmtGBP(g.amt):fmtEUR(g.amt)}</b>${g.cur==="EUR"?`<div class="small mut">${fmtGBP(toGBP(g.amt,"EUR"))}</div>`:""}</div><button class="del" onclick="delExpense(${g.id})">🗑</button></div>`).join("")}</div>`;
  }
  h += `<div class="card small mut">Tipo de cambio usado: 1 £ = ${rate()} €. Puedes cambiarlo en Más → Ajustes. Truco: si pagas con tarjeta, mira el cargo real en la app de tu banco y apunta ese importe en euros.</div>`;
  $("#v-gastos").innerHTML = h;
};
function addExpense(){
  const amt = parseFloat(String($("#gAmt").value).replace(",","."));
  if(!(amt>0)){ toast("Pon un importe"); return; }
  const n = new Date();
  gastos.push({ id:Date.now(), amt, cur:gCur, cat:gCat, note:$("#gNote").value.trim(), when:n.toLocaleDateString("es-ES",{weekday:"short",day:"numeric",timeZone:"Europe/London"})+" · "+n.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/London"}) });
  LS.set("gastos",gastos); toast("Gasto guardado"); R.gastos();
}
function quickExpense(amt,cat,note){
  const box=document.getElementById("qbox"); if(!box) return;
  box.innerHTML=`<label>¿Cuánto has gastado en £?</label><div class="row"><input id="qAmt" type="number" inputmode="decimal" value="${amt}" style="flex:2"><button class="btn pri" style="flex:1" id="qOk">Guardar</button></div>`;
  document.getElementById("qOk").onclick=()=>{
    const a=parseFloat(String(document.getElementById("qAmt").value).replace(",",".")); if(!(a>0)){ toast("Pon un importe"); return; }
    const n=new Date(); gastos.push({id:Date.now(),amt:a,cur:"GBP",cat,note,when:n.toLocaleDateString("es-ES",{weekday:"short",day:"numeric",timeZone:"Europe/London"})+" · "+n.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/London"})});
    LS.set("gastos",gastos); toast("Apuntado: "+fmtGBP(a)); box.innerHTML="";
  };
}
let delArm=null;
function delExpense(id){ if(delArm!==id){ delArm=id; toast("Toca otra vez la papelera para borrar"); setTimeout(()=>{ if(delArm===id) delArm=null; },3000); return; } delArm=null; gastos = gastos.filter(g=>g.id!==id); LS.set("gastos",gastos); R.gastos(); }

/* ============ MÁS ============ */
R.mas = function(){
  let h = "";
  h += `<details><summary>💡 Consejos prácticos</summary><div class="body">${EXTRAS.consejos.map(c=>`<div class="kv"><b>${esc(c[0])}</b><span class="small">${esc(c[1])}</span></div>`).join("")}</div></details>`;
  h += `<details><summary>🎄 Más planes si te sobra tiempo</summary><div class="body">${EXTRAS.planesExtra.map(c=>`<div class="kv"><b>${esc(c[0])}</b><span class="small">${esc(c[1])}</span></div>`).join("")}</div></details>`;
  h += `<details><summary>🗣️ Frases y palabras británicas</summary><div class="body">${EXTRAS.frases.map(c=>`<div class="kv"><b>${esc(c[0])}</b><span class="small mut">${esc(c[1])}</span></div>`).join("")}</div></details>`;
  h += `<details><summary>✈️ Del aeropuerto al centro</summary><div class="body">${Object.values(AEROPUERTOS).map(a=>`<div class="kv"><b>${esc(a.nombre)}</b>${a.opciones.map(o=>`<div class="small" style="margin-top:4px"><b style="display:inline">${esc(o.t)}:</b> ${esc(o.d)}</div>`).join("")}</div>`).join("")}</div></details>`;
  h += `<details><summary>🚨 Emergencias</summary><div class="body">${EXTRAS.emergencias.map(c=>`<div class="kv"><b>${esc(c[0])}</b>${c[2]?`<a href="${esc(c[2])}" style="color:var(--blue)">${esc(c[1])}</a>`:`<span class="small">${esc(c[1])}</span>`}</div>`).join("")}</div></details>`;
  h += `<details><summary>🧳 Lista de la maleta</summary><div class="body">${EXTRAS.maleta.map((m,i)=>`<label class="chk"><input type="checkbox" ${maleta[i]?"checked":""} onchange="maleta[${i}]=this.checked;LS.set('maleta',maleta)"><span>${esc(m)}</span></label>`).join("")}</div></details>`;
  h += `<details><summary>📝 Notas</summary><div class="body"><textarea id="notas" rows="7" placeholder="Reservas, códigos, cosas que no quieres olvidar…" oninput="LS.set('notas',this.value)">${esc(LS.get("notas",""))}</textarea></div></details>`;
  const c = CFG;
  const apOpts = sel => Object.entries(AEROPUERTOS).map(([k,a])=>`<option value="${k}" ${sel===k?"selected":""}>${esc(a.nombre)}</option>`).join("");
  h += `<details id="ajustes"><summary>⚙️ Ajustes del viaje</summary><div class="body">
   <label>Llegada a Londres: hora local (21 dic)</label><input id="s_lh" type="time" value="${esc(c.llegada.hora)}">
   <label>Aeropuerto de llegada</label><select id="s_la">${apOpts(c.llegada.aeropuerto)}</select>
   <label>Salida de Londres: hora del vuelo (23 dic)</label><input id="s_sh" type="time" value="${esc(c.salida.hora)}">
   <label>Aeropuerto de salida</label><select id="s_sa">${apOpts(c.salida.aeropuerto)}</select>
   <label>Hotel: nombre</label><input id="s_hn" value="${esc(c.hotel.nombre)}">
   <label>Hotel: dirección</label><input id="s_hd" value="${esc(c.hotel.direccion)}">
   <label>Hotel: teléfono</label><input id="s_ht" type="tel" value="${esc(c.hotel.telefono)}">
   <div class="row"><div class="grow"><label>Hotel: latitud</label><input id="s_hla" inputmode="decimal" value="${esc(c.hotel.lat)}"></div><div class="grow"><label>longitud</label><input id="s_hlo" inputmode="decimal" value="${esc(c.hotel.lon)}"></div></div>
   <div class="btns"><button class="btn" onclick="hotelHere()">📍 El hotel está donde estoy ahora</button></div>
   <div class="row"><div class="grow"><label>Presupuesto (€)</label><input id="s_pt" type="number" inputmode="decimal" value="${esc(c.presupuesto.totalEUR)}"></div><div class="grow"><label>1 £ = … €</label><input id="s_rt" inputmode="decimal" value="${esc(c.presupuesto.cambioEURporGBP)}"></div></div>
   <div class="btns"><button class="btn pri full" onclick="saveCfg()">Guardar ajustes</button></div>
   <div class="btns"><button class="btn" id="resetBtn" onclick="if(this.dataset.arm){localStorage.clear();location.reload()}else{this.dataset.arm=1;this.textContent='Toca otra vez para borrarlo todo'}">Restablecer todo</button></div>
  </div></details>`;
  h += `<div class="small mut" style="text-align:center;margin-top:16px">Hecha para el viaje del 21 al 23 de diciembre de 2026.<br>Los horarios de Navidad pueden cambiar: si algo es importante, confírmalo en su web.</div>`;
  $("#v-mas").innerHTML = h;
};
function saveCfg(){
  const v = id => $("#"+id).value.trim();
  CFG.llegada.hora=v("s_lh")||CFG.llegada.hora; CFG.llegada.aeropuerto=v("s_la");
  CFG.salida.hora=v("s_sh")||CFG.salida.hora; CFG.salida.aeropuerto=v("s_sa");
  CFG.hotel.nombre=v("s_hn"); CFG.hotel.direccion=v("s_hd"); CFG.hotel.telefono=v("s_ht");
  CFG.hotel.lat=parseFloat(v("s_hla").replace(",","."))||CFG.hotel.lat; CFG.hotel.lon=parseFloat(v("s_hlo").replace(",","."))||CFG.hotel.lon;
  CFG.presupuesto.totalEUR=parseFloat(v("s_pt").replace(",","."))||CFG.presupuesto.totalEUR; CFG.presupuesto.cambioEURporGBP=parseFloat(v("s_rt").replace(",","."))||CFG.presupuesto.cambioEURporGBP;
  LS.set("cfg", CFG); toast("Ajustes guardados");
}
function hotelHere(){ navigator.geolocation?.getCurrentPosition(p=>{ $("#s_hla").value=p.coords.latitude.toFixed(5); $("#s_hlo").value=p.coords.longitude.toFixed(5); toast("Ubicación copiada. Pulsa Guardar."); },()=>toast("No pude obtener tu posición"),{enableHighAccuracy:true}); }

/* ============ Arranque ============ */
function netState(){ document.body.classList.toggle("isoff", !navigator.onLine); }
addEventListener("online",netState); addEventListener("offline",netState); netState();
if("speechSynthesis" in window) speechSynthesis.getVoices();
(function(){ const now=londonNow(); const di=DAYS.findIndex(d=>d.fecha===now.date); if(di>=0) curDay=di; })();
show('hoy');
setInterval(()=>{ if($("#v-hoy").classList.contains("on") && !$("#sheet").classList.contains("on")) R.hoy(); }, 60000);
if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(()=>{});
