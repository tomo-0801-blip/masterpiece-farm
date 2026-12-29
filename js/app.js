/* ゲームの進行・画面・保存 */
'use strict';
(function(){
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY = 'mp-farm-v1';
const hex = n => '#'+n.toString(16).padStart(6,'0');

/* ---------- 保存 ---------- */
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today = () => ymd(new Date());
function fresh(){
  const p = (crop,stage)=>({crop,stage,variety:null});
  return { v:1, res:{seed:4, coin:60, water:4, sun:3, fert:3, soil:4}, xp:0,
    plots:[p('tomato',5), p('carrot',4), p('cabbage',3), p('strawberry',4), p('pumpkin',3), p('eggplant',2), p('corn',3), p('broccoli',1), null, null, null, null],
    wet:{}, habits:DEFAULT_HABITS.map(h=>({...h})), log:{}, avatar:{...DEFAULT_AVATAR}, varieties:[], harvest:{}, basket:[],
    expanded:false, read:[], roof:0, roofs:[0], decor:[], claimed:[] };
}
let S = fresh(), canSave = true;
try{ const raw = localStorage.getItem(KEY); if(raw) S = {...S, look:0, ...JSON.parse(raw)}; }catch(_){ canSave = false; }
/* 2026-12: アバターを指定のイラスト風の見た目に一度だけ切り替える（あとから自由に変えられる） */
/* 2026-12: アバターは10人から選ぶ形に。以前の服の形から、近い人を割り当てる */
if(S.avatar?.figure===undefined){
  const old = S.avatar||{}, near = {jacket:0, tank:1, hoodie:old.hat==='backcap'?2:9, overalls:3, knit:4, tee:5, blouse:6, zip:7, coat:8}[old.topStyle];
  S.avatar = {figure:near ?? DEFAULT_AVATAR.figure, age:old.age||DEFAULT_AVATAR.age};
}
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(_){ canSave = false; } }
const day = (k=today()) => S.log[k] || (S.log[k] = {done:[], rewarded:[], care:[], lesson:false, memo:''});
const level = () => Math.floor(S.xp/60)+1;
const plotCount = () => S.expanded ? 12 : 9;
const paddyOpen = () => level() >= PADDY.level;
const isPaddy = i => i >= PADDY.first;
/* 今使える区画の番号（畑と田んぼ） */
const activePlots = () => [...Array(plotCount()).keys(), ...(paddyOpen() ? [...Array(PADDY.count).keys()].map(k=>PADDY.first+k) : [])];
const canalDone = () => (S.canal||0) >= CANAL.segments;
/* 次のお世話の材料。水路が通った田んぼは、水が要らない。 */
function careCost(i){ const c = {...CARE_COST[S.plots[i].stage]}; if(isPaddy(i) && canalDone()) delete c.water; return c; }
const stagesOf = p => p.crop==='rice' ? RICE_STAGES : STAGES;
const seasonNow = () => { const m = new Date().getMonth()+1; return m>=3&&m<=5?'spring':m>=6&&m<=8?'summer':m>=9&&m<=11?'autumn':'winter'; };
const timeNow = () => { const h = new Date().getHours(); return h>=5&&h<10?'morning':h>=10&&h<16?'day':h>=16&&h<19?'evening':'night'; };
let preview = {season:null, time:null};
const rich = () => S.view!=='flat';
let yaw = 0, tilt = 0; /* tilt は上から見下ろす角度の増減（度） */
const BASE_YAW = {portrait:-0.46, landscape:-0.5};
const season = () => preview.season || seasonNow();
const timeOfDay = () => preview.time || timeNow();

/* ---------- はじめての設定 ---------- */
const NAME_MAX = 8;
const STARTERS = ['tomato','strawberry','carrot','pumpkin','corn','cabbage'];
/* まだ何も記録していない農園は、最初から作る。記録がある人には名前だけ聞く。 */
const untouched = () => !S.xp && !Object.keys(S.harvest).length && !(S.owned||[]).length && S.roofs.length<2 &&
  Object.values(S.log).every(d => !['done','care','exercises','photos'].some(k=>d[k]?.length) && !d.lesson && !d.memo);

/* ---------- 3D ---------- */
const canvas = $('scene');
let renderer;
try{ renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'}); }
catch(e){ $('fail').hidden = false; return; }
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 1, 260);
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a9a5a, 0.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 0.8); sun.castShadow = true;
sun.shadow.mapSize.setScalar(Math.min(innerWidth,innerHeight)<700 ? 1024 : 2048);
renderer.shadowMap.autoUpdate = false; let tick = 0; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, {left:-19, right:19, top:19, bottom:-19, near:1, far:80});
scene.add(sun, sun.target);

let layoutName, scenery, plotGroups = [], plantGroups = [], basketGroup, notice;
const avatar = new Avatar(); scene.add(avatar.root);
let VW = 1, VH = 1;

const LIGHT = {
  morning:{sun:0xfff0d0, i:0.78, pos:[-16,17,12], hs:0xe4f3ff, hg:0x8fa465, hi:0.68, win:0},
  day:    {sun:0xfff7e6, i:0.82, pos:[-9,24,11],  hs:0xf2f8ff, hg:0x96a86a, hi:0.70, win:0},
  evening:{sun:0xffab62, i:0.85, pos:[17,11,9],   hs:0xffd9c4, hg:0x7d7452, hi:0.58, win:0.55},
  night:  {sun:0x9fb8ff, i:0.38, pos:[10,20,8],   hs:0x8da2df, hg:0x3d4a52, hi:0.55, win:1.1}
};
function applyLight(){
  const t = LIGHT[timeOfDay()];
  sun.color.set(t.sun); sun.intensity = t.i*(rich()?1.18:1); sun.position.set(...t.pos);
  if(rich() && timeOfDay()==='day') sun.position.set(8,19,13);
  hemi.color.set(t.hs); hemi.groundColor.set(t.hg); hemi.intensity = t.hi*(rich()?0.84:1);
  if(rich() && timeOfDay()==='day'){ hemi.color.set(0xd4e8ff); hemi.groundColor.set(0x8a8796); }
  avatar.tint({night:0xaab6dc, evening:0xffe6cc}[timeOfDay()] || 0xffffff);
  if(scenery) scenery.winMat.emissiveIntensity = t.win;
  $('sky').className = timeOfDay();
}
function buildScene(){
  layoutName = innerWidth/innerHeight < 0.95 ? 'portrait' : 'landscape';
  { const L = LAYOUT[layoutName]; L.base = L.base || {flowers:L.flowers, fountain:L.decor.fountain, shop:L.shop};
    L.flowers = rich() && layoutName==='portrait' ? [4.3,0.9] : L.base.flowers;
    L.shop = rich() ? L.base.shop : layoutName==='portrait' ? [0.6,8.8] : [7.6,-4.4];
    L.decor.fountain = rich() && layoutName==='landscape' ? [-10,1.4] : L.base.fountain; }
  if(scenery){ scenery.root.traverse(o=>{ if(o.isMesh){ o.geometry.dispose(); if(o.material.map && o.material.map !== soilTexture()) o.material.map.dispose(); } }); scene.remove(scenery.root); }
  scenery = buildScenery(layoutName, {season:season(), roof:ROOFS[S.roof][0], decor:S.decor, expanded:S.expanded, paddy:paddyOpen(), rich:rich(), groundSize: Math.min(innerWidth,innerHeight)<700?1536:2048});
  scene.add(scenery.root);
  plotGroups.forEach(g=>g&&scene.remove(g)); plotGroups = []; plantGroups = [];
  for(const i of activePlots()){
    const [x,z] = plotPos(layoutName,i), g = isPaddy(i) ? buildPaddy(S.wet[i]===today()) : buildPlot(S.wet[i]===today(), season(), rich());
    g.position.set(x,0,z); scene.add(g); plotGroups[i] = g;
    const hitbox = new THREE.Mesh(isPaddy(i) ? new THREE.BoxGeometry(3,1,2.8) : new THREE.BoxGeometry(2,1,2), new THREE.MeshBasicMaterial({visible:false}));
    hitbox.position.set(0,0.4,0); hitbox.userData.hit = 'plot:'+i; g.add(hitbox);
    refreshPlot(i);
  }
  refreshBasket(); refreshCanal();
  if(!notice){
    const b = new Batch();
    b.box(0xfff7df,0,0,0,0.62,0.44,0.12,0.06); b.rod(0xd9493f,[-0.27,0.18,0.07],[0,-0.02,0.08],0.025); b.rod(0xd9493f,[0,-0.02,0.08],[0.27,0.18,0.07],0.025); b.ball(0xd9493f,0.3,0.24,0.06,0.13,0.13,0.08,{gloss:true});
    notice = b.group(false,false); scene.add(notice);
  }
  const L = LAYOUT[layoutName];
  notice.position.set(L.board[0]+1.15, 2.35, L.board[1]+0.2);
  avatar.rest(); flush();
  avatar.root.position.set(L.avatar[0],0,L.avatar[1]);
  yaw = rich() ? BASE_YAW[layoutName] : 0; avatar.view = yaw; fit = null;
  applyLight(); pan = {x:0,z:0}; zoom = 1;
}
function refreshPlot(i){
  const g = plotGroups[i]; if(!g) return;
  disposeGroup(plantGroups[i]); plantGroups[i] = null;
  const p = S.plots[i];
  g.userData.soil.material.color.set(S.wet[i]===today() ? 0x8d7a70 : 0xffffff);
  if(!p) return;
  const plant = buildPlant(p.crop, p.stage, p.variety);
  plant.position.y = isPaddy(i) ? 0.07 : rich() ? 0.5 : 0.2; plant.scale.setScalar(1.15); g.add(plant); plantGroups[i] = plant;
  if(isPaddy(i) && p.stage===5){ const bird = sparrow(); bird.position.set(i%2?0.9:-0.9, 0.34, 1.28); bird.rotation.y = i*1.7; plant.add(bird); }
}
let canalGroup;
function refreshCanal(){ disposeGroup(canalGroup); canalGroup = buildCanal(layoutName, S.canal||0); scene.add(canalGroup); }
function refreshBasket(){
  disposeGroup(basketGroup); basketGroup = new THREE.Group(); scene.add(basketGroup);
  const [x,z] = LAYOUT[layoutName].basket;
  S.basket.slice(-10).forEach((id,k)=>{
    const v = VARIETIES.find(a=>a.id===id), g = buildProduce(v?v.crop:id, v?v.id:null);
    g.position.set(x-0.42+(k%4)*0.28+(k>=4&&k<7?0.14:0), 0.98+(k>=4?0.2:0)+(k>=7?0.02:0), z-0.18+((k/4)|0)*0.18);
    g.rotation.set(0.2, k*1.9, 0.15*(k%3-1)); basketGroup.add(g);
  });
}

