/* 分身。関節ごとに部品を分けて、歩く・水やり・種まき・収穫・セルフケアの動きをする。 */
'use strict';
/* 毛束：曲線に沿って、中ほどが太く毛先が細い管 */
function lockGeo(points, r, tip){
  const curve = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const N = 28, M = 10, frames = curve.computeFrenetFrames(N, false), pos = [], nor = [];
  const ring = i => {
    const t = i/N, p = curve.getPointAt(t), R = t<0.5 ? r*(0.2+0.8*Math.sin(t*Math.PI)) : tip+(r-tip)*(1-((t-0.5)*2)**2);
    return [...Array(M+1)].map((_,k)=>{ const a = k/M*TAU, n = frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a)); return {p:p.clone().addScaledVector(n,R), n}; });
  };
  for(let i=0;i<N;i++){
    const A = ring(i), B = ring(i+1);
    for(let k=0;k<M;k++) for(const q of [A[k],B[k],B[k+1], A[k],B[k+1],A[k+1]]){ pos.push(q.p.x,q.p.y,q.p.z); nor.push(q.n.x,q.n.y,q.n.z); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor,3));
  return g;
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
      const cheek = 1 + 0.07*Math.exp(-((y+0.38)**2)/0.09);
      p.setXYZ(i, x*HX*cheek, (y<-0.8 ? -0.8+(y+0.8)*0.7 : y)*HY, z*HZ);
    }
    g.computeVertexNormals();
    return g;
  });
}
/* 前髪の面（頭の少し外側）。low(u) が下の縁の高さ */
function bangsGeo(key, low){
  return cached('bangs_'+key, ()=>{
    const N = 72, M = 8, pos = [], nor = [];
    const pt = (i,j) => {
      const u = i/N*2-1, phi = u*1.12, y = 0.385 + (low(u,i)-0.385)*(j/M);
      const k = Math.sqrt(Math.max(0.02, 1-(y/0.39)**2));
      return [Math.sin(phi)*0.428*k, y+0.008, Math.cos(phi)*0.398*k + 0.004];
    };
    for(let i=0;i<N;i++) for(let j=0;j<M;j++) for(const [a,b] of [[i,j],[i,j+1],[i+1,j+1],[i,j],[i+1,j+1],[i+1,j]]){
      const p = pt(a,b); pos.push(...p);
      const n = new THREE.Vector3(p[0]/0.18, p[1]/0.16, p[2]/0.16).normalize(); nor.push(n.x,n.y,n.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor,3));
    return g;
  });
}
/* 大人と子どもの体の寸法 */
const BODY = { adult:{hip:0.66, thigh:0.27, shin:0.29, torso:1, head:1.14, size:1}, child:{hip:0.50, thigh:0.19, shin:0.21, torso:0.82, head:1.08, size:0.82} };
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
    const wT = man ? 0.235 : 0.21, wH = man ? 0.215 : 0.232;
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
        b.rod(c,[0,0.03,0],[0,-D.thigh,0],0.11*slim,0.09*slim,{seg:14});
        if(!shorts) b.ball(c,0,-D.thigh,0,0.09*slim);
      });
      const lo = joint(up, 0,-D.thigh,0, b=>{
        const c = shorts || skirt ? skin : bot, len = D.shin-0.1;
        b.rod(c,[0,0,0],[0,-len,0],(c===skin?0.072:0.092*slim),(c===skin?0.064:bs==='leggings'?0.064:0.094),{seg:14});
        if(shorts){ b.ball(skin,0,0,0,0.072); b.add(G.torus(1,0.2), mix(bot,0x000000,0.15), {pos:[0,0.03,0], rot:[Math.PI/2,0,0], scale:0.082}); }
        if(bs==='pants') b.add(G.torus(1,0.24), mix(bot,0x000000,0.12), {pos:[0,-len,0], rot:[Math.PI/2,0,0], scale:0.085});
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
        for(const s of [-1,1]){
          b.ball(top, s*wT*0.68,0.2,0.055, wT*0.52,0.25,0.165, {seg:24, dark:0.06});
          b.curve(lift, [[s*0.07,0.46,0.12],[s*0.115,0.34,front-0.005],[s*0.085,0.03,front+0.002]], 0.014,0.014, {dark:0, seg:8});
        }
        b.ball(top, 0,0.22,-0.05, wT*1.06,0.24,0.16, {seg:24});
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
        else if(longSleeve){ b.ball(sleeve,0,0,0,0.084); b.rod(sleeve,[0,0,0],[0,-0.18,0],0.084,0.07,{seg:14}); }
        else { b.ball(sleeve,0,0,0,0.084); b.rod(sleeve,[0,0,0],[0,-0.13,0],0.088,0.074,{seg:14}); b.rod(skin,[0,-0.11,0],[0,-0.18,0],0.055); }
      });
      const lo = joint(up, 0,-0.18,0, b=>{
        if(longSleeve){ b.ball(sleeve,0,0,0,0.07); b.rod(sleeve,[0,0,0],[0,-0.13,0],0.07,0.064,{seg:14}); b.add(G.torus(1,0.3), mix(sleeve,0x000000,0.1), {pos:[0,-0.132,0], rot:[Math.PI/2,0,0], scale:0.054}); }
        else { b.ball(skin,0,0,0,0.054); b.rod(skin,[0,0,0],[0,-0.15,0],0.054,0.048,{seg:12}); }
        /* まるいミトンの手 */
        b.ball(skin,0,-0.19,0,0.074,0.08,0.066,{seg:16}); b.ball(skin,-s*0.048,-0.17,0.032,0.03);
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
      b.ball(skin, s*0.405,y-0.06,-0.02, 0.07,0.092,0.05, {seg:16});
      b.ball(mix(skin,0xe0785a,0.2), s*0.43,y-0.06,0.015, 0.032,0.048,0.022, {dark:0});
      const shut = a.face==='laugh' || a.face==='calm' || (a.face==='wink' && s===1);
      const ex = s*0.145, ey = -0.022, z = surf(ex,ey);
      b.push([ex, y+ey, z], [0.04, s*0.34, 0]);
      if(shut) b.curve(0x3a2418, [[-0.052,a.face==='calm'?0.012:-0.012,0.006],[0,a.face==='calm'?-0.018:0.028,0.016],[0.052,a.face==='calm'?0.012:-0.012,0.006]], 0.011,0.011, {dark:0, seg:8});
      else {
        const k = a.face==='round' ? 1.14 : 1;
        b.ball(0xfffaf4, 0,0,-0.008, 0.064*k,0.074*k,0.022, {dark:0, seg:20});
        b.ball(0x56331f, -s*0.004,-0.002,0.006, 0.05*k,0.064*k,0.018, {gloss:true, seg:20});
        b.ball(0x22130c, -s*0.004,-0.004,0.018, 0.028*k,0.038*k,0.01, {dark:0, seg:14});
        b.ball(0xffffff, 0.018,0.024*k,0.029, 0.017,0.019,0.006, {dark:0, seg:10});
        b.ball(0xffffff, -0.017,-0.026*k,0.028, 0.008,0.008,0.004, {dark:0, seg:8});
        b.curve(0x3a2418, [[-s*0.052,0.046*k,0.012],[0,0.074*k,0.024],[s*0.052,0.05*k,0.012],[s*0.07,0.026,0.004]], man?0.006:0.01, man?0.005:0.008, {dark:0, seg:7});
        if(!man) b.curve(0x3a2418, [[s*0.056,0.044,0.01],[s*0.088,0.062,0.004]], 0.006,0.002, {dark:0, seg:3});
      }
      b.pop();
      const lift = a.face==='laugh' ? 0.012 : 0;
      b.curve(brow, [[s*0.085,y+0.094+lift,surf(0.085,0.094)+0.006],[s*0.145,y+0.116+lift,surf(0.145,0.116)+0.01],[s*0.205,y+0.096+lift,surf(0.205,0.096)+0.006]], man?0.014:0.009, man?0.012:0.008, {dark:0, seg:7});
      b.push([s*0.235, y-0.118, surf(0.235,-0.118)-0.002], [0.3, s*0.7, 0]);
      b.ball(mix(skin,0xff6f61,man?0.22:0.34), 0,0,0, 0.056,0.034,0.01, {dark:0, seg:14});
      b.pop();
    }
    /* 小さな三角の鼻 */
    b.add(G.cone(3), mix(skin,0xe8733f,0.45), {pos:[0,y-0.092,surf(0,-0.092)+0.008], rot:[0.12,Math.PI,Math.PI], scale:[0.036,0.052,0.02], dark:0});
    const my = -0.165, mz = surf(0,my);
    if(open){
      const half = cached('halfdisc', ()=>new THREE.CircleGeometry(1,28,Math.PI,Math.PI));
      b.push([0,y+my+0.022,mz+0.008], [0.42,0,0]);
      b.add(half, 0xa63a34, {pos:[0,0,0], scale:[0.076,0.074,1], dark:0});
      b.add(half, 0xfffdf8, {pos:[0,-0.001,0.002], scale:[0.064,0.022,1], dark:0});
      b.ball(0xef8074, 0,-0.052,0.001, 0.04,0.018,0.004, {dark:0});
      b.pop();
    } else b.curve(0xa4463c, [[-0.055,y+my+0.018,surf(0.055,my)+0.004],[0,y+my-0.016,mz+0.008],[0.055,y+my+0.018,surf(0.055,my)+0.004]], 0.01,0.01, {dark:0, seg:8});
    if(a.acc==='beard') b.curve(mix(a.hairColor,skin,0.5), [[-0.19,-0.215],[-0.11,-0.27],[0,-0.285],[0.11,-0.27],[0.19,-0.215]].map(([x,dy])=>[x,y+dy,surf(x,dy)-0.006]), 0.032,0.032, {dark:0, seg:12});
  }
  hair(b, a, y){
    const c = a.hairColor, o = {seg:24, dark:0.16}, st = a.hairStyle;
    const light = mix(c,0xffd9b0,0.05), deep = mix(c,0x000000,0.08);
    const hatted = ['cap','backcap','straw','beret'].includes(a.hat);
    const lock = (pts, r, col=c, tip=0.006) => b.add(lockGeo(pts.map(p=>[p[0],y+p[1],p[2]]), r, tip), col, {dark:0});
    /* 頭のてっぺんと後ろ */
    b.add(cached('haircap2', ()=>new THREE.SphereGeometry(1,32,18,0,Math.PI*2,0,Math.PI*0.34)), c, {pos:[0,y+0.014,-0.004], rot:[-0.14,0,0], scale:[0.432,0.408,0.404], dark:0});
    b.add(cached('hairback2', ()=>new THREE.SphereGeometry(1,32,22,Math.PI,Math.PI,0,Math.PI*(0.72))), c, {pos:[0,y,-0.008], scale:[0.432,0.405,0.405], dark:0.12});
    const blunt = () => {
      b.add(bangsGeo('blunt', (u,i)=> 0.082 - 0.23*u**6 - (i%6===0?0.022:i%6===1?0.01:0)), c, {pos:[0,y,0], dark:0});
      for(const s of [-1,1]) lock([[s*0.3,0.26,0.22],[s*0.385,0.08,0.19],[s*0.39,-0.1,0.16],[s*0.355,-0.24,0.15]], 0.055);
    };
    const swept = (amp=1) => [[-0.34,-0.05],[-0.24,0.02],[-0.12,0.05],[0.0,0.07],[0.12,0.085],[0.24,0.065],[0.34,-0.01]].forEach(([x,low],i)=>
      lock([[x*0.35-0.06,hatted?0.3:0.41,0.08],[x*0.7-0.03,hatted?0.27:0.34,0.3],[x,0.21*amp,surf(x,0.21)+0.06],[x+0.075,low+0.02,surf(x,0.14)+0.03]], 0.09, i%3===1?light:c));
    const tufts = (n, r, lift) => { for(let i=0;i<n;i++){
      const t = i*2.399, v = (i+0.5)/n, th = v*1.5, ph = t%TAU;
      let x = Math.sin(th)*Math.sin(ph), yy = Math.cos(th), z = Math.sin(th)*Math.cos(ph);
      if((z>0.3 && yy<0.62) || (hatted && yy>0.25)) continue;
      const p0 = [x*0.39, yy*0.37, z*0.36], p1 = [x*0.45+0.035, yy*0.44+0.03, z*0.42], p2 = [x*(0.45+lift)+0.09, yy*(0.4+lift)-0.01, z*(0.42+lift)];
      lock([p0,p1,p2], r, i%4===1?light:i%4===3?deep:c);
    } };
    if(st==='short'){ swept(); tufts(22, 0.085, 0.01); }
    if(st==='spiky'){ tufts(34, 0.082, 0.09); for(let i=-3;i<=3 && !hatted;i++) lock([[i*0.075,0.3,0.25],[i*0.092,0.38,0.32],[i*0.105+0.04,0.47-Math.abs(i)*0.02,0.34]], 0.07, i%2?light:c); }
    if(st==='curly') for(let i=0;i<150;i++){
      const v = (i+0.5)/150, th = Math.acos(1-v*1.55), ph = i*2.399;
      const x = Math.sin(th)*Math.sin(ph), yy = Math.cos(th), z = Math.sin(th)*Math.cos(ph);
      if((z>0.42 && yy<0.56) || (hatted && yy>0.55)) continue;
      b.ball(i%5===1?light:i%5===3?deep:c, x*0.445,y+yy*0.43+0.01,z*0.41, 0.083,0.077,0.083, {seg:12, dark:0});
    }
    if(st==='fluffy'){ swept(0.92); for(const s of [-1,1]) for(const [dz,dy] of [[0.1,0],[-0.08,-0.04],[-0.24,-0.02]]) lock([[s*0.3,0.3+dy,dz],[s*0.46,0.14+dy,dz+0.04],[s*0.43,-0.02+dy,dz+0.02],[s*0.49,-0.1+dy,dz+0.05]], 0.085, dz<0?deep:c); tufts(20, 0.095, 0.03); }
    if(st==='bob'){
      blunt();
      for(const s of [-1,1]){ b.ball(c, s*0.375,y-0.13,-0.05, 0.13,0.24,0.24, o); lock([[s*0.33,0.22,0.02],[s*0.47,-0.02,0.03],[s*0.47,-0.24,0.05],[s*0.34,-0.34,0.09]], 0.1); }
      b.ball(c, 0,y-0.12,-0.17, 0.42,0.25,0.26, o);
    }
    if(st==='bun'){
      blunt();
      b.ball(c, 0,y+0.47,-0.07, 0.17,0.155,0.17, o);
      for(let i=0;i<3;i++) b.add(G.torus(1,0.13), deep, {pos:[0,y+0.43+i*0.045,-0.07], rot:[Math.PI/2+0.3-i*0.3,0,0], scale:0.155-i*0.035});
      for(const s of [-1,1]) lock([[s*0.37,0.12,0.14],[s*0.415,-0.08,0.14],[s*0.385,-0.22,0.17],[s*0.4,-0.31,0.19]], 0.022);
      b.ball(c, 0,y-0.04,-0.14, 0.39,0.27,0.27, o);
    }
    if(st==='pony'){
      swept();
      b.ball(c, 0,y-0.02,-0.14, 0.4,0.3,0.28, o);
      b.ball(c, 0,y+0.2,-0.4, 0.13,0.13,0.13, o); b.ball(0xe58a6a,0,y+0.18,-0.42,0.14,0.055,0.14);
      lock([[0,0.18,-0.46],[0,0.06,-0.58],[0.03,-0.18,-0.55],[0.07,-0.38,-0.45]], 0.14);
      for(const s of [-1,1]) lock([[s*0.34,0.18,0.16],[s*0.41,-0.02,0.15],[s*0.38,-0.2,0.17]], 0.028);
    }
    if(st==='long'){
      blunt();
      b.ball(c, 0,y-0.22,-0.19, 0.41,0.42,0.2, o);
      for(const s of [-1,1]) lock([[s*0.3,0.26,0.02],[s*0.45,-0.02,0.02],[s*0.44,-0.3,0.03],[s*0.36,-0.52,0.08]], 0.12);
    }
    if(st==='wave'){
      b.add(bangsGeo('wave', (u,i)=> 0.235 - 0.24*u**4 - 0.08*u*u - [0,0.55,1,0.5][i%4]*0.03 + Math.exp(-((u-0.04)**2)/0.004)*0.035), c, {pos:[0,y,0], dark:0});
      [-0.245,-0.19,-0.14,-0.095,-0.05,0.04,0.085,0.13,0.18,0.235].forEach((x,i)=>{
        const end = 0.075-(Math.abs(x)>0.17?(Math.abs(x)-0.17)*0.9:0)+(i%3)*0.012;
        lock([[x*0.55,0.34,0.27],[x*0.88,0.24,surf(x*0.88,0.22)+0.045],[x,0.16,surf(x,0.16)+0.032],[x*1.07+0.008,end,surf(x,end)+0.016]], 0.021, i%4===1?light:c, 0.002);
      });
      for(const s of [-1,1]){
        const strand = (col, x0, z0, phase, len, r, amp) => {
          const pts = [[s*0.07,0.385,z0*0.3],[s*x0*0.76,0.28,z0*0.7],[s*x0,0.08,z0]];
          for(let i=1;i<=10;i++){ const t=i/10, w=Math.sin(t*13+phase)*amp*Math.min(1,t*2.2); pts.push([s*(x0+0.05*Math.sin(t*Math.PI)-0.06*t*t+w), 0.08-len*t, z0+0.14*Math.min(1,t*1.5)+w*0.5]); }
          lock(pts, r, col, 0.004);
        };
        strand(deep, 0.36, -0.07, 4.2, 0.66, 0.115, 0.03);
        strand(c, 0.385, 0.04, 0.3, 0.7, 0.085, 0.038);
        strand(light, 0.385, 0.11, 1.0, 0.6, 0.038, 0.042);
        strand(c, 0.35, 0.13, 2.4, 0.66, 0.05, 0.04);
        strand(c, 0.3, 0.16, 3.4, 0.5, 0.028, 0.034);
      }
      b.ball(c, 0,y-0.14,-0.19, 0.37,0.35,0.19, o);
      for(let i=-2;i<=2;i++) lock([[i*0.11,0.1,-0.34],[i*0.16+0.04,-0.16,-0.36],[i*0.15-0.04,-0.38,-0.32],[i*0.14+0.02,-0.55,-0.25]], 0.1, i%2?deep:c);
    }
  }
  headwear(b, a, y){
    if(a.hat==='straw'){
      b.push([0,y+0.3,-0.03],[-0.2,0,0]);
      b.add(G.cyl(0.92,1,32), 0xe8c479, {scale:[0.6,0.04,0.6]});
      for(const r of [0.58,0.5,0.43]) b.add(G.torus(1,0.028), 0xd6ac5c, {pos:[0,0.018,0], rot:[Math.PI/2,0,0], scale:r});
      b.ball(0xedcd85, 0,0.06,0, 0.4,0.23,0.4, {seg:24});
      b.add(G.cyl(1,1,28), 0x7a4a34, {pos:[0,0.085,0], scale:[0.392,0.065,0.392]});
      b.pop();
    }
    if(a.hat==='cap' || a.hat==='backcap'){
      const back = a.hat==='backcap', col = 0x35353b;
      b.push([0,y+0.15,-0.01],[-0.14,back?Math.PI:0,0]);
      b.add(cached('cap2', ()=>new THREE.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2)), col, {scale:[0.485,0.42,0.47], dark:0.1});
      b.add(G.torus(1,0.05), mix(col,0x000000,0.2), {rot:[Math.PI/2,0,0], scale:0.473});
      b.ball(mix(col,0x000000,0.12), 0,back?0.02:0.03,0.47, 0.24,0.032,0.2, {seg:20});
      b.ball(col,0,0.39,0,0.045,0.03,0.045);
      b.pop();
    }
    if(a.hat==='band'){ b.add(G.torus(1,0.11), 0x2f2f34, {pos:[0,y+0.205,-0.005], rot:[Math.PI/2-0.1,0,0], scale:[0.392,0.37,0.5]}); }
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
      for(const s of [-1,1]){ b.ball(0x2b2b2f, s*0.135,0.43,0.155, 0.075,0.085,0.055, {gloss:true, seg:16}); b.ball(0x55555c, s*0.135,0.43,0.2, 0.038,0.045,0.016, {dark:0}); }
    }
  }
  /* 持ち物。hand が true のときは手に持つ物だけ */
  carry(b, a, hand){
    const it = a.item;
    if(hand !== HANDHELD.includes(it)) return;
    if(it==='backpack'){
      b.box(0x35353b, 0,0.2,-0.25, 0.34,0.36,0.17, 0.08);
      b.box(0x46464d, 0,0.12,-0.345, 0.25,0.16,0.05, 0.025);
      for(const s of [-1,1]) b.curve(0x4a382c, [[s*0.13,0.36,-0.2],[s*0.15,0.45,-0.02],[s*0.15,0.36,0.15],[s*0.17,0.17,0.17],[s*0.2,0.07,0.05]], 0.026,0.026, {dark:0, seg:10});
    }
    if(it==='camera'){
      for(const s of [-1,1]) b.curve(0x4a382c, [[s*0.09,0.46,0.08],[s*0.09,0.34,0.18],[s*0.075,0.21,0.21]], 0.015,0.015, {dark:0, seg:8});
      b.box(0x2b2b2f, 0,0.16,0.235, 0.21,0.13,0.08, 0.025);
      b.add(G.cyl(1,1,18), 0x1c1c20, {pos:[0,0.155,0.295], rot:[Math.PI/2,0,0], scale:[0.052,0.05,0.052], gloss:true});
      b.ball(0x5b7fa6, 0,0.155,0.323, 0.03,0.03,0.008, {gloss:true});
      b.box(0xd9d6cc, 0.065,0.235,0.235, 0.045,0.02,0.04, 0.008);
    }
    if(it==='mat'){
      b.push([-0.3,0.1,0.05],[0.55,0,-0.5]);
      b.add(G.cyl(1,1,20), 0xd99aa8, {scale:[0.085,0.52,0.085]});
      for(const e of [-1,1]) b.add(G.torus(1,0.14), 0xb97a8a, {pos:[0,e*0.262,0], rot:[Math.PI/2,0,0], scale:0.052});
      b.pop();
    }
    if(it==='basket'){
      b.add(G.cyl(1,0.78,18), 0xb9844a, {pos:[0,0.09,0.3], scale:[0.17,0.13,0.13]});
      for(const h of [0.05,0.095]) b.add(G.torus(1,0.06), 0x96652f, {pos:[0,h,0.3], rot:[Math.PI/2,0,0], scale:[0.16,0.122,0.16]});
      b.add(G.torus(1,0.12), 0xcf9a5c, {pos:[0,0.155,0.3], rot:[Math.PI/2,0,0], scale:[0.17,0.13,0.17]});
      for(const [x,z,t] of [[-0.08,0.29,0.3],[0.0,0.33,-0.1],[0.08,0.28,-0.35],[0.03,0.26,0.1]]){
        b.rod(0xef8a2c, [x*0.7,0.1,z], [x,0.25,z], 0.018,0.042, {seg:10});
        for(const k of [-1,0,1]) b.leaf(0x5d9a3c, [x,0.25,z], 0.11, k*1.9+t, 1.0, {wide:0.3});
      }
    }
    if(it==='book'){ b.box(0x6b3f3a, 0,0.17,0.255, 0.2,0.26,0.07, 0.015); b.box(0xf4efe4, 0,0.17,0.255, 0.21,0.235,0.045, 0.006); b.box(0x6b3f3a, -0.095,0.17,0.255, 0.035,0.262,0.074, 0.012); }
    if(it==='laptop'){ b.push([0,0.17,0.29],[-0.12,0,0]); b.box(0xaeb4bb, 0,0,0, 0.4,0.26,0.028, 0.012, {gloss:true}); b.box(0x8f959c, 0,0,0.016, 0.34,0.2,0.004, 0.002); b.ball(0xe6e9ec,0,0,0.02,0.024,0.024,0.004,{dark:0}); b.pop(); }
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
