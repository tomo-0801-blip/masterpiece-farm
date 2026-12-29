/* 分身。関節ごとに部品を分けて、歩く・水やり・種まき・収穫・セルフケアの動きをする。 */
'use strict';
/* 毛束：幅があって厚みのある、先のとがった束。頭の丸みに沿って平らな面が外を向き、
   縦の筋と、根元・溝の影を持つ */
function lockGeo(points, r, tip){
  const curve = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const N = 18, M = 18, pos = [], shade = [], index = [], head = new THREE.Vector3(0,0.34,0);
  for(let i=0;i<=N;i++){
    const t = i/N, p = curve.getPointAt(t), tan = curve.getTangentAt(t);
    const side = new THREE.Vector3().crossVectors(tan, p.clone().sub(head).normalize());
    if(side.lengthSq()<1e-4) side.set(1,0,0);
    side.normalize();
    const out = new THREE.Vector3().crossVectors(side, tan).normalize();
    const w = t<0.4 ? r*(0.55+0.45*Math.sin(t/0.4*Math.PI/2)) : tip+(r-tip)*Math.cos((t-0.4)/0.6*Math.PI/2)**0.75;
    const along = 0.95 + 0.09*Math.sin(Math.min(1,t*1.15)*Math.PI);
    for(let k=0;k<=M;k++){
      const a = k/M*TAU, ridge = Math.cos(a*6), R = w*(1+0.035*ridge);
      const q = p.clone().addScaledVector(side, Math.cos(a)*R).addScaledVector(out, Math.sin(a)*R*0.6);
      pos.push(q.x,q.y,q.z);
      shade.push(along*(0.97+0.04*ridge)*(Math.sin(a)<0.2 ? 0.93 : 1));
    }
  }
  for(let i=0;i<N;i++) for(let k=0;k<M;k++){ const A = i*(M+1)+k, B = A+M+1; index.push(A,A+1,B+1, A,B+1,B); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('shade', new THREE.Float32BufferAttribute(shade,1));
  g.setIndex(index); g.computeVertexNormals();
  return g.toNonIndexed();
}
/* 頭の大きさ（半径）と、顔の表面の位置 */
const HX = 0.40, HY = 0.365, HZ = 0.37;
const surf = (x,dy) => HZ*Math.sqrt(Math.max(0.03, 1-(x/HX)**2-(dy/HY)**2));
function faceGeo(){
  return cached('face2', ()=>{
    const g = new THREE.SphereGeometry(1,48,36), p = g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      /* ほっぺをふっくら、あごを少し平らに */
      const cheek = 1 + 0.09*Math.exp(-((y+0.38)**2)/0.09);
      p.setXYZ(i, x*HX*cheek, (y<-0.8 ? -0.8+(y+0.8)*0.7 : y)*HY, z*HZ);
    }
    g.computeVertexNormals();
    return g;
  });
}
/* 髪：ひとかたまりの造形。頭をおおう面をつくり、生え際の形・溝・ふくらみを彫る。
   end(phi) は毛先の高さ（頭の中心から）。phi は顔の正面が 0、左右が ±、後ろが ±π */