/* ---------- カメラ ---------- */
let pan = {x:0,z:0}, zoom = 1, cam = null, area = 'farm';
const tmpCam = new THREE.PerspectiveCamera(30,1,1,260), pv = new THREE.Vector3();
function freeArea(){
  const sh = $('sheet');
  if(sh.hidden) return {w:VW, h:VH};
  return VW >= 900 ? {w:VW - sh.offsetWidth - 24, h:VH} : {w:VW, h:VH - sh.offsetHeight - $('nav').offsetHeight};
}
function place(c, tx,tz,dist,pitch,turn=0){
  c.position.set(tx + Math.sin(turn)*Math.cos(pitch)*dist, Math.sin(pitch)*dist, tz + Math.cos(turn)*Math.cos(pitch)*dist); c.lookAt(tx,0,tz); c.updateMatrixWorld();
}
/* 斜め視点：主な建物と畑が画面に収まる距離と中心を求める */
let fit = null;
function richFit(pitch){
  const key = layoutName+VW+'x'+VH;
  if(fit?.key===key) return fit;
  const L = LAYOUT[layoutName], [fx,fz] = L.field, P = [];
  const add = (p,h,r=1) => { for(const dx of [-r,r]) P.push([p[0]+dx,0,p[1]], [p[0]+dx,h,p[1]]); };
  add(L.house,4.8,2.3); add(L.board,2.3); add(L.basket,1.2,0.7); add(L.avatar,2.2,0.6); add(L.shop,3.3,1.4);
  for(const dx of [-3.4,3.4]) for(const dz of [-3.2,3.2]) P.push([fx+dx,0.5,fz+dz]);
  if(layoutName==='landscape'){ add(L.deck,0.5,2.2); add(L.flowers,0.6); add(L.shed,2.4); add(L.land,0.6,1.3); }
  const xs = P.map(p=>p[0]), zs = P.map(p=>p[2]), tx = (Math.min(...xs)+Math.max(...xs))/2, tz = (Math.min(...zs)+Math.max(...zs))/2;
  const top = 84, bottom = 118, wide = VW*(layoutName==='portrait'?1.02:0.94);
  let dist = 50, box;
  for(let i=0;i<4;i++){
    tmpCam.aspect = VW/VH; tmpCam.updateProjectionMatrix(); place(tmpCam, tx,tz,dist,pitch,BASE_YAW[layoutName]);
    const q = P.map(p=>{ pv.set(...p).project(tmpCam); return [(pv.x+1)/2*VW, (1-pv.y)/2*VH]; });
    box = {x0:Math.min(...q.map(a=>a[0])), x1:Math.max(...q.map(a=>a[0])), y0:Math.min(...q.map(a=>a[1])), y1:Math.max(...q.map(a=>a[1]))};
    dist *= Math.max((box.x1-box.x0)/wide, (box.y1-box.y0)/(VH-top-bottom));
  }
  return fit = {key, tx, tz, dist, cx:(box.x0+box.x1)/2, cy:(box.y0+box.y1)/2, want:(top+VH-bottom)/2 + (layoutName==='portrait'?-30:0)};
}
function cameraGoal(){
  const L = LAYOUT[layoutName], V = L.view;
  let pitch = (rich() ? (layoutName==='portrait'?35:31) + tilt : V.pitch)*Math.PI/180;
  const T = Math.tan(15*Math.PI/180), asp = VW/VH, free = freeArea();
  const focus = !$('sheet').hidden && (ui.tab==='avatar' || ui.tab==='setup' || (ui.tab==='care' && ui.careId) || ui.tab==='plot');
  if(focus && ui.tab!=='plot' && !(ui.tab==='setup' && ui.step===3)) pitch = 22*Math.PI/180;
  let tx, tz, dist, look, sx, sy;
  if(!focus && area==='paddy' && ui.tab!=='setup'){
    const wide = VW>=900, h = wide ? VH-190 : free.h-200;
    dist = Math.max(9.8*VW/(free.w*asp), 8.6*VH/Math.max(200,h))/(2*T) * zoom;
    pitch = (46+tilt)*Math.PI/180;
    return {tx:PADDY_AT.x+pan.x, tz:PADDY_AT.z+pan.z, dist, pitch, yaw, ox:VW/2 - free.w/2, oy:VH/2 - (wide ? VH/2 : free.h/2+40)};
  }
  if(!focus && rich()){
    const f = richFit(pitch), open = !$('sheet').hidden;
    tmpCam.fov=30; tmpCam.aspect=asp; tmpCam.updateProjectionMatrix();
    return {tx:f.tx+pan.x, tz:f.tz+pan.z, dist:f.dist*zoom, pitch, yaw,
      ox: f.cx - (open ? free.w/2 : VW/2), oy: f.cy - (open && VW<900 ? free.h*0.62 : f.want)};
  }
  if(focus){
    let fx, fz, fy, tall;
    if(ui.tab==='plot' || (ui.tab==='setup' && ui.step===3)){ const [x,z] = plotPos(layoutName, ui.tab==='setup' ? 4 : ui.plot); fx=x; fz=z+0.3; fy=0.8; tall = ui.tab==='plot' && isPaddy(ui.plot) ? 5.6 : 4.6; }
    else { fx = avatar.root.position.x; fz = avatar.root.position.z; fy = 1.15; tall = ui.tab==='care' ? 3.7 : 2.75; }
    dist = tall*(VH/Math.max(180,free.h-70))/(2*T);
    tx = fx; tz = fz; look = [fx,fy,fz]; sx = free.w/2; sy = 60 + (free.h-60)/2;
  } else {
    const overview = 1.0;
    dist = Math.max((V.w/2)/(T*asp), layoutName==='landscape' ? 12.4/(2*T) : 0) * zoom * overview;
    tx = pan.x; tz = V.cz + pan.z; look = [tx,0,L.bounds.back]; sx = VW/2; sy = VH*(layoutName==='portrait'?0.19:0.25) + pan.z*-2;
    if(!$('sheet').hidden){ sx = free.w/2; if(VW<900) sy = 96; }
  }
  tmpCam.fov=30; tmpCam.aspect=asp; tmpCam.updateProjectionMatrix(); place(tmpCam, tx,tz,dist,pitch,yaw);
  pv.set(...look).project(tmpCam);
  return {tx,tz,dist,pitch,yaw, ox:(pv.x+1)/2*VW - sx, oy:(1-pv.y)/2*VH - sy};
}
function updateCamera(dt){
  const g = cameraGoal();
  if(!cam) cam = {...g};
  const k = 1-Math.exp(-dt*9), held = dragging || fling.on;
  for(const key in g) cam[key] += (g[key]-cam[key])*(held && (key==='tx'||key==='tz'||key==='yaw'||key==='pitch') ? 1 : k);
  camera.aspect = VW/VH; camera.setViewOffset(VW,VH,cam.ox,cam.oy,VW,VH); camera.updateProjectionMatrix();
  place(camera, cam.tx,cam.tz,cam.dist,cam.pitch,cam.yaw);
}
function resize(){
  VW = innerWidth; VH = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1, Math.min(VW,VH)<700?1.5:2));
  renderer.setSize(VW,VH,false);
  const want = VW/VH < 0.95 ? 'portrait' : 'landscape';
  if(want !== layoutName){ buildScene(); cam = null; }
}
function screenPos(x,y,z){ pv.set(x,y,z).project(camera); return {x:(pv.x+1)/2*VW, y:(1-pv.y)/2*VH, on:pv.z<1}; }

/* ---------- 触る操作 ---------- */
/* 地図アプリと同じ考え方：指の下にある地面の点が、そのまま指に付いてくる。 */
const ray = new THREE.Raycaster(), ptr = new Map();
let moved = 0, multi = false, dragging = false, gest = null, trail = [], downLabel = null;
const fling = {on:false, x:0, y:0, vx:0, vy:0};
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
/* 今の設定どおりにカメラをすぐ置く（指の操作中は遅らせない） */
function placeCamera(){
  camera.setViewOffset(VW,VH,cam.ox,cam.oy,VW,VH); camera.updateProjectionMatrix();
  place(camera, cam.tx,cam.tz,cam.dist,cam.pitch,cam.yaw);
}
function snap(){ cam = {...cameraGoal()}; placeCamera(); }
/* 画面の点の真下にある地面の位置 */
function groundAt(x,y){
  ray.setFromCamera({x:x/VW*2-1, y:-(y/VH)*2+1}, camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  return d.y < -0.03 ? {x:o.x - d.x*o.y/d.y, z:o.z - d.z*o.y/d.y} : null;
}
/* 画面の真ん中が、農園と田んぼの外へ出ないようにする */
function keepInside(){
  snap();
  const B = LAYOUT[layoutName].bounds, c = groundAt(VW/2, VH/2); if(!c) return;
  pan.x += clamp(c.x, B.x[0], B.x[1]) - c.x; pan.z += clamp(c.z, B.back+4, PADDY_AT.z) - c.z;
}
/* 地面の点 a が画面の (x,y) に来るように景色をずらす */
function pull(a, x, y){
  const b = a && groundAt(x,y); if(!b) return;
  const dx = a.x-b.x, dz = a.z-b.z, k = Math.min(1, 6/(Math.hypot(dx,dz)||1));
  pan.x += dx*k; pan.z += dz*k; keepInside(); snap();
}
function setZoom(z){ zoom = clamp(z, 0.3, 1.5); }
/* 2本の指の、間の距離・角度・中心 */
function pair(){
  const [a,b] = [...ptr.values()];
  return {d:Math.hypot(b.x-a.x,b.y-a.y), a:Math.atan2(b.y-a.y,b.x-a.x), x:(a.x+b.x)/2, y:(a.y+b.y)/2};
}
/* 2本の指を横に並べて一緒に上下させると傾き。それ以外は、拡大縮小・回転・移動。 */
function gestureKind(){
  const [a,b] = [...ptr.values()];
  const ax = a.x-a.sx, ay = a.y-a.sy, bx = b.x-b.sx, by = b.y-b.sy, la = Math.hypot(ax,ay), lb = Math.hypot(bx,by);
  if(Math.min(la,lb)<8 && Math.max(la,lb)<40) return null;
  const level = Math.abs(Math.sin(Math.atan2(b.sy-a.sy, b.sx-a.sx))) < 0.6;
  return level && ay*by>0 && Math.abs(ay)>Math.abs(ax)*1.3 && Math.abs(by)>Math.abs(bx)*1.3 ? 'tilt' : 'map';
}
function down(e){
  fling.on = false;
  if(!ptr.size){ moved = 0; multi = false; trail = []; downLabel = e.target.closest?.('#labels button') || null; }
  ptr.set(e.pointerId,{x:e.clientX, y:e.clientY, sx:e.clientX, sy:e.clientY});
  try{ canvas.setPointerCapture(e.pointerId); }catch(_){}
  if(ptr.size===2){ multi = true; for(const p of ptr.values()){ p.sx = p.x; p.sy = p.y; } gest = {kind:null, turn:0}; }
}
function move(e){
  const p = ptr.get(e.pointerId); if(!p) return;
  const was = ptr.size===2 ? pair() : null, px = p.x, py = p.y;
  p.x = e.clientX; p.y = e.clientY; moved += Math.abs(p.x-px)+Math.abs(p.y-py);
  if(!cam) return;
  const free = $('sheet').hidden;
  if(was){
    const now = pair(); gest.kind = gest.kind || gestureKind(); if(!gest.kind) return;
    dragging = true;
    if(gest.kind==='tilt'){ if(free && rich()){ tilt = clamp(tilt + (now.y-was.y)*0.22, -12, 30); snap(); } return; }
    const anchor = free ? groundAt(was.x, was.y) : null;
    if(was.d>20 && now.d>20) setZoom(zoom*was.d/now.d);
    const turn = Math.atan2(Math.sin(now.a-was.a), Math.cos(now.a-was.a)); gest.turn += turn;
    if(free && rich() && Math.abs(gest.turn)>0.14){ yaw = clamp(yaw+turn, -1.6, 1.6); avatar.view = yaw; }
    snap(); pull(anchor, now.x, now.y);
    return;
  }
  if(multi || !free || moved<6) return;
  if(!dragging){ dragging = true; snap(); }
  pull(groundAt(px,py), p.x, p.y);
  trail.push({t:performance.now(), x:p.x, y:p.y});
  while(trail.length>2 && trail[trail.length-1].t-trail[0].t > 100) trail.shift();
}
function up(e){
  if(!ptr.has(e.pointerId)) return;
  ptr.delete(e.pointerId);
  if(ptr.size) return;
  const lifted = e.type==='pointerup', a = trail[0], b = trail[trail.length-1];
  /* 払うように離したら、そのまま少し滑る */
  if(lifted && !multi && dragging && trail.length>1 && performance.now()-b.t<80){
    const s = Math.max(16, b.t-a.t)/1000;
    Object.assign(fling, {on:true, x:b.x, y:b.y, vx:clamp((b.x-a.x)/s,-1800,1800), vy:clamp((b.y-a.y)/s,-1800,1800)});
  }
  dragging = false;
  if(lifted && !multi && moved<9){
    const id = downLabel?.dataset.go;
    if(id) go({basket:'storage'}[id]||id); else tap(e.clientX,e.clientY);
  }
}
for(const el of [canvas, $('labels')]){ el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); }
for(const el of [canvas, $('labels')]){ el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }
canvas.addEventListener('wheel', e=>{ e.preventDefault(); setZoom(zoom*(1+e.deltaY*0.001)); }, {passive:false});
function tap(x,y){
  if(ui.tab==='setup') return;
  ray.setFromCamera({x:x/VW*2-1, y:-(y/VH)*2+1}, camera);
  if(ray.intersectObject(avatar.root,true).length){ open('avatar'); return; }
  const hits = ray.intersectObjects([...scenery.hits, ...plotGroups.filter(Boolean).flatMap(g=>g.children.filter(c=>c.userData.hit))], false);
  if(hits.length) go(hits[0].object.userData.hit);
  else if(!$('sheet').hidden) close();
}
function go(id){
  if(id.startsWith('plot:')) return open('plot', {plot:+id.slice(5)});
  open({house:'house', flowers:'house', board:'news', shop:'shop', deck:'care', storage:'book', land:'land', paddyland:'paddy', canal:paddyOpen()?'canal':'paddy'}[id]);
}

/* ---------- 演出 ---------- */
function toast(msg){ const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(()=>t.classList.remove('show'), 2600); }
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function dot(x0,y0,x1,y1,color,delay,cls=''){
  if(reduced) return;
  const d = document.createElement('i'); d.className = 'mote '+cls; d.style.background = color; d.style.color = color; $('fx').appendChild(d);
  const mx = (x0+x1)/2 + (Math.random()-0.5)*120, my = Math.min(y0,y1) - 30 - Math.random()*70;
  d.animate([{transform:`translate(${x0}px,${y0}px) scale(.3)`, opacity:0},{transform:`translate(${mx}px,${my}px) scale(1.15)`, opacity:1, offset:.45},{transform:`translate(${x1}px,${y1}px) scale(.45)`, opacity:.9}],
    {duration:850+Math.random()*300, delay, easing:'cubic-bezier(.4,.1,.4,1)', fill:'both'}).onfinish = ()=>d.remove();
}
function reward(rw, fromEl){
  for(const [k,n] of Object.entries(rw)) S.res[k] += n;
  renderHud();
  const r = fromEl ? fromEl.getBoundingClientRect() : {left:VW/2,top:VH/2,width:0,height:0};
  const x0 = r.left+Math.min(r.width/2,40), y0 = r.top+r.height/2;
  const [fx,fz] = LAYOUT[layoutName].field, f = screenPos(fx,0.8,fz);
  let delay = 0;
  for(const [k,n] of Object.entries(rw)){
    const chip = document.querySelector(`[data-res="${k}"]`), c = chip.getBoundingClientRect();
    for(let i=0;i<Math.min(6,n+2);i++){ delay+=45; dot(x0,y0, c.left+12, c.top+c.height/2, RES[k].color, delay, k); }
    for(let i=0;i<4;i++) dot(x0,y0, f.x+(Math.random()-0.5)*90, f.y+(Math.random()-0.5)*60, RES[k].color, delay+i*60, k);
    setTimeout(()=>{ chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); }, 800);
  }
}
const drops = [], dropGeo = new THREE.SphereGeometry(0.05,8,6);
const dropMat = c => new THREE.MeshBasicMaterial({color:c, transparent:true});
function burst(pos, color, n, rise){
  if(reduced) return;
  for(let i=0;i<n;i++){
    const m = new THREE.Mesh(dropGeo, dropMat(color));
    m.position.set(pos.x+(Math.random()-0.5)*1.2, pos.y+Math.random()*(rise?0.5:0.3), pos.z+(Math.random()-0.5)*1.2);
    scene.add(m); drops.push({m, v: rise ? 0.5+Math.random()*0.8 : -0.5-Math.random(), g: rise?0:-4, life: 0.8+Math.random()*0.5, t:-i*0.02});
  }
}
let growing = [], flights = [];
function addXp(n){
  const before = level(); S.xp += n;
  if(level()>before){
    const paddy = before < PADDY.level && paddyOpen();
    toast(paddy ? `農園レベル${level()}になりました。田んぼが使えるようになりました` : `農園レベル${level()}になりました。これからも農園を育てていきましょう`); avatar.anim==='idle' && avatar.play('joy',1.8);
    if(paddy) setTimeout(()=>{ buildScene(); renderAreaBtn(); if(ui.tab==='paddy') close(); else renderSheet(); renderCareBtn(); }, 0);
  }
  save(); renderHud();
}

/* ---------- お世話・植える・収穫 ---------- */
let queue = [], busy = false, current = null;
/* 動きを省いて結果だけ反映する（場面の切り替え時） */
function flush(){ const jobs = [current, ...queue].filter(Boolean); queue = []; busy = false; current = null; jobs.forEach(j=>j.after()); }
const canPay = cost => Object.entries(cost).every(([k,n])=>S.res[k]>=n);
const pay = cost => Object.entries(cost).forEach(([k,n])=>S.res[k]-=n);
const costText = cost => Object.entries(cost).map(([k,n])=>`${RES[k].name}${n}`).join('・');
/* 材料が足りないとき、次にすることを1つだけ選ぶ。今日まだ受け取っていないものから選ぶ */
function nextSource(lack){
  const d = S.log[today()] || {done:[], rewarded:[], care:[]}, list = [];
  const add = (rw, order, item) => {
    const got = Object.keys(lack).filter(k=>rw[k]);
    if(got.length) list.push({...item, order, types:got.length, sum:got.reduce((a,k)=>a+Math.min(rw[k],lack[k]),0), gain:got.map(k=>`${RES[k].name}+${rw[k]}`).join('・')});
  };
  if(lack.coin){
    const ripe = activePlots().find(i=>S.plots[i]?.stage===5);
    if(ripe!==undefined) add({coin:CROPS[S.plots[ripe].crop].coin*(S.plots[ripe].variety?2:1)}, 0, {label:`${cropName(S.plots[ripe])}を収穫する`, attr:`data-harvest="${ripe}"`});
  }
  for(const h of S.habits) if(!d.done.includes(h.id) && !d.rewarded.includes(h.id))
    add(REWARDS[h.kind]||REWARDS.custom, 1, {label:`たぴログで「${esc(h.name)}」をチェックする`, attr:`data-nav="habit" data-find="${h.id}"`});
  if((d.care||[]).length < SELFCARE.length) add(REWARDS.selfcare, 2, {label:'セルフケアを1つやる', attr:'data-nav="care"'});
  if(!d.lesson) add(REWARDS.lesson, 3, {label:'レッスンを受けた日に記録する', attr:'data-nav="habit" data-find="lesson"'});
  /* レッスンは実際に受けた日だけなので、ほかに方法がないときに出す */
  return list.sort((a,b)=>(a.order===3)-(b.order===3) || b.types-a.types || b.sum-a.sum || a.order-b.order)[0];
}
/* 「何がいくつ足りないか」と「次に押すボタン」 */
function nextBox(cost, goal, button){
  const lack = {};
  for(const [k,n] of Object.entries(cost)) if(S.res[k]<n) lack[k] = n-S.res[k];
  const short = Object.keys(lack).length, src = short ? nextSource(lack) : null;
  const rows = Object.entries(cost).map(([k,n])=>`<li class="${lack[k]?'ng':'ok'}">${svg(RICON[k])}<span>${RES[k].name} ${n}</span><em>${lack[k]?`あと${lack[k]}`:'あります'}</em></li>`).join('');
  return `<div class="next"><h3>${short?`${goal}まで、あと ${costText(lack)}`:`${goal}の準備ができています`}</h3>
    ${rows?`<ul>${rows}</ul>`:'<p class="note">材料は要りません。水路の水が入ります。</p>'}
    ${!short ? button : src ? `<p class="do">次にすること</p><button type="button" class="main" ${src.attr}>${src.label}<small>${src.gain}</small></button>`
      : '<p class="do">今日もらえる分は受け取り済みです。明日また記録すると増えます。</p>'}</div>`;
}
const cropName = p => { const v = VARIETIES.find(x=>x.id===p.variety); return v ? v.name : CROPS[p.crop].name; };
function act(i, anim, secs, after, pos){
  queue.push({i,anim,secs,after,pos}); pump();
}
function dig(){
  const n = S.canal||0;
  if(!paddyOpen() || n>=CANAL.segments || !canPay(CANAL.cost)) return;
  pay(CANAL.cost); S.canal = n+1; save(); renderHud(); close(); goArea(n>=2?'paddy':'farm');
  const pts = canalPoints(layoutName), [x,z] = canalAt(pts, canalLength(pts)*(n+0.5)/CANAL.segments);
  act(null, 'dig', 2.6, ()=>{
    refreshCanal(); renderAreaBtn(); burst({x,y:0.4,z}, canalDone()?0x6cc4ff:0xb98a5a, 40, true); addXp(8); renderCareBtn(); renderSheet();
    toast(canalDone() ? '水路がつながりました。稲の水やりに水が要らなくなります' : `水路を掘りました（${S.canal} / ${CANAL.segments}区間）`);
  }, [x-0.35, z-1.05]);
}
function pump(){
  if(busy || !queue.length) return;
  busy = true;
  const job = current = queue.shift(), [x,z] = job.pos || plotPos(layoutName, job.i);
  const at = avatar.root.position;
  if(Math.hypot(at.x-x, at.z-z) > 7) at.set(x+1.6, 0, z+1.9); /* 遠いときは近くまで移してから歩く */
  avatar.walkTo(x+0.35, z+1.25, ()=>{
    avatar.facing = Math.PI + 0.35;
    if(job.anim==='water') setTimeout(()=>burst({x,y:1.3,z}, 0x6cc4ff, 34, false), 250);
    avatar.play(job.anim, job.secs, ()=>{ current = null; job.after(); busy = false; if(queue.length) pump(); });
  });
}
function care(i){
  const p = S.plots[i]; if(!p || p.stage>=5) return false;
  const cost = careCost(i); if(!canPay(cost)) return false;
  pay(cost); p.stage++; if(cost.water) S.wet[i] = today(); save(); renderHud();
  act(i, cost.water?'water':'sow', 1.9, ()=>{
    refreshPlot(i); if(plantGroups[i]){ plantGroups[i].scale.setScalar(0.86); growing.push({g:plantGroups[i], t:0}); }
    const [x,z] = plotPos(layoutName,i); burst({x,y:0.5,z}, 0xfff3a0, 22, true);
    addXp(4); renderSheet(); renderCareBtn();
    if(p.stage===5) toast(isPaddy(i) ? '稲が実りました。稲刈りができます' : `${cropName(p)}が収穫できるようになりました`);
  });
  return true;
}
function plant(i, crop, variety){
  if(S.plots[i] || !canPay(PLANT_COST)) return;
  pay(PLANT_COST); S.plots[i] = {crop, variety, stage:0}; save(); renderHud(); close();
  act(i,'sow',1.8, ()=>{ refreshPlot(i); addXp(3); renderCareBtn(); toast(crop==='rice' ? '田植えをしました' : `${cropName(S.plots[i]||{crop,variety})}の種をまきました`); });
}
function harvest(i){
  const p = S.plots[i]; if(!p || p.stage<5) return;
  const id = p.variety || p.crop, coin = CROPS[p.crop].coin * (p.variety?2:1), name = cropName(p);
  S.plots[i] = null; S.harvest[id] = (S.harvest[id]||0)+1; S.basket = [...S.basket, id].slice(-10); S.res.coin += coin; save();
  act(i,'harvest',2.3, ()=>{
    refreshPlot(i);
    const [x,z] = plotPos(layoutName,i), [bx,bz] = LAYOUT[layoutName].basket;
    for(let k=0;k<3;k++){ const m = buildProduce(p.crop,p.variety); scene.add(m); flights.push({m, t:-k*0.18, from:new THREE.Vector3(x,1.2,z), to:new THREE.Vector3(bx+(k-1)*0.2,1.05,bz)}); }
    addXp(15); renderHud(); renderCareBtn(); toast(`${name}を収穫しました。コイン${coin}`);
  });
}
function careAll(){
  let n = 0, short = false;
  for(const i of activePlots()){ const p = S.plots[i]; if(!p) continue; if(p.stage===5){ harvest(i); n++; } else if(care(i)) n++; else short = true; }
  if(!n) toast(short ? '材料が足りません。習慣やセルフケアで増やせます' : 'いまお世話できる畑はありません');
  renderCareBtn();
}
function renderViewBtn(){ $('viewbtn').textContent = rich() ? '前の見え方を見る' : '立体の見え方にする'; }
function renderAreaBtn(){ $('areabtn').textContent = area==='paddy' ? '農園へもどる' : '田んぼへ'; $('canalbtn').hidden = !(area==='paddy' && paddyOpen()); $('canalbtn').textContent = canalDone() ? '水路を見る' : '水路を掘る'; }
function goArea(a){ area = a; pan = {x:0,z:0}; zoom = 1; renderAreaBtn(); }
function renderCareBtn(){
  const b = $('carebtn'), list = activePlots().map(i=>S.plots[i]).filter(Boolean);
  const ripe = list.filter(p=>p.stage===5).length, ready = activePlots().filter(i=>S.plots[i] && S.plots[i].stage<5 && canPay(careCost(i))).length;
  b.hidden = !$('sheet').hidden || !(ripe||ready);
  b.textContent = ripe ? (ready?`お世話と収穫（収穫${ripe}）`:`収穫する（${ripe}）`) : `まとめてお世話する（${ready}）`;
}