const AX = 0.456, AY = 0.455, AZ = 0.425;
const smooth = t => t*t*(3-2*t);
function keys(list, a){
  if(a<=list[0][0]) return list[0][1];
  for(let i=1;i<list.length;i++) if(a<=list[i][0]){ const [a0,y0] = list[i-1], [a1,y1] = list[i]; return y0+(y1-y0)*smooth((a-a0)/(a1-a0)); }
  return list[list.length-1][1];
}
/* ふくらみ（房・カール・束先）をてっぺんから頭全体に散らす */
function lumpsOf(n, len, wid, h, {sharp=0.5, flow=0.7, seed=1}={}){
  const r = rng(seed), out = [];
  for(let i=0;i<n;i++){
    const v = (i+0.5)/n, th = Math.acos(1-v*1.75), ph = i*2.399 + (r()-0.5)*0.5;
    const c = new THREE.Vector3(Math.sin(th)*Math.sin(ph), Math.cos(th), Math.sin(th)*Math.cos(ph));
    const down = new THREE.Vector3(Math.cos(th)*Math.sin(ph), -Math.sin(th), Math.cos(th)*Math.cos(ph));
    const t = down.applyAxisAngle(c, flow + (r()-0.5)*0.7).normalize();
    out.push({c, t, len:len*(0.85+r()*0.3), wid:wid*(0.85+r()*0.3), h:h*(0.8+r()*0.4), sharp});
  }
  return out;
}
function shellGeo(o){
  const NP = 144, NV = 46, NL = 7, rows = NV+NL, pos = [], shade = [], index = [];
  const n = new THREE.Vector3(), d = new THREE.Vector3();
  const lumps = o.lumps || [];
  const point = (phi, y, k, R) => pos.push(Math.sin(phi)*AX*k*R, y, Math.cos(phi)*AZ*k*R - 0.004);
  for(let i=0;i<=NP;i++){
    const phi = -Math.PI + i/NP*TAU, end = o.end(phi);
    const top = Math.PI/2, arc = 0.66, L = end<0 ? arc-end : arc*Math.acos(Math.min(0.99,end/AY))/top;
    let last;
    for(let j=0;j<=NV;j++){
      const v = j/NV, len = v*L;
      let y, k;
      if(len<=arc){ const th = len/arc*top; y = AY*Math.cos(th); k = Math.sin(th); }
      else { y = -(len-arc); k = o.profile ? o.profile(y, end, phi) : Math.sqrt(Math.max(0.05, 1-(y/0.52)**2)); }
      n.set(Math.sin(phi)*k, y/AY, Math.cos(phi)*k).normalize();
      let bump = 0, rel = 1;
      if(lumps.length){
        let best = 0, top1 = 0.001;
        for(const l of lumps){
          d.copy(n).sub(l.c); const al = d.dot(l.t), pe = Math.max(0, d.lengthSq()-al*al), q = (al/l.len)**2 + pe/(l.wid*l.wid);
          if(q<1){ const h = l.h*1.35*Math.pow(1-q, l.sharp); if(h>best){ best = h; top1 = l.h; } }
        }
        bump = best; rel = 0.7 + 0.46*Math.min(1, best/((top1*1.35)||1));
      }
      const extra = o.ridge ? o.ridge(phi, v, y) : null;
      if(extra){ bump += extra[0]; rel *= extra[1]; }
      /* 帽子の下は、ふくらませずに中へ収める */
      let R = 1 + bump;
      if(o.press!==undefined){ const f = smooth(Math.max(0, Math.min(1, (y-o.press+0.06)/0.09))); R = R*(1-f) + 0.965*f; }
      point(phi, y, k, R); shade.push(rel);
      last = {y, k, R, rel};
    }
    /* 毛先は内側へ丸めて、厚みを見せる */
    for(let j=1;j<=NL;j++){
      const a = j/NL*2.3;
      point(phi, last.y - 0.028*Math.sin(a) + 0.014*(1-Math.cos(a)), last.k, last.R - 0.085*(1-Math.cos(a)));
      shade.push(last.rel*(1-0.06*j/NL));
    }
  }
  const W = rows+1;
  for(let i=0;i<NP;i++) for(let j=0;j<rows;j++){ const A = i*W+j, B = A+W; index.push(A,A+1,B+1, A,B+1,B); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('shade', new THREE.Float32BufferAttribute(shade,1));
  g.setIndex(index); g.computeVertexNormals();
  /* 継ぎ目と、てっぺんの向きをそろえる */
  const N = g.attributes.normal;
  for(let j=0;j<W;j++){ const A = j, B = NP*W+j; d.set(N.getX(A)+N.getX(B), N.getY(A)+N.getY(B), N.getZ(A)+N.getZ(B)).normalize(); N.setXYZ(A,d.x,d.y,d.z); N.setXYZ(B,d.x,d.y,d.z); }
  for(let i=0;i<=NP;i++) N.setXYZ(i*W,0,1,0);
  return g.toNonIndexed();
}
/* 毛先を房に分ける切れ込み（0 が切れ込み、1 が房の中ほど） */
const tooth = (phi, n, p=0) => Math.pow(Math.abs(Math.sin(phi*n/2+p)), 0.5);
/* 髪型ごとの形 */
function hairShape(st){
  /* 左右同じ形の生え際 */
  const line = (list, depth=0, n=14, p=0) => phi => keys(list, Math.abs(phi)) - depth*(1-tooth(phi,n,p));
  const grooves = (n, amp, twist=0, from=0.15) => (phi,v) => { const t = tooth(phi + twist*v, n, 0.4), f = smooth(Math.min(1, Math.max(0,(v-from)/0.3))); return [amp*1.7*(t-0.7)*f, 1-((1-t)*0.34-0.05)*f]; };
  const hang = (end, flare) => (y) => { const t = Math.min(1, y/end); return 1 + flare*Math.sin(t*Math.PI*0.8) - 0.2*t*t*t*t; };
  const side = (p, front) => phi => (Math.abs(phi)<1.0 ? front(phi) : p(phi));
  if(st==='short'){
    const edge = line([[0,0.16],[0.6,0.17],[0.9,0.1],[1.1,0.02],[1.4,0.07],[1.8,0.02],[2.2,-0.13],[3.2,-0.17]], 0.075, 15, 0.6);
    /* 分け目から横へ流れる前髪 */
    return {end:phi => edge(phi) + (Math.abs(phi)<1.1 ? 0.085*Math.sin(phi*1.5+0.3)*(1-(phi/1.1)**2) : 0), lumps:lumpsOf(34, 0.62, 0.25, 0.085, {flow:0.95, seed:3}), ridge:grooves(17, 0.035, 0.9, 0.45)};
  }
  if(st==='fluffy') return {end:line([[0,0.12],[0.6,0.14],[1.0,-0.02],[1.3,-0.05],[1.9,-0.1],[3.2,-0.2]], 0.095, 13, 0.3), lumps:lumpsOf(30, 0.6, 0.27, 0.13, {flow:0.8, seed:7}), ridge:grooves(15, 0.04, 1.3, 0.35)};
  if(st==='spiky') return {end:line([[0,0.23],[0.7,0.19],[1.05,0.05],[1.4,0.07],[2.1,-0.08],[3.2,-0.14]], 0.05, 17), lumps:lumpsOf(46, 0.42, 0.19, 0.25, {sharp:1.15, flow:2.7, seed:5})};
  if(st==='curly') return {end:line([[0,0.17],[0.6,0.16],[0.95,0.03],[1.35,-0.04],[1.8,-0.12],[3.2,-0.2]], 0.045, 19), lumps:lumpsOf(95, 0.23, 0.23, 0.115, {flow:0, seed:11})};
  if(st==='bob') return {end:line([[0,0.112],[0.72,0.105],[0.86,0.0],[1.05,-0.4],[2.2,-0.45],[3.2,-0.42]], 0.028, 20, 1.57), profile:hang(-0.45, 0.12), ridge:grooves(20, 0.022)};
  if(st==='long') return {end:line([[0,0.115],[0.72,0.1],[0.86,-0.02],[1.05,-0.5],[2.2,-0.64],[3.2,-0.6]], 0.035, 20, 1.57), profile:hang(-0.64, 0.08), ridge:grooves(20, 0.028)};
  if(st==='bun') return {end:line([[0,0.115],[0.74,0.12],[0.95,0.02],[1.2,0.03],[1.6,0.0],[2.2,-0.16],[3.2,-0.19]], 0.03, 19, 1.57), ridge:grooves(19, 0.022)};
  if(st==='pony') return {end:side(line([[0,0.1],[1.0,0.02],[1.4,0.04],[2.2,-0.12],[3.2,-0.14]], 0.04, 16), phi => 0.13 + 0.07*phi - 0.045*(1-tooth(phi,14,1.2))), ridge:grooves(17, 0.028, 0.8)};
  /* ゆるウェーブ */
  return {end:line([[0,0.14],[0.6,0.12],[0.86,-0.02],[1.05,-0.55],[2.2,-0.68],[3.2,-0.64]], 0.085, 22, 0.2), profile:hang(-0.68, 0.14),
    ridge:(phi,v,y) => { const f = smooth(Math.min(1, Math.max(0,(0.12-y)/0.25))), w = Math.sin(y*19 + Math.sin(phi*3)*2.2 + phi*2), t = tooth(phi+w*0.09*f, 22, 0.2); return [(0.085*w*f) + 0.05*(t-0.7), 1-(1-t)*0.3 + 0.16*w*f]; }};
}
/* 大人と子どもの体の寸法 */
const BODY = { adult:{hip:0.62, thigh:0.24, shin:0.28, torso:0.94, head:1.3, size:0.96}, child:{hip:0.48, thigh:0.18, shin:0.2, torso:0.78, head:1.22, size:0.8} };
const HANDHELD = ['basket','book','laptop','mat'];
class Avatar{
  constructor(){
    this.root = new THREE.Group();
    this.anim = 'idle'; this.t = 0; this.target = null; this.queue = null; this.facing = 0; this.duration = 0; this.dim = BODY.adult;
  }
  build(a){
    for(const c of [...this.root.children]){ disposeGroup(c); }
    const joint = (parent, x,y,z, draw) => {
      const j = new THREE.Group(); j.position.set(x,y,z); parent.add(j);
      if(draw){ const b = new Batch(); draw(b); j.add(b.group()); }
      return j;
    };
    const D = this.dim = BODY[a.age] || BODY.adult, man = a.gender==='m';
    this.item = a.item;
    const skin = a.skin, top = a.top, bot = a.bottom, shoe = a.shoes, ts = a.topStyle, bs = a.bottomStyle;
    const white = 0xf8f5ee, fold = mix(top,0x000000,0.12), lift = mix(top,0xffffff,0.14);
    const overall = ts==='overalls', shirt = overall ? white : ts==='jacket' ? white : top;
    const longSleeve = ['twist','jacket','hoodie','knit','zip','coat','blouse','overalls'].includes(ts), bare = ts==='tank';
    const skirt = bs==='skirt', shorts = bs==='shorts';
    const wT = man ? 0.258 : 0.232, wH = man ? 0.236 : 0.255;
    this.body = joint(this.root, 0,0,0);
    this.body.scale.setScalar(D.size);
    this.hips = joint(this.body, 0,D.hip,0, b=>{
      b.ball(bot, 0,0.015,0, wH*0.97,0.13,0.17, {seg:20});
      if(skirt){
        const len = D.hip-0.13;
        b.add(G.cyl(0.62,1,24), bot, {pos:[0,0.06-len/2,0], scale:[wH*1.42,len,0.25], dark:0.12});
        for(let i=0;i<14;i++){ const t=i*TAU/14; b.curve(mix(bot,0x000000,0.13), [[Math.sin(t)*wH*0.9,0.04,Math.cos(t)*0.16],[Math.sin(t)*wH*1.42,0.06-len,Math.cos(t)*0.25]], 0.005,0.008, {dark:0, seg:4}); }
      }
    });
    this.legs = [-1,1].map(s=>{
      const slim = bs==='leggings' ? 0.86 : 1;
      const up = joint(this.hips, s*0.11,-0.02,0, b=>{
        const c = skirt ? skin : bot;
        b.rod(c,[0,0.03,0],[0,-D.thigh,0],0.122*slim,0.102*slim,{seg:14});
        if(!shorts) b.ball(c,0,-D.thigh,0,0.102*slim);
      });
      const lo = joint(up, 0,-D.thigh,0, b=>{
        const c = shorts || skirt ? skin : bot, len = D.shin-0.1;
        b.rod(c,[0,0,0],[0,-len,0],(c===skin?0.082:0.104*slim),(c===skin?0.072:bs==='leggings'?0.072:0.106),{seg:14});
        if(shorts){ b.ball(skin,0,0,0,0.082); b.add(G.torus(1,0.2), mix(bot,0x000000,0.15), {pos:[0,0.03,0], rot:[Math.PI/2,0,0], scale:0.094}); }
        if(bs==='pants') b.add(G.torus(1,0.24), mix(bot,0x000000,0.12), {pos:[0,-len,0], rot:[Math.PI/2,0,0], scale:0.097});
        /* ぽってりした靴 */
        const y = -D.shin+0.02;
        b.ball(shoe, 0,y-0.005,0.035, 0.108,0.082,0.15, {gloss:true, seg:20});
        b.ball(mix(shoe,0xffffff,0.6), 0,y-0.056,0.038, 0.114,0.034,0.158, {seg:24, dark:0});
        for(const k of [0,1]) b.curve(mix(shoe,0x000000,0.35), [[-0.045,y+0.062,0.075+k*0.045],[0,y+0.074-k*0.008,0.08+k*0.045],[0.045,y+0.062,0.075+k*0.045]], 0.007,0.007, {dark:0, seg:4});
      });
      return {up, lo};
    });
    this.torso = joint(this.hips, 0,0.05,0, b=>{
      const puffy = ['hoodie','knit','zip'].includes(ts) ? 1.08 : 1;
      b.add(G.cyl(0.8,1,28), bare ? skin : shirt, {pos:[0,0.19,0], scale:[wT*1.22*puffy,0.40,0.202*puffy], dark:0.06});
      b.ball(bare ? skin : shirt, 0,0.39,0, wT*0.98*puffy,0.1,0.162*puffy, {seg:32, dark:0});
      if(!skirt && !overall) b.ball(bot, 0,0.0,0, wH*1.02,0.07,0.18, {seg:20});
      if(!bare) b.ball(shirt, 0,0.04,0, wT*1.2*puffy,0.065,0.2*puffy, {seg:20, dark:0});
      b.rod(skin,[0,0.42,0],[0,0.54,0],0.078);
      const front = 0.202*puffy;
      const zipLine = c => b.curve(c, [[0,0.45,0.128],[0,0.3,front*0.93],[0,0.05,front+0.004]], 0.007,0.007, {dark:0, seg:5});
      if(ts==='tee') b.add(G.torus(1,0.2), mix(top,0x000000,0.15), {pos:[0,0.47,0], rot:[Math.PI/2,0,0], scale:0.092});
      if(ts==='tank'){
        b.add(G.cyl(0.9,1,28), top, {pos:[0,0.295,0], scale:[wT*1.05,0.2,0.186], dark:0});
        for(const s of [-1,1]) b.curve(top, [[s*0.1,0.37,0.15],[s*0.11,0.47,0.07],[s*0.105,0.45,-0.09]], 0.022,0.022, {dark:0, seg:8});
      }
      if(ts==='jacket'){
        b.add(G.cyl(0.8,1,28), top, {pos:[0,0.195,0], scale:[wT*1.25,0.41,0.206], dark:0.06});
        b.ball(top, 0,0.39,0, wT*1.0,0.102,0.165, {seg:32, dark:0});
        b.ball(top, 0,0.04,0, wT*1.23,0.066,0.204, {seg:24, dark:0});
        b.add(G.cyl(0.8,1,28), white, {pos:[0,0.195,0.045], scale:[wT*0.6,0.415,front-0.028], dark:0});
        for(const s of [-1,1]) b.curve(lift, [[s*0.055,0.465,0.135],[s*0.092,0.35,front+0.004],[s*0.066,0.045,front+0.008]], 0.016,0.012, {dark:0, seg:10});
      }
      if(ts==='hoodie'){
        b.ball(top, 0,0.43,-0.13, 0.2,0.11,0.13, {seg:24});
        b.add(G.torus(1,0.28), mix(top,0x000000,0.08), {pos:[0,0.46,0.005], rot:[Math.PI/2-0.18,0,0], scale:0.115});
        for(const s of [-1,1]){ b.rod(lift,[s*0.045,0.42,0.16],[s*0.055,0.27,front+0.01],0.008); b.ball(lift,s*0.055,0.265,front+0.012,0.014); b.curve(fold, [[s*0.06,0.17,front+0.004],[s*0.16,0.08,0.15]], 0.006,0.006, {dark:0, seg:5}); }
        b.curve(fold, [[-0.06,0.17,front+0.004],[0.06,0.17,front+0.004]], 0.006,0.006, {dark:0, seg:5});
      }
      if(ts==='knit'){
        b.add(G.torus(1,0.34), lift, {pos:[0,0.475,0], rot:[Math.PI/2,0,0], scale:0.09});
        for(const x of [-0.12,-0.06,0,0.06,0.12]) b.curve(fold, [[x*0.7,0.43,0.162],[x,0.25,Math.sqrt(1-(x/0.3)**2)*front-0.004],[x*1.05,0.08,Math.sqrt(1-(x/0.3)**2)*front+0.004]], 0.004,0.004, {dark:0, seg:5});
      }
      if(ts==='zip'){
        b.add(G.torus(1,0.34), fold, {pos:[0,0.47,0], rot:[Math.PI/2,0,0], scale:0.09});
        zipLine(0x3a3a3a); b.ball(0x2f2f34,0,0.43,0.165,0.016);
        for(const s of [-1,1]) b.curve(fold, [[s*0.09,0.18,front-0.01],[s*0.15,0.1,0.155]], 0.007,0.007, {dark:0, seg:5});
      }
      if(ts==='coat' || ts==='blouse'){
        for(const s of [-1,1]) b.leaf(ts==='coat'?0xffffff:lift, [s*0.035,0.455,0.13], 0.14, s*0.75, 1.15, {wide:0.45});
        for(let i=0;i<3;i++) b.ball(ts==='coat'?0xc9c4b8:0xd8cfc0, ts==='coat'?0.035:0, 0.3-i*0.09, front-0.002+i*0.004, 0.015,0.015,0.01, {dark:0});
        if(ts==='coat'){ b.add(G.cyl(0.86,1,28), top, {pos:[0,-0.04,0], scale:[wH*1.13,0.2,0.2], dark:0.05}); zipLine(0xcfcabe); }
      }
      if(overall){
        b.add(G.cyl(0.94,1,28), bot, {pos:[0,0.08,0], scale:[wT*1.14,0.19,0.198], dark:0.05});
        b.box(bot, 0,0.22,0.163, 0.23,0.17,0.06, 0.025);
        for(const s of [-1,1]){ b.curve(bot, [[s*0.085,0.29,0.19],[s*0.12,0.42,0.13],[s*0.11,0.47,0.02],[s*0.1,0.36,-0.15],[s*0.06,0.14,-0.19]], 0.022,0.022, {dark:0, seg:10}); b.ball(0xe9b44c,s*0.085,0.28,0.205,0.022,0.022,0.012,{dark:0}); }
        b.curve(mix(bot,0x000000,0.2), [[-0.065,0.21,0.196],[0,0.2,0.199],[0.065,0.21,0.196]], 0.005,0.005, {dark:0, seg:5});
      }
      if(ts==='twist'){
        for(const s of [-1,1]){
          b.curve(fold, [[s*0.18,0.2,0.13],[s*0.1,0.12,0.18],[0,0.055,0.194]], 0.004, 0.007, {dark:0});
          b.curve(fold, [[s*0.1,0.25,0.155],[s*0.05,0.15,0.183],[0,0.065,0.194]], 0.003, 0.005, {dark:0});
          b.curve(lift, [[s*0.17,0.11,0.14],[s*0.08,0.07,0.188],[-s*0.035,0.012,0.195]], 0.006, 0.01, {dark:0});
        }
        b.ball(top, 0,0.045,0.18, 0.05,0.038,0.033, {dark:0});
      }
      this.neckwear(b, a);
      this.carry(b, a, false);
    });
    this.torso.scale.setScalar(D.torso);
    this.held = joint(this.torso, 0,0,0, b=>this.carry(b, a, true));
    this.arms = [-1,1].map(s=>{
      const sleeve = overall || ts==='jacket' ? (overall ? white : top) : top;
      const up = joint(this.torso, s*(wT*1.07),0.36,0, b=>{
        if(bare){ b.ball(skin,0,0,0,0.062); b.rod(skin,[0,0,0],[0,-0.18,0],0.062,0.052,{seg:12}); }
        else if(longSleeve){ b.ball(sleeve,0,0,0,0.096); b.rod(sleeve,[0,0,0],[0,-0.18,0],0.096,0.082,{seg:14}); }
        else { b.ball(sleeve,0,0,0,0.084); b.rod(sleeve,[0,0,0],[0,-0.13,0],0.088,0.074,{seg:14}); b.rod(skin,[0,-0.11,0],[0,-0.18,0],0.055); }
      });
      const lo = joint(up, 0,-0.18,0, b=>{
        if(longSleeve){ b.ball(sleeve,0,0,0,0.082); b.rod(sleeve,[0,0,0],[0,-0.13,0],0.082,0.076,{seg:14}); b.add(G.torus(1,0.3), mix(sleeve,0x000000,0.1), {pos:[0,-0.132,0], rot:[Math.PI/2,0,0], scale:0.064}); }
        else { b.ball(skin,0,0,0,0.054); b.rod(skin,[0,0,0],[0,-0.15,0],0.054,0.048,{seg:12}); }
        /* まるいミトンの手 */
        b.ball(skin,0,-0.19,0,0.084,0.09,0.075,{seg:16}); b.ball(skin,-s*0.048,-0.17,0.032,0.03);
      });
      return {up, lo, s};
    });
    this.head = joint(this.torso, 0,0.48,0, b=>{
      const y = 0.34;
      this.drawFace(b, a, y);
      this.hair(b, a, y);
      this.headwear(b, a, y);
    });
    this.head.scale.setScalar(D.head/D.torso);
    /* 顔だけは少し自分で光らせて、下側が草の色で濁らないようにする */
    const face = new THREE.Mesh(faceGeo(), new THREE.MeshLambertMaterial({color:new THREE.Color(skin).multiplyScalar(0.66), emissive:new THREE.Color(skin).multiplyScalar(0.36)}));
    face.position.y = 0.34; face.castShadow = true; this.head.add(face);
    this.can = joint(this.arms[1].lo, 0,-0.22,0.05, b=>{
      b.add(G.cyl(0.85,1,14), 0x5fa9c9, {pos:[0,-0.1,0.08], scale:[0.14,0.22,0.14], gloss:true});
      b.add(G.torus(1,0.18,Math.PI), 0x4b8faf, {pos:[0,0.0,0.08], rot:[0,Math.PI/2,0], scale:0.11});
      b.rod(0x5fa9c9,[0,-0.14,0.18],[0,0.02,0.4],0.035,0.025,{gloss:true});
      b.ball(0x4b8faf,0,0.03,0.42,0.055,0.055,0.035);
    });
    this.can.visible = false;
    this.hoe = joint(this.arms[1].lo, 0,-0.23,0.04, b=>{
      b.rod(0xb07c48,[0,0.12,-0.08],[0,-0.3,0.42],0.028,0.028);
      b.box(0x6d7880, 0,-0.38,0.41, 0.2,0.16,0.035,0.01, {gloss:true});
    });
    this.hoe.visible = false;
  }
  drawFace(b, a, y){
    const skin = a.skin, man = a.gender==='m', brow = mix(a.hairColor,0x000000,0.22);
    const open = a.face==='grin' || a.face==='laugh';
    for(const s of [-1,1]){
      b.ball(skin, s*0.425,y-0.065,-0.02, 0.085,0.108,0.055, {seg:20});
      b.ball(mix(skin,0xe0785a,0.2), s*0.455,y-0.065,0.022, 0.038,0.056,0.022, {dark:0});
      const shut = a.face==='laugh' || a.face==='calm' || (a.face==='wink' && s===1);
      const ex = s*0.157, ey = -0.025, z = surf(ex,ey);
      b.push([ex, y+ey, z], [0.04, s*0.36, 0]);
      if(shut) b.curve(0x4a2a1a, [[-0.06,a.face==='calm'?0.014:-0.016,0.006],[-0.032,a.face==='calm'?-0.01:0.018,0.016],[0,a.face==='calm'?-0.02:0.03,0.018],[0.032,a.face==='calm'?-0.01:0.018,0.016],[0.06,a.face==='calm'?0.014:-0.016,0.006]], 0.012,0.012, {dark:0, seg:8});
      else {
        /* お手本の目：縦長の白目いっぱいに、大きなこげ茶の瞳と光 */
        const k = a.face==='round' ? 1.34 : 1.2;
        b.ball(0xfffcf8, 0,0,-0.01, 0.066*k,0.078*k,0.022, {dark:0, seg:24});
        b.ball(0x6b4128, -s*0.006,0.002,0.003, 0.052*k,0.065*k,0.018, {dark:0.25, seg:24});
        b.ball(0x2a160c, -s*0.006,0.006,0.015, 0.033*k,0.042*k,0.01, {dark:0, seg:20});
        b.ball(0xffffff, -s*0.006+0.019,0.03*k,0.026, 0.017,0.018,0.006, {dark:0, seg:16});
        if(!man) b.curve(0x4a2a1a, [[s*0.045,0.063*k,0.006],[s*0.072,0.042,0.0]], 0.007,0.004, {dark:0, seg:5});
      }
      b.pop();
      const lift = a.face==='laugh' ? 0.012 : 0;
      b.curve(brow, [[s*0.092,y+0.112+lift,surf(0.092,0.112)+0.004],[s*0.135,y+0.134+lift,surf(0.135,0.134)+0.008],[s*0.19,y+0.122+lift,surf(0.19,0.122)+0.004]], man?0.019:0.014, man?0.016:0.012, {dark:0, seg:10});
      b.push([s*0.245, y-0.118, surf(0.245,-0.118)-0.004], [0.3, s*0.72, 0]);
      b.ball(mix(skin,0xff7a62,0.2), 0,0,0, 0.058,0.036,0.009, {dark:0, seg:20});
      b.pop();
    }
    /* お手本の、橙色の小さな三角の鼻 */
    b.add(G.cone(3), mix(skin,0xf0702c,0.72), {pos:[0,y-0.082,surf(0,-0.082)+0.006], scale:[0.042,0.062,0.028], dark:0});
    const my = -0.165, mz = surf(0,my);
    if(open){
      const half = cached('halfdisc', ()=>new THREE.CircleGeometry(1,28,Math.PI,Math.PI));
      b.push([0,y+my+0.022,mz+0.008], [0.42,0,0]);
      b.add(half, 0xa63a34, {pos:[0,0,0], scale:[0.076,0.074,1], dark:0});
      b.add(half, 0xfffdf8, {pos:[0,-0.001,0.002], scale:[0.064,0.022,1], dark:0});
      b.ball(0xef8074, 0,-0.052,0.001, 0.04,0.018,0.004, {dark:0});
      b.pop();
    } else b.curve(0x9a4a30, [[-0.052,y+my+0.014,surf(0.052,my)+0.004],[-0.028,y+my-0.006,surf(0.028,my)+0.006],[0,y+my-0.013,mz+0.007],[0.028,y+my-0.006,surf(0.028,my)+0.006],[0.052,y+my+0.014,surf(0.052,my)+0.004]], 0.008,0.008, {dark:0, seg:8});
    if(a.acc==='beard'){
      const r = rng(9), col = mix(a.hairColor,skin,0.42);
      for(let i=0;i<420;i++){
        const x = (r()-0.5)*0.5, dy = -0.195-r()*0.1 + x*x*1.15;
        if(dy<-0.295 || (Math.abs(x)<0.07 && dy>-0.215)) continue;
        b.ball(col, x*1.04,y+dy,surf(x,dy)+0.003, 0.0055,0.0075,0.0045, {dark:0});
      }
    }
  }
  hair(b, a, y){
    const c = a.hairColor, st = a.hairStyle;
    const hatted = ['cap','backcap','straw','beret'].includes(a.hat);
    const press = hatted ? 0.19 : a.hat==='band' ? 0.27 : undefined;
    const g = cached(`hair_${st}_${press}`, ()=>{
      const shape = hairShape(st);
      if(a.hat==='band'){
        /* ヘアバンドのところだけ締めて、上はふくらませる */
        const ridge = shape.ridge;
        shape.ridge = (phi,v,py) => { const r = ridge ? ridge(phi,v,py) : [0,1]; return [r[0] - 0.1*Math.exp(-(((py-0.17)/0.065)**2)), r[1]]; };
        delete shape.press;
      } else if(press!==undefined) shape.press = press;
      return shellGeo(shape);
    });
    b.add(g, c, {pos:[0,y,0], dark:0.1});
    const lock = (pts, r, tip=0.008) => b.add(lockGeo(pts.map(p=>[p[0],y+p[1],p[2]]), r, tip), c, {dark:0});
    if(!hatted && (st==='short' || st==='fluffy')){
      /* 房は頭の丸みにぴったり沿わせて、飛び出さないようにする */
      const fat = st==='fluffy' ? 1.12 : 1, lift = st==='fluffy' ? 1.07 : 1.03;
      const on = q => { const n = new THREE.Vector3(q[0]/AX, q[1]/AY, q[2]/AZ).normalize(); return [n.x*AX*lift, n.y*AY*lift, n.z*AZ*lift]; };
      [[[0.12,0.45,0.02],[-0.12,0.4,0.27],[-0.34,0.23,0.3]], [[0.15,0.44,0.08],[-0.02,0.36,0.36],[-0.2,0.2,0.37]], [[0.17,0.44,0.1],[0.08,0.35,0.37],[-0.03,0.2,0.39]],
       [[0.14,0.44,0.08],[0.26,0.35,0.33],[0.31,0.18,0.34]], [[0.08,0.45,-0.05],[0.34,0.35,0.12],[0.43,0.14,0.14]], [[-0.04,0.45,-0.06],[-0.32,0.37,0.08],[-0.44,0.16,0.1]],
       [[0.02,0.46,-0.02],[-0.18,0.42,-0.2],[-0.36,0.22,-0.27]], [[0.04,0.46,-0.02],[0.2,0.42,-0.22],[0.36,0.22,-0.27]], [[0.0,0.45,-0.1],[0.02,0.33,-0.34],[-0.06,0.12,-0.42]]]
      .forEach((pts,i)=>lock(pts.map(on), (i%2?0.085:0.1)*fat, 0.012));
    }
    if(!hatted && st==='spiky'){
      const spike = (x,z,tx,ty,tz,r) => lock([[x,0.33,z],[(x+tx)/2,(0.33+ty)/2+0.05,(z+tz)/2],[tx,ty,tz]], r, 0.004);
      for(let i=-3;i<=3;i++) spike(i*0.09,0.2, i*0.13+0.05, 0.6-Math.abs(i)*0.035, 0.36, 0.1);
      for(let i=-3;i<=3;i++) spike(i*0.1,0.0, i*0.15+0.04, 0.66-Math.abs(i)*0.045, 0.04, 0.11);
      for(let i=-2;i<=2;i++) spike(i*0.11,-0.18, i*0.17, 0.57-Math.abs(i)*0.04, -0.34, 0.11);
    }
    if(st==='bun'){
      if(!hatted){
        b.add(cached('bunball', ()=>{
          const g = new THREE.SphereGeometry(1,48,32), p = g.attributes.position, sh = [];
          for(let i=0;i<p.count;i++){ const x = p.getX(i), yy = p.getY(i), z = p.getZ(i), t = tooth(Math.atan2(x,z)+yy*2.6, 9); const R = 1+0.11*(t-0.6); p.setXYZ(i,x*R,yy*R,z*R); sh.push(0.86+0.17*t); }
          g.setAttribute('shade', new THREE.Float32BufferAttribute(sh,1)); g.computeVertexNormals(); return g;
        }), c, {pos:[0,y+0.5,-0.08], scale:[0.175,0.16,0.17], dark:0.1});
      }
      for(const s of [-1,1]) lock([[s*0.37,0.14,0.18],[s*0.435,-0.05,0.17],[s*0.4,-0.2,0.2],[s*0.43,-0.32,0.23]], 0.033, 0.004);
    }
    if(st==='pony'){
      b.ball(0xe58a6a,0,y+0.2,-0.43,0.12,0.052,0.12);
      lock([[0,0.24,-0.4],[0,0.2,-0.58],[0.03,-0.05,-0.63],[0.08,-0.38,-0.48]], 0.17, 0.01);
      for(const s of [-1,1]) lock([[s*0.36,0.16,0.19],[s*0.43,-0.04,0.18],[s*0.4,-0.21,0.22]], 0.032, 0.003);
    }
  }
  headwear(b, a, y){
    if(a.hat==='straw'){
      b.push([0,y+0.3,-0.03],[-0.2,0,0]);
      b.add(G.cyl(0.92,1,32), 0xe8c479, {scale:[0.63,0.045,0.63]});
      for(const r of [0.58,0.5,0.43]) b.add(G.torus(1,0.028), 0xd6ac5c, {pos:[0,0.018,0], rot:[Math.PI/2,0,0], scale:r});
      b.ball(0xedcd85, 0,0.06,0, 0.45,0.26,0.44, {seg:28});
      b.add(G.cyl(1,1,28), 0x7a4a34, {pos:[0,0.085,0], scale:[0.442,0.07,0.432]});
      b.pop();
    }
    if(a.hat==='cap' || a.hat==='backcap'){
      const back = a.hat==='backcap', col = 0x35353b;
      b.push([0,y+0.15,-0.01],[-0.14,back?Math.PI:0,0]);
      b.add(cached('cap2', ()=>new THREE.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2)), col, {scale:[0.5,0.445,0.485], dark:0.1});
      b.add(G.torus(1,0.05), mix(col,0x000000,0.2), {rot:[Math.PI/2,0,0], scale:0.49});
      b.push([0,back?0.02:0.05,0.485],[back?0.16:-0.14,0,0]); b.ball(mix(col,0xffffff,0.08), 0,0,0.02, 0.3,0.045,0.27, {seg:28}); b.pop();
      b.ball(col,0,0.44,0,0.045,0.03,0.045);
      if(back) b.curve(mix(col,0xffffff,0.14), [[-0.15,0.05,-0.47],[-0.09,0.16,-0.455],[0,0.19,-0.445],[0.09,0.16,-0.455],[0.15,0.05,-0.47]], 0.02,0.02, {dark:0, seg:8});
      b.pop();
    }
    if(a.hat==='band'){ b.add(G.torus(1,0.11), 0x2f2f34, {pos:[0,y+0.175,-0.005], rot:[Math.PI/2-0.08,0,0], scale:[0.44,0.415,0.48]}); }
    if(a.hat==='beret'){ b.push([0.05,y+0.37,-0.02],[0,0,-0.22]); b.ball(0xa4483f, 0,0,0, 0.45,0.13,0.43, {seg:24}); b.rod(0xa4483f,[0,0.09,0],[0.02,0.18,0],0.022); b.pop(); }
    if(a.hat==='crown') for(let i=0;i<14;i++){ const t=i*TAU/14, x=Math.sin(t)*0.42, z=Math.cos(t)*0.4; b.leaf(0x6aa83f,[x,y+0.27,z],0.14,t+1.6,0.2,{wide:0.4}); flower(b,x,y+0.3,z,[0xffffff,0xff9fb2,0xffd35a][i%3],0.058); }
    if(a.acc==='glasses'){
      for(const s of [-1,1]){
        b.add(G.torus(1,0.13), 0x2b2b2f, {pos:[s*0.147,y-0.022,0.392], rot:[0,s*0.34,0], scale:0.105});
        b.curve(0x2b2b2f, [[s*0.245,y,0.365],[s*0.39,y-0.01,0.22],[s*0.43,y-0.04,0.0]], 0.01,0.01, {dark:0, seg:6});
      }
      b.curve(0x2b2b2f, [[-0.047,y-0.005,0.412],[0,y+0.012,0.42],[0.047,y-0.005,0.412]], 0.01,0.01, {dark:0, seg:5});
    }
    if(a.acc==='flower'){ flower(b, 0.36,y+0.21,0.21, 0xff8f6b, 0.11); b.leaf(0x6aa83f,[0.36,y+0.19,0.2],0.17,2,0.1); }
  }
  neckwear(b, a){
    if(a.acc==='scarf'){ b.add(G.torus(1,0.42), 0xd9493f, {pos:[0,0.47,0], rot:[Math.PI/2,0,0], scale:0.125}); b.leaf(0xd9493f,[0.05,0.45,0.14],0.24,0.1,-1.35,{wide:0.3}); }
    if(a.acc==='towel'){ for(const s of [-1,1]) b.box(0xfdfaf2, s*0.11,0.33,0.175, 0.085,0.28,0.04,0.02); b.add(G.torus(1,0.3,Math.PI), 0xfdfaf2, {pos:[0,0.46,0], rot:[-Math.PI/2,0,0], scale:0.135}); }
    if(a.acc==='headphones'){
      b.add(G.torus(1,0.18,Math.PI*1.3), 0x2b2b2f, {pos:[0,0.455,0.0], rot:[Math.PI/2,0,Math.PI*0.85], scale:0.165});
      for(const s of [-1,1]){ b.ball(0x2b2b2f, s*0.155,0.43,0.16, 0.1,0.11,0.07, {gloss:true, seg:16}); b.ball(0x55555c, s*0.155,0.43,0.225, 0.052,0.06,0.02, {dark:0}); }
    }
  }
  /* 持ち物。hand が true のときは手に持つ物だけ */
  carry(b, a, hand){
    const it = a.item;
    if(hand !== HANDHELD.includes(it)) return;
    if(it==='backpack'){
      b.box(0x35353b, 0,0.2,-0.27, 0.48,0.44,0.22, 0.1);
      b.box(0x46464d, 0,0.11,-0.39, 0.34,0.2,0.06, 0.028);
      for(const s of [-1,1]) b.curve(0x4a382c, [[s*0.13,0.36,-0.2],[s*0.15,0.45,-0.02],[s*0.15,0.36,0.15],[s*0.17,0.17,0.17],[s*0.2,0.07,0.05]], 0.026,0.026, {dark:0, seg:10});
    }
    if(it==='camera'){
      b.push([-0.0,-0.076,-0.088],[0,0,0],1.4);
      for(const s of [-1,1]) b.curve(0x4a382c, [[s*0.09,0.46,0.08],[s*0.09,0.34,0.18],[s*0.075,0.21,0.21]], 0.015,0.015, {dark:0, seg:8});
      b.box(0x2b2b2f, 0,0.16,0.235, 0.21,0.13,0.08, 0.025);
      b.add(G.cyl(1,1,18), 0x1c1c20, {pos:[0,0.155,0.295], rot:[Math.PI/2,0,0], scale:[0.052,0.05,0.052], gloss:true});
      b.ball(0x5b7fa6, 0,0.155,0.323, 0.03,0.03,0.008, {gloss:true});
      b.box(0xd9d6cc, 0.065,0.235,0.235, 0.045,0.02,0.04, 0.008);
      b.pop();
    }
    if(it==='mat'){
      b.push([-0.3,0.1,0.05],[0.55,0,-0.5]);
      b.add(G.cyl(1,1,20), 0xd99aa8, {scale:[0.115,0.6,0.115]});
      for(const e of [-1,1]) b.add(G.torus(1,0.14), 0xb97a8a, {pos:[0,e*0.302,0], rot:[Math.PI/2,0,0], scale:0.072});
      b.pop();
    }
    if(it==='basket'){
      b.push([-0.0,-0.063,-0.108],[0,0,0],1.45);
      b.add(G.cyl(1,0.78,18), 0xb9844a, {pos:[0,0.09,0.3], scale:[0.17,0.13,0.13]});
      for(const h of [0.05,0.095]) b.add(G.torus(1,0.06), 0x96652f, {pos:[0,h,0.3], rot:[Math.PI/2,0,0], scale:[0.16,0.122,0.16]});
      b.add(G.torus(1,0.12), 0xcf9a5c, {pos:[0,0.155,0.3], rot:[Math.PI/2,0,0], scale:[0.17,0.13,0.17]});
      for(const [x,z,t] of [[-0.08,0.29,0.3],[0.0,0.33,-0.1],[0.08,0.28,-0.35],[0.03,0.26,0.1]]){
        b.rod(0xef8a2c, [x*0.7,0.1,z], [x,0.25,z], 0.018,0.042, {seg:10});
        for(const k of [-1,0,1]) b.leaf(0x5d9a3c, [x,0.25,z], 0.11, k*1.9+t, 1.0, {wide:0.3});
      }
      b.pop();
    }
    if(it==='book'){ b.box(0x6b3f3a, 0,0.17,0.255, 0.2,0.26,0.07, 0.015); b.box(0xf4efe4, 0,0.17,0.255, 0.21,0.235,0.045, 0.006); b.box(0x6b3f3a, -0.095,0.17,0.255, 0.035,0.262,0.074, 0.012); }
    if(it==='laptop'){
      b.push([-0.0,-0.0255,-0.0435],[0,0,0],1.15); b.push([0,0.17,0.29],[-0.12,0,0]); b.box(0xaeb4bb, 0,0,0, 0.4,0.26,0.028, 0.012, {gloss:true}); b.box(0x8f959c, 0,0,0.016, 0.34,0.2,0.004, 0.002); b.ball(0xe6e9ec,0,0,0.02,0.024,0.024,0.004,{dark:0}); b.pop();   b.pop();
    }
  }
  play(anim, seconds=2.2, done){ this.anim = anim; this.t = 0; this.duration = seconds; this.done = done; this.target = null; }
  walkTo(x,z, then){
    this.target = new THREE.Vector3(x,0,z); this.anim = 'walk'; this.then = then; this.duration = 0; this.done = null;
  }
  rest(){ this.anim='idle'; this.target=null; this.then=null; this.done=null; this.duration=0; }
  update(dt){
    if(!this.body) return;
    this.t += dt;
    const t = this.t, A = this.arms, L = this.legs, T = this.torso, H = this.head;
    for(const j of [this.body,this.hips,T,H,...A.flatMap(a=>[a.up,a.lo]),...L.flatMap(l=>[l.up,l.lo])]) j.rotation.set(0,0,0);
    const D = this.dim; this.body.position.set(0,0,0); this.hips.position.y = D.hip; T.scale.setScalar(D.torso); this.can.visible = false; if(this.hoe) this.hoe.visible = false;
    for(const a of A) a.up.rotation.z = a.s*0.14;
    H.rotation.x = -0.14; /* 上から見るカメラに顔が向くように */
    const s = Math.sin, wave = s(t*1.6);

    if(this.anim==='walk' && this.target){
      const p = this.root.position, d = this.target.clone().sub(p); d.y = 0;
      const len = d.length();
      this.facing = Math.atan2(d.x, d.z);
      if(len < 0.08){ const f = this.then; this.rest(); f && f(); }
      else p.addScaledVector(d.normalize(), Math.min(len, dt*2.6));
      const w = t*8.5;
      L.forEach((l,i)=>{ const k = s(w+i*Math.PI); l.up.rotation.x = k*0.65; l.lo.rotation.x = Math.max(0,-s(w+i*Math.PI+1.2))*0.9; });
      A.forEach((a,i)=>{ a.up.rotation.x = -s(w+i*Math.PI)*0.55; a.lo.rotation.x = -0.35; });
      this.body.position.y = Math.abs(s(w))*0.05;
    } else {
      const squat = k => { this.hips.position.y = D.hip - D.hip*0.25*k; L.forEach(l=>{ l.up.rotation.x = -0.9*k; l.lo.rotation.x = 1.7*k; }); };
      switch(this.anim){
        case 'water': this.can.visible = true; A[1].up.rotation.x = -0.85; A[1].lo.rotation.x = -0.4 + s(t*4)*0.08; T.rotation.x = 0.16; H.rotation.x = 0.12; break;
        case 'dig': { this.hoe.visible = true; const k = (1+s(t*5.5))/2; T.rotation.x = 0.42-0.3*k; squat(0.35*(1-k)); A.forEach(a=>{ a.up.rotation.x = -0.45-1.5*k; a.lo.rotation.x = -0.35; a.up.rotation.z = -a.s*0.12; }); break; }
        case 'sow': { const k = 0.8+0.2*s(t*4); squat(k); T.rotation.x = 0.45; A.forEach((a,i)=>{ a.up.rotation.x = -1.0 - s(t*5+i*3)*0.3; a.lo.rotation.x = -0.3; }); break; }
        case 'harvest': { const k = Math.max(0, s(Math.min(t,1.4)/1.4*Math.PI)); squat(k); T.rotation.x = 0.4*k; const up = t>1.4 ? 1 : 0;
          A.forEach(a=>{ a.up.rotation.x = up ? -2.6 : -1.1*k; a.up.rotation.z = a.s*(up?0.85:0.1); a.lo.rotation.x = -0.25; }); if(up) this.body.position.y = Math.abs(s((t-1.4)*9))*0.09; break; }
        case 'neck': A.forEach(a=>{ a.up.rotation.z = a.s*(0.2+0.18*(1+s(t*2))); a.up.rotation.x = s(t*2+1.5)*0.3; }); H.rotation.z = s(t*0.9)*0.3; break;
        case 'spine': { const k = (1-Math.cos(t*1.25))/2; T.rotation.x = 1.25*k; H.rotation.x = 0.55*k; this.hips.rotation.x = 0.15*k; L.forEach(l=>l.up.rotation.x=-0.15*k); A.forEach(a=>a.up.rotation.x=-1.25*k); break; }
        case 'waist': this.hips.rotation.z = s(t*2)*0.13; this.hips.rotation.y = Math.cos(t*2)*0.3; T.rotation.z = -s(t*2)*0.13; A.forEach(a=>{ a.up.rotation.z = a.s*0.75; a.lo.rotation.z = -a.s*1.55; }); break;
        case 'hip': { const i = s(t*0.8)>0 ? 0 : 1, k = Math.abs(s(t*0.8))**0.4; L[i].up.rotation.x = -1.6*k; L[i].lo.rotation.x = 1.7*k; A.forEach(a=>{ a.up.rotation.x = -0.9*k; a.up.rotation.z = -a.s*0.1*k; a.lo.rotation.x = -0.7*k; }); break; }
        case 'knee': { const k = (1-Math.cos(t*1.8))/2*0.8; squat(k); T.rotation.x = 0.28*k; A.forEach(a=>{ a.up.rotation.x = -1.5*k; }); break; }
        case 'foot': { const k = (1-Math.cos(t*2.4))/2; this.body.position.y = 0.11*k; A.forEach(a=>a.up.rotation.z = a.s*0.45); break; }
        case 'breath': { const k = (1-Math.cos(t*1.15))/2; T.scale.set(1+0.13*k,1+0.03*k,1+0.12*k).multiplyScalar(D.torso); A.forEach(a=>{ a.up.rotation.z = a.s*(0.55+0.25*k); a.lo.rotation.z = -a.s*1.7; a.lo.rotation.x = -0.5; }); H.rotation.x = -0.1*k; break; }
        case 'full': { const k = Math.min(1,t/1.2); A.forEach(a=>{ a.up.rotation.z = a.s*(0.14+2.1*k); }); T.rotation.z = s(t*1.2)*0.2*k; this.body.position.y = 0.04*k; break; }
        case 'joy': A.forEach(a=>{ a.up.rotation.z = a.s*2.0; a.lo.rotation.z = a.s*0.3*s(t*12); }); this.body.position.y = Math.abs(s(t*6))*0.22; break;
        default: /* 立ち姿：呼吸とときどき手を振る */
          T.scale.y = D.torso*(1 + s(t*2.2)*0.012); H.rotation.z = s(t*0.7)*0.05; H.rotation.y = s(t*0.45)*(this.clasp?0.08:0.22);
          A.forEach(a=>a.up.rotation.x = wave*0.04);
          if(this.clasp) A.forEach(a=>{ a.up.rotation.set(-0.42,0,a.s*0.02); a.lo.rotation.set(-0.25,0,-a.s*0.74); });
          else if(t%11 > 8.6){ A[1].up.rotation.z = 1.75; A[1].lo.rotation.z = 0.7 + s(t*9)*0.35; }
      }
      if(this.duration && t > this.duration){ const f = this.done; this.rest(); f && f(); }
      if(['idle','joy','neck','spine','waist','hip','knee','foot','breath','full'].includes(this.anim)) this.facing = (this.view||0) + (this.anim==='spine'||this.anim==='knee' ? 0.6 : 0);
    }
    this.held.visible = this.anim==='idle' || this.anim==='walk';
    if(this.held.visible){
      if(this.item==='mat'){ A[0].up.rotation.set(0.1,0,-0.42); A[0].lo.rotation.set(-0.5,0,0.2); }
      else if(HANDHELD.includes(this.item)) A.forEach(a=>{ a.up.rotation.set(-0.5,0,a.s*0.08); a.lo.rotation.set(-0.85,0,-a.s*0.45); });
    }
    let diff = this.facing - this.root.rotation.y;
    diff = Math.atan2(s(diff), Math.cos(diff));
    this.root.rotation.y += diff*Math.min(1, dt*9);
  }
}