/* ---------- 習慣と目標 ---------- */
function weekDates(){ const d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate()-((d.getDay()+6)%7)); return [...Array(7)].map((_,i)=>{ const x = new Date(d); x.setDate(d.getDate()+i); return ymd(x); }); }
const goodDay = k => (S.log[k]?.done.length||0) >= Math.min(GOALS.perDay, S.habits.length||1);
const weekDays = () => weekDates().filter(goodDay).length;
const monthDays = () => Object.keys(S.log).filter(k=>k.startsWith(today().slice(0,7)) && goodDay(k)).length;
function checkGoals(){
  const wk = 'w'+weekDates()[0], mo = 'm'+today().slice(0,7);
  if(weekDays()>=GOALS.weekDays && !S.claimed.includes(wk)){
    S.claimed.push(wk);
    const next = VARIETIES.find(v=>v.rare && !S.varieties.includes(v.id));
    if(next){ S.varieties.push(next.id); S.res.seed += 2; toast(`週の目標達成。新しい品種「${next.name}」と種2`); }
    else { S.res.coin += 100; toast('週の目標達成。コイン100'); }
  }
  if(monthDays()>=GOALS.monthDays && !S.claimed.includes(mo)){
    S.claimed.push(mo);
    if(!S.expanded){ S.expanded = true; buildScene(); toast('月の目標達成。畑が広がりました'); }
    else { S.res.coin += 300; toast('月の目標達成。コイン300'); }
  }
  save(); renderHud();
}
function toggleHabit(id, el){
  const h = S.habits.find(x=>x.id===id), d = day();
  if(!h) return;
  if(d.done.includes(id)) d.done = d.done.filter(x=>x!==id);
  else {
    d.done.push(id);
    if(!d.rewarded.includes(id)){ d.rewarded.push(id); reward(REWARDS[h.kind]||REWARDS.custom, el); addXp(5); }
    checkGoals();
  }
  save(); renderSheet(); renderCareBtn();
}
function lesson(el){
  const d = day(); if(d.lesson) return;
  d.lesson = true; reward(REWARDS.lesson, el); addXp(20); save(); renderSheet(); toast('レッスンおつかれさまでした。種とコインが届きました');
}
/* 次に「完了」で実際にもらえる数。その日の1回目は、たぴログの「セルフケア」の分も足される */
function careGain(){
  const d = S.log[today()], h = S.habits.find(x=>x.kind==='care'), gain = {...REWARDS.selfcare};
  if(h && !d?.done.includes(h.id) && !d?.rewarded.includes(h.id)) for(const [k,n] of Object.entries(REWARDS.care)) gain[k] = (gain[k]||0)+n;
  return gain;
}
function finishCare(el){
  const c = SELFCARE.find(x=>x.id===ui.careId), d = day(); stopPractice();
  if(d.care.includes(c.id)){ toast('この種目は今日の報酬を受け取り済みです'); }
  else {
    const got = careGain();
    d.care.push(c.id); reward(REWARDS.selfcare, el); addXp(8);
    const h = S.habits.find(x=>x.kind==='care');
    if(h && !d.done.includes(h.id)) toggleHabit(h.id, el);
    toast(`セルフケア完了。${Object.entries(got).map(([k,n])=>RES[k].name+n).join('・')}が届きました`);
  }
  save(); avatar.play('joy',1.8); renderSheet();
}

/* ---------- 画面 ---------- */
const ui = {date:null, month:null, draft:{type:'ピラティス', name:'', min:''}, tab:'farm', plot:0, cat:'すべて', careId:null, newsId:null, editing:false, delId:null};
let practice = null;
function stopPractice(){ clearInterval(practice?.h); practice = null; if(!busy) avatar.rest(); }
const ICON = {
  farm:'<path d="M5 15.5 16 6l11 9.5" fill="none" stroke="#7a4d28" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 15v11h16V15l-8-6.5z" fill="#fff3d6"/><rect x="13" y="18" width="6" height="8" rx="2" fill="#5f9d8f"/><path d="M26 27c0-4 2-6 5-6 0 4-2 6-5 6z" fill="#6aa83f"/>',
  news:'<rect x="6" y="11" width="3" height="18" rx="1.5" fill="#7a4d28"/><rect x="23" y="11" width="3" height="18" rx="1.5" fill="#7a4d28"/><rect x="3" y="7" width="26" height="16" rx="3" fill="#c48a51"/><rect x="6.5" y="10" width="9" height="10" rx="1.2" fill="#fffaee" transform="rotate(-4 11 15)"/><rect x="17" y="11" width="9" height="8" rx="1.2" fill="#ffe7a3" transform="rotate(5 21 15)"/><circle cx="11" cy="10.5" r="1.6" fill="#d9493f"/><circle cx="22" cy="11.5" r="1.6" fill="#d9493f"/>',
  care:'<ellipse cx="16" cy="26" rx="13" ry="4" fill="#6fae9c"/><circle cx="16" cy="8.5" r="4.2" fill="#f0c29c"/><path d="M11.800 8a4.200 4.200 0 0 1 8.400 0c-3 0-5-1-6-2.500-.6 1.400-1.4 2.200-2.400 2.500z" fill="#6b432b"/><path d="M16 14v7" stroke="#d9735b" stroke-width="6" stroke-linecap="round"/><path d="M15 15 7 10M17 15l8-5" stroke="#d9735b" stroke-width="3" stroke-linecap="round"/><path d="M8 25c4-1 5-3 8-3s4 2 8 3" fill="none" stroke="#44546f" stroke-width="3.6" stroke-linecap="round"/>',
  habit:'<path d="M7 18h18l-2.500 10a2 2 0 0 1-2 1.500h-9a2 2 0 0 1-2-1.500z" fill="#c4714c"/><rect x="5.500" y="15.500" width="21" height="5" rx="2" fill="#d9855c"/><path d="M16 16V8" stroke="#5f8a2e" stroke-width="2.600" stroke-linecap="round"/><path d="M16 11C9 11 7 7 7 4c6 0 9 2 9 7z" fill="#6aa83f"/><path d="M16 10c0-5 4-7 9-7 0 4-3 7-9 7z" fill="#8cc447"/><path d="m12 24 3 3 5.500-5.500" fill="none" stroke="#fff8e8" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
  avatar:'<circle cx="16" cy="18" r="10" fill="#f6cba6"/><path d="M6 19c-2-11 5-14 10-14s12 3 10 14c-2-1-2-4-3-6-3 2-9 2-12 0-2 2-3 5-5 6z" fill="#6b432b"/><circle cx="12.500" cy="19.500" r="1.700" fill="#3a2a24"/><circle cx="19.500" cy="19.500" r="1.700" fill="#3a2a24"/><path d="M13 23.500q3 2.500 6 0" fill="none" stroke="#b04a44" stroke-width="1.600" stroke-linecap="round"/><ellipse cx="16" cy="7.500" rx="12" ry="3" fill="#e8c479"/><path d="M10 7c0-6 12-6 12 0z" fill="#edcd85"/><path d="M10.500 6.200h11" stroke="#c25a46" stroke-width="1.800"/>'
};
const RICON = {
  seed:'<path d="M12 3c5 3 7 7 7 11a7 7 0 0 1-14 0c0-4 2-8 7-11z" fill="#c98a3d"/><path d="M12 7c2 3 3 6 1 11" fill="none" stroke="#f4cf8e" stroke-width="2" stroke-linecap="round"/>',
  coin:'<circle cx="12" cy="12" r="10" fill="#d99a12"/><circle cx="12" cy="11" r="8.500" fill="#f6c933"/><path d="M12 6.500c3 2 3 7 0 10-3-3-3-8 0-10z" fill="#c98f0d"/>',
  water:'<path d="M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z" fill="#3f9be0"/><ellipse cx="9" cy="14" rx="2" ry="3" fill="#b9e2ff"/>',
  sun:'<g stroke="#f08a1d" stroke-width="2.400" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></g><circle cx="12" cy="12" r="5.500" fill="#ffc02e"/>',
  fert:'<path d="M7 7h10l3 12a2 2 0 0 1-2 3H6a2 2 0 0 1-2-3z" fill="#b98a55"/><path d="M8 3h8l-1 4H9z" fill="#8a6a3f"/><path d="M12 18c-4 0-4-4-4-6 4 0 4 3 4 6zm0 0c4 0 4-4 4-6-4 0-4 3-4 6z" fill="#4f8a34"/>',
  soil:'<path d="M2 20c1-6 5-8 10-8s9 2 10 8z" fill="#8a5a36"/><path d="M12 13V7" stroke="#4f8a34" stroke-width="2.200"/><path d="M12 9C7 9 6 6 6 4c4 0 6 1 6 5zm0-1c0-3 2-5 6-5 0 3-2 5-6 5z" fill="#6f9e3a"/>'
};
const svg = (d,s=24) => `<svg viewBox="0 0 ${s} ${s}" aria-hidden="true">${d}</svg>`;
const NAV = [['farm','農園'],['news','今週の配信'],['care','セルフケア'],['habit','たぴログ'],['avatar','アバター']];
const unread = () => DELIVERY.items.filter(i=>!S.read.includes(i.id)).length;
function renderNav(){
  const active = ['plot','house','book','land','paddy','canal','points','shop'].includes(ui.tab) ? 'farm' : ui.tab;
  $('nav').innerHTML = NAV.map(([id,n])=>`<button type="button" data-nav="${id}" ${active===id?'aria-current="page"':''}>${svg(ICON[id],32)}<span>${n}</span>${id==='news'&&unread()?`<b>${unread()}</b>`:''}</button>`).join('');
}
function renderName(){ const el = $('farmname'); el.hidden = !S.name; el.textContent = S.name ? `${S.name}の農園${S.trial?'（おためし）':''}` : ''; }
function renderHud(){
  const h = $('hud'), xp = S.xp%60;
  if(!h.firstChild) h.innerHTML = `<button type="button" class="lv" data-nav="house"></button><button type="button" class="res" data-nav="points" aria-label="ポイントの見方を開く">${Object.keys(RES).map(k=>`<span data-res="${k}" title="${RES[k].name}">${svg(RICON[k])}<small>${RES[k].name}</small><b></b></span>`).join('')}</button>`;
  h.querySelector('.lv').innerHTML = `<span>Lv</span><b>${level()}</b><i style="--p:${xp/60}"></i>`;
  h.querySelector('.lv').setAttribute('aria-label', `農園レベル${level()}。家と飾りを開く`);
  for(const k in RES) h.querySelector(`[data-res="${k}"] b`).textContent = S.res[k];
}
function open(tab, extra={}){
  if(ui.tab==='setup') return;
  if(practice) stopPractice();
  if(tab==='farm') return close();
  Object.assign(ui, {tab, careId:null, newsId:null, editing:false, delId:null, date:null, month:null}, extra);
  $('sheet').hidden = false; $('sheetbody').scrollTop = 0; document.body.dataset.tab = tab;
  if(tab==='avatar' && !busy){ avatar.rest(); }
  renderSheet(); renderNav(); renderCareBtn();
}
function close(){
  if(ui.tab==='setup') return;
  if(practice) stopPractice();
  ui.tab='farm'; $('sheet').hidden = true; delete document.body.dataset.tab; renderNav(); renderCareBtn();
}

/* ---------- おためしモード（持ち主だけ） ---------- */
/* 本物の農園は別の場所に保管し、終了すると戻す。たぴログの記録と習慣は、おためし中のものも残す。 */
const REAL_KEY = KEY+'-real';
const isOwner = () => /^(むかい|向|mukai)/i.test(S.name||'');
function toggleTrial(){
  flush();
  if(!S.trial){
    try{ localStorage.setItem(REAL_KEY, JSON.stringify(S)); }catch(_){ return toast('この環境では本物の農園を保管できないため、始められません'); }
    S = {...S, trial:true, xp:Math.max(S.xp,540), expanded:true, res:Object.fromEntries(Object.keys(RES).map(k=>[k,999]))};
  } else {
    const real = JSON.parse(localStorage.getItem(REAL_KEY)||'null'); if(!real) return toast('保管した農園が見つかりません');
    S = {...real, log:S.log, habits:S.habits, avatar:S.avatar, name:S.name, read:S.read, view:S.view};
  }
  save(); close(); goArea('farm'); buildScene(); renderHud(); renderName(); renderCareBtn();
  toast(S.trial ? 'おためしモードを始めました。本物の農園は保管してあります' : '本物の農園に戻りました');
}

/* ---------- はじめての設定の画面 ---------- */
function startSetup(full){
  if(practice) stopPractice();
  Object.assign(ui, {tab:'setup', step:1, full, nameText:S.name||'', crop:null});
  if(full){ S.plots = S.plots.map(()=>null); plantGroups.forEach((_,i)=>refreshPlot(i)); }
  $('sheet').hidden = false; $('sheetbody').scrollTop = 0; document.body.dataset.tab = 'setup';
  setupStep(1);
}
function setupStep(n){
  ui.step = n; document.body.dataset.step = n; $('sheetbody').scrollTop = 0;
  avatar.rest(); renderSheet(); renderCareBtn();
}
function finishSetup(){
  if(ui.full && !ui.crop) return;
  S.name = ui.nameText.trim().slice(0,NAME_MAX);
  save(); renderName();
  const full = ui.full; ui.tab = 'farm'; delete document.body.dataset.step; close();
  if(full){ avatar.play('joy',1.8); toast(`${S.name}の農園ができました`); }
}
function setupView(){
  const head = ui.full ? `<p class="stepno">${ui.step} / 3</p>` : '';
  if(ui.step===1) return [ui.full?'自分の農園を作ろう':'ニックネーム', `${head}<form id="nameform"><label for="nick">ニックネーム（${NAME_MAX}文字まで）</label>
    <input id="nick" maxlength="${NAME_MAX}" autocomplete="off" enterkeyhint="done" value="${esc(ui.nameText)}" placeholder="例：はな">
    <button type="submit" class="main" ${ui.nameText.trim()?'':'disabled'}>${ui.full?'次へ':'この名前にする'}</button></form>`];
  if(ui.step===2) return ['アバターを選ぼう', `${head}${wardrobeHtml()}<div class="pair"><button type="button" class="sub" data-step="1">戻る</button><button type="button" class="main" data-step="3">次へ</button></div>`];
  return ['最初の野菜を選ぼう', `${head}<div class="opts">${STARTERS.map(c=>`<button type="button" data-starter="${c}" aria-pressed="${ui.crop===c}">${CROPS[c].name}</button>`).join('')}</div>
    <div class="pair"><button type="button" class="sub" data-step="2">戻る</button><button type="button" class="main" data-begin ${ui.crop?'':'disabled'}>農園をはじめる</button></div>`];
}
function wardrobeHtml(){
  return `<div class="opts ages">${[['adult','大人'],['child','子ども']].map(([v,n])=>`<button type="button" data-age="${v}" aria-pressed="${S.avatar.age===v}">${n}</button>`).join('')}</div>
    <div class="presets">${FIGURE_NAMES.map((n,i)=>`<button type="button" data-preset="${i}" aria-pressed="${S.avatar.figure===i}"><img src="${figureSrc(i, S.avatar.age==='child')}" alt=""><span>${n}</span></button>`).join('')}</div>`;
}

/* ---------- たぴログの画面 ---------- */
const WEEKDAY = '日月火水木金土';
const toDate = k => new Date(k+'T12:00:00');
const jp = k => { const x = toDate(k); return `${x.getMonth()+1}月${x.getDate()}日（${WEEKDAY[x.getDay()]}）`; };
const logKey = () => ui.date && ui.date<today() ? ui.date : today();
const monthOf = () => { const x = ui.month ? toDate(ui.month+'-01') : new Date(); return [x.getFullYear(), x.getMonth()]; };
const ym = (y,m) => `${y}-${String(m+1).padStart(2,'0')}`;
function monthHead(){
  const [y,m] = monthOf();
  return `<div class="pager"><button type="button" data-month="-1" aria-label="前の月">‹</button><b>${y}年${m+1}月</b><button type="button" data-month="1" aria-label="次の月" ${ym(y,m)>=today().slice(0,7)?'disabled':''}>›</button></div>`;
}
const LOGVIEW = {
  day(key, d, isToday){
    const rw = h => Object.entries(REWARDS[h.kind]||REWARDS.custom).map(([k,n])=>`${RES[k].name}${n}`).join(' ');
    const head = `<div class="pager"><button type="button" data-day="-1" aria-label="前の日">‹</button><b>${jp(key)}${isToday?' きょう':''}</b><button type="button" data-day="1" aria-label="次の日" ${isToday?'disabled':''}>›</button></div>`;
    if(isToday && ui.editing) return head + `<div class="row"><h3>習慣の項目</h3><button type="button" class="back" data-edit>編集を終える</button></div><ul class="edit">${S.habits.map(h=>`<li><input id="hn-${h.id}" data-rename="${h.id}" value="${esc(h.name)}" maxlength="24" aria-label="習慣の名前"><button type="button" data-del="${h.id}">${ui.delId===h.id?'本当に削除':'削除'}</button></li>`).join('')}</ul>
      <form id="addform"><input id="newhabit" maxlength="24" placeholder="新しい習慣の名前" aria-label="新しい習慣の名前"><button type="submit">追加</button></form>`;
    const habits = isToday
      ? `<div class="row"><h3>習慣　${d.done.filter(id=>S.habits.some(h=>h.id===id)).length} / ${S.habits.length}</h3><button type="button" class="back" data-edit>項目を編集</button></div>
        <ul class="habits">${S.habits.map(h=>{ const on = d.done.includes(h.id); return `<li><button type="button" role="checkbox" aria-checked="${on}" data-habit="${h.id}"><i></i><span>${esc(h.name)}<small>${esc(h.hint||'自分で決めた習慣')}</small></span><em>${d.rewarded.includes(h.id)?'受け取り済み':rw(h)}</em></button></li>`; }).join('') || '<li class="empty">項目がありません。「項目を編集」から追加してください。</li>'}</ul>
        <button type="button" class="lesson" data-lesson ${d.lesson?'disabled':''}>${d.lesson?'今日のレッスンは記録済み':'ピラティスレッスンを受けた'}<small>${d.lesson?'おつかれさまでした':'種4・コイン30'}</small></button>`
      : `<h3>習慣</h3><p class="empty">${S.habits.filter(h=>d.done.includes(h.id)).map(h=>esc(h.name)).join('、') || 'この日のチェックはありません。'}</p>`;
    const list = (d.exercises||[]).map((x,i)=>`<li><span>${esc(x.name)}<small>${x.min?x.min+'分':'時間の記録なし'}</small></span><button type="button" data-exdel="${i}">${ui.delId==='ex'+i?'本当に削除':'削除'}</button></li>`).join('');
    const f = ui.draft;
    return head + `
      <h3>やった運動</h3>
      ${list?`<ul class="exlist">${list}</ul>`:''}
      <form id="exform">
        <select id="extype" aria-label="運動の種類">${EXERCISES.map(t=>`<option ${f.type===t?'selected':''}>${t}</option>`).join('')}</select>
        <input id="exmin" type="number" inputmode="numeric" min="1" max="600" placeholder="分" aria-label="時間（分）" value="${esc(f.min)}">
        <input id="exname" maxlength="30" placeholder="内容（例：ロールダウン、スクワット）" aria-label="内容" value="${esc(f.name)}">
        <button type="submit">記録する</button>
      </form>
      <h3>写真</h3>
      <div class="photos">${(d.photos||[]).map(id=>`<button type="button" data-photo="${id}" aria-label="写真を大きく見る"><img data-pid="${id}" alt="${jp(key)}の写真"></button>`).join('')}
        ${(d.photos||[]).length<4?'<label class="addphoto"><input id="photo" type="file" accept="image/*" multiple><span>写真を追加</span></label>':''}</div>
      <p class="note">1日4枚まで。写真はこの端末の中だけに保存され、スタジオには送られません。${Photos.persistent?'':'この環境では、閉じると写真が消えます。'}</p>
      ` + habits + `
      <label class="memo">ひとことメモ<textarea id="memo" placeholder="例：朝のロールダウンが楽になった">${esc(d.memo||'')}</textarea></label>`;
  },
  cal(){
    const [y,m] = monthOf(), total = new Date(y,m+1,0).getDate(), lead = (new Date(y,m,1).getDay()+6)%7;
    let cells = '<i></i>'.repeat(lead);
    for(let n=1;n<=total;n++){
      const k = `${ym(y,m)}-${String(n).padStart(2,'0')}`, e = S.log[k], count = axesOfDay(e, S.habits).size;
      const ex = e?.exercises?.length||e?.lesson, ph = e?.photos?.[0];
      cells += `<button type="button" data-pick="${k}" class="${count>=3?'good':count?'some':''} ${k===today()?'today':''}" ${k>today()?'disabled':''} aria-label="${m+1}月${n}日 ${count}項目${ex?' 運動あり':''}${ph?' 写真あり':''}">
        ${ph?`<img data-pid="${ph}" alt="">`:''}<b>${n}</b>${ex?'<u></u>':''}<small>${count||''}</small></button>`;
    }
    return monthHead() + `<div class="cal"><span>月</span><span>火</span><span>水</span><span>木</span><span>金</span><span>土</span><span>日</span>${cells}</div>
      <p class="legend"><i class="good"></i>3項目以上<i class="some"></i>1〜2項目<u></u>運動の記録</p><p class="note">日付を押すと、下にその日の記録が出ます。</p>`;
  },
  month(){
    const [y,m] = monthOf(), st = monthStats(S.log, S.habits, y, m), w = weekDays(), md = monthDays();
    return `<h3 class="sec">${y}年${m+1}月のログ</h3>` + radarSVG(st) + `
      <p class="note center">外側の六角形が「毎日できた」（${st.elapsed}日分）です。</p>
      <dl class="totals"><div><dt>記録した日</dt><dd>${st.active}<small>日</small></dd></div><div><dt>運動の時間</dt><dd>${st.minutes}<small>分</small></dd></div><div><dt>運動の記録</dt><dd>${st.exercises}<small>回</small></dd></div><div><dt>写真</dt><dd>${st.photos}<small>枚</small></dd></div></dl>
      ${ym(y,m)===today().slice(0,7)?`<div class="goal"><span>今週、1日${GOALS.perDay}つ以上の日　${w} / ${GOALS.weekDays}日で新しい品種</span><i style="--p:${Math.min(1,w/GOALS.weekDays)}"></i></div>
      <div class="goal"><span>今月　${md} / ${GOALS.monthDays}日で${S.expanded?'コイン300':'畑が広がる'}</span><i style="--p:${Math.min(1,md/GOALS.monthDays)}"></i></div>`:''}`;
  }
};
function loadPhotos(){
  $('sheetbody').querySelectorAll('img[data-pid]').forEach(async img=>{ const data = await Photos.get(img.dataset.pid); if(data) img.src = data; else img.remove(); });
}
async function addPhotos(files){
  const key = logKey(), d = day(key); d.photos = d.photos||[];
  const room = 4 - d.photos.length;
  for(const file of [...files].slice(0, room)){
    try{
      const data = await shrinkPhoto(file), id = 'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
      await Photos.put(id, data); d.photos.push(id);
    }catch(_){ toast('この写真は読み込めませんでした。別の写真を選んでください'); }
  }
  if(files.length>room) toast('写真は1日4枚までです');
  save(); renderSheet();
}
function showPhoto(id){
  const box = document.createElement('div'); box.id = 'viewer';
  box.innerHTML = `<img alt="記録した写真"><div><button type="button" data-viewclose>閉じる</button><button type="button" data-viewdel="${id}">この写真を削除</button></div>`;
  document.body.appendChild(box); Photos.get(id).then(data=>{ box.querySelector('img').src = data||''; });
}
function addExercise(el){
  const f = ui.draft, key = logKey(), d = day(key);
  const min = Math.max(0, Math.min(600, Math.round(+f.min)||0));
  const name = f.name.trim() ? (f.type==='その他' ? f.name.trim() : `${f.type}：${f.name.trim()}`) : f.type;
  d.exercises = [...(d.exercises||[]), {type:f.type, name, min}];
  ui.draft = {type:f.type, name:'', min:''}; save();
  toast('運動を記録しました');
  /* きょうの分は、対応する習慣にもチェックが付いて報酬が届く */
  const h = key===today() && S.habits.find(x=>x.kind===(f.type==='ウォーキング'?'walk':'move'));
  if(h && !d.done.includes(h.id)) toggleHabit(h.id, el); else renderSheet();
}

/* ポイントの見方：数は data.js の決まりから作るので、数を変えればここも変わる */
const chips = o => Object.entries(o).map(([k,n])=>`<span class="pt">${svg(RICON[k])}${RES[k].name}<b>${n}</b></span>`).join('');
function pointGuide(){
  const row = (what, got, sub='') => `<li><span>${what}${sub?`<small>${sub}</small>`:''}</span><div>${got}</div></li>`;
  const text = t => `<span class="pt">${t}</span>`;
  const grow = {}; CARE_COST.forEach(c=>Object.entries(c).forEach(([k,n])=>grow[k]=(grow[k]||0)+n));
  const coins = Object.values(CROPS).map(c=>c.coin);
  return `<h3>たぴログでチェックする</h3><ul class="points">${DEFAULT_HABITS.map(h=>row(h.name, chips(REWARDS[h.kind]))).join('')}${row('自分で足した習慣', chips(REWARDS.custom))}</ul>
    <h3>ほかにもらえる場面</h3><ul class="points">
      ${row('レッスンに参加', chips(REWARDS.lesson))}
      ${row('セルフケアの画面で「完了」', chips(REWARDS.selfcare), `1種目ごと。その日の1回目は「セルフケア」のチェックも付いて、水${REWARDS.care.water}が増えます`)}
      ${row('週の目標', chips({seed:2})+text('新しい品種'), `${GOALS.perDay}つ以上チェックした日が${GOALS.weekDays}日。品種がそろった後はコイン100`)}
      ${row('月の目標', text('畑が広がる'), `同じ日が${GOALS.monthDays}日。広げた後はコイン300`)}
      ${row(`農園レベル${PADDY.level}`, text('田んぼが開く'), 'お米を育てて収穫できます')}
      ${row('水路を1区間掘る', chips({})+text(costText(CANAL.cost)+'を使う'), `${CANAL.segments}区間つながると、稲の水やりに水が不要`)}
    </ul>
    <h3>使い道</h3><ul class="points">
      ${row('野菜を植える', chips(PLANT_COST))}
      ${row('収穫まで育てる', chips(grow), '5回のお世話の合計')}
      ${row('収穫する', text(`コイン${Math.min(...coins)}〜${Math.max(...coins)}がもらえる`))}
      ${row('屋根の色・庭の飾り', text('ショップでコインと交換'))}
    </ul>`;
}

const VIEWS = {
  points(){ return ['ポイントの見方', pointGuide()]; },
  shop(){
    const has = d => S.decor.includes(d.id)||S.owned?.includes(d.id);
    const tag = cost => `<span class="pt">${svg(RICON.coin)}<b>${cost}</b></span>`;
    return ['ショップ', `<p class="gain">持っているコイン ${chips({coin:S.res.coin})}</p>
      <h3>庭の飾り</h3><ul class="list">${DECOR.map(d=>`<li><button type="button" data-decor="${d.id}" ${has(d)||S.res.coin>=d.cost?'':'disabled'}><span>${d.name}<small>${S.decor.includes(d.id)?'置いてあります（押すとしまう）':has(d)?'持っています（押すと置く）':S.res.coin>=d.cost?'押すと交換して庭に置きます':`あとコイン${d.cost-S.res.coin}`}</small></span>${has(d)?'<em class="ok">交換済み</em>':tag(d.cost)}</button></li>`).join('')}</ul>
      <h3>屋根の色</h3><ul class="list">${ROOFS.map(([c,n,cost],i)=>{ const own = S.roofs.includes(i); return `<li><button type="button" data-roof="${i}" ${own||S.res.coin>=cost?'':'disabled'}><i class="swatch" style="background:${hex(c)}"></i><span>${n}<small>${S.roof===i?'いまの屋根です':own?'持っています（押すと塗る）':S.res.coin>=cost?'押すと交換して塗ります':`あとコイン${cost-S.res.coin}`}</small></span>${own?'<em class="ok">交換済み</em>':tag(cost)}</button></li>`; }).join('')}</ul>`];
  },
  plot(){
    const i = ui.plot, p = S.plots[i];
    if(!p){
      const list = isPaddy(i) ? [{crop:'rice', variety:null, name:'お米'}] : [...Object.keys(CROPS).filter(c=>c!=='rice').map(c=>({crop:c, variety:null, name:CROPS[c].name})),
        ...VARIETIES.filter(v=>v.season ? v.season===season() : S.varieties.includes(v.id)).map(v=>({crop:v.crop, variety:v.id, name:v.name, tag:v.season?'季節限定':'希少'}))];
      const ok = canPay(PLANT_COST);
      return [isPaddy(i)?'田植えをする':'種をまく', `${ok?`<p class="note">育てるものを選んでください。${costText(PLANT_COST)}を使います。</p>`:nextBox(PLANT_COST, isPaddy(i)?'田植え':'種まき', '')}
        <div class="crops">${list.map(c=>`<button type="button" data-plant="${c.crop}" data-variety="${c.variety||''}" ${ok?'':'disabled'}><i style="background:${hex(c.variety?VARIETIES.find(v=>v.id===c.variety).color:{tomato:0xe8432a,carrot:0xf5801f,broccoli:0x4c8c38,potato:0xd9aa63,pumpkin:0xf0861f,corn:0xf8cf35,eggplant:0x532a7d,cabbage:0x9cc970,strawberry:0xe8293f,apple:0xd9322b,rice:0xe8bd3c}[c.crop])}"></i>${c.name}${c.tag?`<small>${c.tag}</small>`:''}</button>`).join('')}</div>`];
    }
    const cost = p.stage<5 ? careCost(i) : null;
    return [cropName(p), `<ol class="stages">${stagesOf(p).map((n,k)=>`<li class="${k<p.stage?'past':k===p.stage?'now':''}">${n}</li>`).join('')}</ol>
      ${cost ? nextBox(cost, `「${stagesOf(p)[p.stage+1]}」`, `<button type="button" class="main" data-care="${i}">お世話する</button>`)
        + (canPay(cost)?'':'<p class="note">枯れることはないので、ゆっくりで大丈夫です。</p>')
      : `<p class="note">${isPaddy(i)?'穂が黄金色に実りました。':'食べごろです。'}</p><button type="button" class="main" data-harvest="${i}">${isPaddy(i)?'稲刈りをする':'収穫する'}</button>`}`];
  },
  news(){
    const n = DELIVERY.items.find(x=>x.id===ui.newsId);
    if(n) return [n.type, `<button type="button" class="back" data-newsback>一覧にもどる</button><article><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p>
      ${n.video ? `<a class="main" href="${esc(n.video)}" target="_blank" rel="noopener">動画を見る</a>` : (n.type==='動画'?'<p class="empty">動画はまだ登録されていません。スタジオが登録すると、ここから見られます。</p>':'')}</article>`];
    return ['今週の配信', `<p class="note">${DELIVERY.week}。内容は見本です。</p><ul class="list">${DELIVERY.items.map(x=>`<li><button type="button" data-news="${x.id}"><span><small>${x.type}</small>${esc(x.title)}</span>${S.read.includes(x.id)?'':'<em>新着</em>'}</button></li>`).join('')}</ul>`];
  },
  care(){
    const d = day(), c = SELFCARE.find(x=>x.id===ui.careId);
    if(c){
      const left = practice ? practice.left : c.min*60;
      return [c.title, `<button type="button" class="back" data-careback>一覧にもどる</button>
        <p class="meta">${c.cat}　約${c.min}分　目的：${c.goal}</p>
        <ol class="steps">${c.steps.map(s=>`<li>${s}</li>`).join('')}</ol>
        <div class="timer"><b id="clock">${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}</b>
        <button type="button" class="sub" data-practice>${practice?'一時停止':'一緒にやってみる'}</button></div>
        ${d.care.includes(c.id)?'<p class="gain">この種目の分は、今日は受け取り済みです</p>':`<p class="gain">完了するともらえる ${chips(careGain())}</p>`}
        <button type="button" class="main" data-done>完了する</button>
        ${c.video?`<a class="sub" href="${esc(c.video)}" target="_blank" rel="noopener">動画を見る</a>`:'<p class="empty">動画は未登録です。農園のデッキで分身が動きの目安を見せます。</p>'}
        <p class="note">痛みやしびれが出たら中止して、スタジオに相談してください。</p>`];
    }
    const cats = ['すべて', ...new Set(SELFCARE.map(x=>x.cat))];
    return ['セルフケア', `<p class="gain">1種目を完了するともらえる ${chips(careGain())}</p><div class="chips">${cats.map(x=>`<button type="button" data-cat="${x}" aria-pressed="${ui.cat===x}">${x}</button>`).join('')}</div>
      <ul class="list">${SELFCARE.filter(x=>ui.cat==='すべて'||x.cat===ui.cat).map(x=>`<li><button type="button" data-caresel="${x.id}"><span><small>${x.cat}　約${x.min}分</small>${x.title}</span>${d.care.includes(x.id)?'<em class="ok">完了</em>':''}</button></li>`).join('')}</ul>`];
  },
  habit(){
    const key = logKey(), d = S.log[key] || {done:[], rewarded:[], care:[], memo:''}, isToday = key===today();
    /* 上から順に：カレンダー → 選んだ日の記録 → その月のログ */
    return ['たぴログ', `<section>${LOGVIEW.cal()}</section><section id="logday">${LOGVIEW.day(key, d, isToday)}</section><section>${LOGVIEW.month()}</section>` + (canSave?'':'<p class="note">この環境では記録を保存できません。</p>')];
  },
  avatar(){ return ['アバター', wardrobeHtml()]; },
  setup(){ return setupView(); },
  book(){
    const all = [...Object.keys(CROPS).map(c=>({id:c, crop:c, name:CROPS[c].name})), ...VARIETIES.map(v=>({id:v.id, crop:v.crop, name:v.name, tag:v.season?{spring:'春',summer:'夏',autumn:'秋',winter:'冬'}[v.season]+'限定':'希少'}))];
    const got = all.filter(a=>S.harvest[a.id]).length;
    return ['収穫の保管庫', `<p class="note">図鑑 ${got} / ${all.length}　収穫した数 ${Object.values(S.harvest).reduce((a,b)=>a+b,0)}</p>
      <div class="book">${all.map(a=>`<div class="${S.harvest[a.id]?'':'unk'}">${a.tag?`<small>${a.tag}</small>`:''}<span>${S.harvest[a.id]?a.name:'未収穫'}</span><b>${S.harvest[a.id]||''}</b></div>`).join('')}</div>`];
  },
  house(){
    const roofs = ROOFS.map((r,i)=>[r,i]).filter(([,i])=>S.roofs.includes(i));
    const mine = DECOR.filter(d=>S.decor.includes(d.id)||S.owned?.includes(d.id));
    return ['わたしの家と庭', `<p class="note">農園レベル${level()}　次のレベルまで${60-S.xp%60}</p>
      <h3>屋根の色</h3><div class="opts">${roofs.map(([[c,n],i])=>`<button type="button" data-roof="${i}" aria-pressed="${S.roof===i}"><i style="background:${hex(c)}"></i>${n}</button>`).join('')}</div>
      <h3>庭の飾り</h3>${mine.length?`<ul class="list">${mine.map(d=>`<li><button type="button" data-decor="${d.id}"><span>${d.name}<small>${S.decor.includes(d.id)?'置いてあります（押すとしまう）':'しまってあります（押すと置く）'}</small></span></button></li>`).join('')}</ul>`:'<p class="note">まだ飾りがありません。</p>'}
      <button type="button" class="main" data-nav="shop">ショップを開く</button>
      <button type="button" class="sub" data-rename-farm>ニックネームを変える</button>
      ${isOwner()||S.trial ? `<h3>おためしモード</h3><p class="note">${S.trial?'終了すると、始める前の農園に戻ります。たぴログの記録は残ります。':'ポイントが999、レベル10になります。今の農園は保管して、終了すると戻ります。'}</p><button type="button" class="main" data-trial>${S.trial?'おためしを終了する':'おためしを始める'}</button>` : ''}`];
  },
  paddy(){ return ['田んぼ', `<p class="note">農園レベル${PADDY.level}で、田んぼ4枚に水が入ります。今はレベル${level()}で、あと${Math.max(0,(PADDY.level-1)*60-S.xp)}の経験値です。習慣チェックやお世話をすると増えます。</p><p class="note">水路は田んぼが開いたあと、田んぼの画面の上にある「水路を掘る」から掘れます。</p><button type="button" class="main" data-nav="habit">たぴログを開く</button>`]; },
  canal(){
    const n = S.canal||0;
    return ['水路', `<ol class="stages">${Array.from({length:CANAL.segments},(_,k)=>`<li class="${k<n?'past':k===n?'now':''}">${k+1}区間</li>`).join('')}</ol>` +
      (canalDone() ? '<p class="note">川の水が田んぼまで届いています。稲の水やりに水は要りません。</p>'
      : `<p class="note">全${CANAL.segments}区間。全部つながると、稲の水やりに水が要らなくなります。</p>` + nextBox(CANAL.cost, `${n+1}区間目を掘る`, `<button type="button" class="main" data-dig>鍬で${n+1}区間目を掘る</button>`))];
  },
  land(){ return ['これから広がる土地', `<p class="note">今月、1日${GOALS.perDay}つ以上チェックした日が${GOALS.monthDays}日になると、畑が3区画増えます。今は${monthDays()}日です。休んだ日があっても、農園は減りません。</p><button type="button" class="main" data-nav="habit">たぴログを開く</button>`]; }
};
function renderSheet(){
  if($('sheet').hidden) return;
  const body = $('sheetbody'), y = body.scrollTop, [title, html] = VIEWS[ui.tab]();
  $('sheettitle').textContent = title; body.innerHTML = html; body.scrollTop = y;
  if(ui.tab==='habit') loadPhotos();
}

document.addEventListener('click', e=>{
  const b = e.target.closest('button'); if(!b) return;
  const d = b.dataset;
  if(b.id==='sheetclose') return close();
  if(b.id==='carebtn') return careAll();
  if(b.id==='ptbtn') return open('points');
  if(b.id==='canalbtn') return open('canal');
  if('dig' in d) return dig();
  if(b.id==='areabtn'){ goArea(area==='paddy'?'farm':'paddy'); if(area==='paddy' && !paddyOpen()) open('paddy'); return; }
  if(b.id==='viewbtn'){ S.view = rich() ? 'flat' : 'rich'; save(); buildScene(); cam = null; renderViewBtn(); return; }
  if(d.nav){
    open(d.nav);
    /* たぴログは、押す場所まで送って目立たせる */
    if(d.find){
      const el = d.find==='lesson' ? document.querySelector('#sheetbody [data-lesson]') : document.querySelector(`#sheetbody [data-habit="${d.find}"]`);
      if(el){ el.scrollIntoView({block:'center'}); el.classList.add('find'); }
    }
    return;
  }
  if('renameFarm' in d) return startSetup(false);
  if('trial' in d) return toggleTrial();
  if(d.step) return setupStep(+d.step);
  if(d.starter){ ui.crop = d.starter; S.plots[4] = {crop:ui.crop, stage:2, variety:null}; refreshPlot(4); save(); return renderSheet(); }
  if('begin' in d) return finishSetup();
  if(d.care!==undefined){ care(+d.care); return close(); }
  if(d.harvest!==undefined){ harvest(+d.harvest); return close(); }
  if(d.plant) return plant(ui.plot, d.plant, d.variety||null);
  if(d.news){ ui.newsId = d.news; if(!S.read.includes(d.news)) S.read.push(d.news); save(); renderSheet(); return renderNav(); }
  if('newsback' in d){ ui.newsId = null; return renderSheet(); }
  if(d.cat){ ui.cat = d.cat; return renderSheet(); }
  if(d.caresel){
    ui.careId = d.caresel; flush();
    const [x,z] = LAYOUT[layoutName].deck; avatar.rest(); avatar.root.position.set(x,0.21,z+0.2); avatar.root.rotation.y = 0;
    $('sheetbody').scrollTop = 0; return renderSheet();
  }
  if('careback' in d){ stopPractice(); ui.careId = null; return renderSheet(); }
  if('practice' in d){
    if(practice && practice.h){ clearInterval(practice.h); practice.h = 0; avatar.rest(); b.textContent = '再開する'; return; }
    const c = SELFCARE.find(x=>x.id===ui.careId);
    if(!practice || practice.left<=0) practice = {left:c.min*60};
    avatar.play(c.pose, 0); b.textContent = '一時停止';
    practice.h = setInterval(()=>{
      practice.left--; const el = $('clock'); if(el) el.textContent = `${Math.floor(practice.left/60)}:${String(practice.left%60).padStart(2,'0')}`;
      if(practice.left<=0){ clearInterval(practice.h); practice.h = 0; avatar.rest(); toast('時間になりました。「完了する」を押してください'); }
    },1000);
    return;
  }
  if('done' in d) return finishCare(b);
  if(d.day){ const x = toDate(logKey()); x.setDate(x.getDate()+ +d.day); ui.date = ymd(x); ui.editing = false; ui.delId = null; return renderSheet(); }
  if(d.month){ const [y,m] = monthOf(), x = new Date(y, m+ +d.month, 1); ui.month = ym(x.getFullYear(), x.getMonth()); return renderSheet(); }
  if(d.pick){ ui.date = d.pick; ui.editing = false; ui.delId = null; renderSheet(); return $('logday').scrollIntoView({behavior:reduced?'auto':'smooth', block:'start'}); }
  if(d.exdel!==undefined){ const k = 'ex'+d.exdel; if(ui.delId===k){ day(logKey()).exercises.splice(+d.exdel,1); ui.delId = null; save(); } else ui.delId = k; return renderSheet(); }
  if(d.photo) return showPhoto(d.photo);
  if('viewclose' in d) return $('viewer').remove();
  if(d.viewdel){ if(!b.dataset.sure){ b.dataset.sure = 1; b.textContent = '本当に削除'; return; }
    const e = day(logKey()); e.photos = (e.photos||[]).filter(x=>x!==d.viewdel); Photos.remove(d.viewdel); save(); $('viewer').remove(); return renderSheet(); }
  if(d.habit) return toggleHabit(d.habit, b);
  if('lesson' in d) return lesson(b);
  if('edit' in d){ ui.editing = !ui.editing; ui.delId = null; return renderSheet(); }
  if(d.del){ if(ui.delId===d.del){ S.habits = S.habits.filter(h=>h.id!==d.del); ui.delId = null; save(); } else ui.delId = d.del; return renderSheet(); }
  if(d.preset!==undefined || d.age){ if(d.age) S.avatar.age = d.age; else S.avatar.figure = +d.preset; save(); avatar.build(S.avatar); if(!busy) avatar.play('joy',0.9); return renderSheet(); }
  if(d.roof!==undefined){ const i = +d.roof; if(!S.roofs.includes(i)){ if(S.res.coin<ROOFS[i][2]) return; S.res.coin -= ROOFS[i][2]; S.roofs.push(i); } S.roof = i; save(); buildScene(); renderHud(); return renderSheet(); }
  if(d.decor){ const it = DECOR.find(x=>x.id===d.decor); S.owned = S.owned||[];
    if(S.decor.includes(it.id)) S.decor = S.decor.filter(x=>x!==it.id);
    else { if(!S.owned.includes(it.id)){ if(S.res.coin<it.cost) return; S.res.coin -= it.cost; S.owned.push(it.id); } S.decor.push(it.id); }
    save(); buildScene(); renderHud(); return renderSheet(); }
  if(d.season!==undefined){ preview.season = d.season||null; buildScene(); return renderSheet(); }
  if(d.time!==undefined){ preview.time = d.time||null; applyLight(); return renderSheet(); }
});
document.addEventListener('input', e=>{
  if(e.target.id==='nick'){ ui.nameText = e.target.value; e.target.form.querySelector('.main').disabled = !ui.nameText.trim(); }
  if(e.target.id==='memo'){ day(logKey()).memo = e.target.value; save(); }
  const field = {extype:'type', exmin:'min', exname:'name'}[e.target.id];
  if(field) ui.draft[field] = e.target.value;
  if(e.target.dataset.rename){ const h = S.habits.find(x=>x.id===e.target.dataset.rename); if(h && e.target.value.trim()){ h.name = e.target.value.trim(); save(); } }
});
document.addEventListener('change', e=>{ if(e.target.id==='photo' && e.target.files.length) addPhotos(e.target.files); });
document.addEventListener('submit', e=>{
  e.preventDefault();
  if(e.target.id==='exform') return addExercise(e.target.querySelector('button'));
  if(e.target.id==='nameform'){ if(!ui.nameText.trim()) return; document.activeElement?.blur(); return ui.full ? setupStep(2) : finishSetup(); }
  const v = $('newhabit')?.value.trim(); if(!v) return;
  S.habits.push({id:'h'+Date.now().toString(36), name:v, kind:'custom'}); save(); renderSheet();
});
addEventListener('keydown', e=>{ if(e.key!=='Escape') return; if($('viewer')) $('viewer').remove(); else close(); });

/* ---------- 名札 ---------- */
const TAGS = [['house','わたしの家',4.9],['board','掲示板',2.3],['deck','セルフケア',0.9],['basket','保管庫',1.7],['shop','ショップ',3.6]];
$('labels').innerHTML = TAGS.map(([id,n])=>`<button type="button" data-go="${id}">${n}</button>`).join('');
$('labels').addEventListener('click', e=>{ const b = e.target.closest('button'); if(b && !e.detail) go({basket:'storage'}[b.dataset.go]||b.dataset.go); });
function updateLabels(){
  const L = LAYOUT[layoutName], show = $('sheet').hidden;
  [...$('labels').children].forEach((el,i)=>{
    const [id,,h] = TAGS[i], p = screenPos(L[id][0], h, L[id][1]);
    el.style.display = show && p.on && p.x>30 && p.x<VW-30 && p.y>90 && p.y<VH-110 ? '' : 'none';
    el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`;
  });
}

/* ---------- 毎フレーム ---------- */
let last = performance.now(), clock = 0, wander = 7, stamp = today()+timeOfDay();
function frame(now){
  const dt = Math.min(0.05, (now-last)/1000); last = now; clock += dt;
  WIND.value = reduced ? 0 : clock;
  if($('sheet').hidden && !busy && avatar.anim==='idle' && (wander -= dt) < 0){
    wander = 8+Math.random()*8;
    const [x,z] = LAYOUT[layoutName].avatar;
    if(Math.hypot(avatar.root.position.x-x, avatar.root.position.z-z) > 7) avatar.root.position.set(x,0,z);
    avatar.walkTo(x+(Math.random()-0.5)*1.4, z+(Math.random()-0.5)*2.2);
  }
  if(!busy && avatar.anim!=='walk' && !(ui.tab==='care'&&ui.careId) && avatar.root.position.y>0){
    const [x,z] = LAYOUT[layoutName].avatar; avatar.root.position.set(x,0,z);
  }
  avatar.update(dt);
  for(const g of growing){ g.t += dt; const k = Math.min(1,g.t/0.7); g.g.scale.setScalar(1.15*(0.75+0.25*(k+Math.sin(k*Math.PI)*0.4))); }
  growing = growing.filter(g=>g.t<0.7);
  for(const f of flights){
    f.t += dt; const k = Math.max(0,Math.min(1,f.t/1.0));
    f.m.position.lerpVectors(f.from,f.to,k); f.m.position.y += Math.sin(k*Math.PI)*3.2; f.m.rotation.y += dt*5; f.m.rotation.z += dt*3; f.m.visible = f.t>0;
    if(f.t>=1){ disposeGroup(f.m); f.dead = true; refreshBasket(); burst(f.to, 0xfff3a0, 8, true); }
  }
  flights = flights.filter(f=>!f.dead);
  for(const d of drops){
    d.t += dt; if(d.t<0){ d.m.visible=false; continue; }
    d.m.visible = true; d.v += d.g*dt; d.m.position.y = Math.max(0.2, d.m.position.y+d.v*dt); d.m.material.opacity = 1-d.t/d.life;
    if(d.t>=d.life){ scene.remove(d.m); d.m.material.dispose(); d.dead = true; }
  }
  for(let i=drops.length-1;i>=0;i--) if(drops[i].dead) drops.splice(i,1);
  notice.visible = unread()>0;
  notice.position.y = 2.35 + Math.sin(clock*2.4)*0.12; notice.rotation.y = Math.sin(clock*1.3)*0.3;
  if(fling.on){
    if($('sheet').hidden && cam) pull(groundAt(fling.x, fling.y), fling.x+fling.vx*dt, fling.y+fling.vy*dt);
    else fling.on = false;
    const slow = Math.exp(-dt*4.5); fling.vx *= slow; fling.vy *= slow;
    if(Math.hypot(fling.vx, fling.vy)<30) fling.on = false;
  }
  updateCamera(dt); updateLabels();
  if(tick++%3===0) renderer.shadowMap.needsUpdate = true;
  renderer.render(scene,camera);
  requestAnimationFrame(frame);
}
setInterval(()=>{ const s = today()+timeOfDay(); if(s!==stamp){ const newDay = !s.startsWith(stamp.slice(0,10)); stamp = s; applyLight(); if(newDay){ buildScene(); renderSheet(); renderCareBtn(); } } }, 30000);

avatar.build(S.avatar);
resize(); addEventListener('resize', resize);
renderHud(); renderNav(); renderCareBtn(); renderViewBtn(); renderAreaBtn(); renderName();
if(!S.name) startSetup(untouched());
save();
/* URLの末尾が #tapilog なら、たぴログを開いた状態で始める */
const fromHash = () => { if(location.hash==='#tapilog') open('habit'); if(location.hash==='#avatar') open('avatar'); };
addEventListener('hashchange', fromHash); fromHash();
requestAnimationFrame(frame);
window.__farm = {get state(){ return S; }, open, go, scenery:()=>scenery, renderer, preview:(season,time)=>{ preview={season,time}; buildScene(); }};
})();
