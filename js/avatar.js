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
function faceGeo(){
  return cached('face', ()=>{
    const g = new THREE.SphereGeometry(1,48,36), p = g.attributes.position;
    for(let i=0;i<p.count;i++){
      const y = p.getY(i), t = Math.max(0,-y);
      p.setXYZ(i, p.getX(i)*0.36*(1-0.2*t*t), y*0.38, p.getZ(i)*0.35*(1-0.05*t*t));
    }
    g.computeVertexNormals();
    return g;
  });
}
/* 前髪の面（頭の少し外側）。下の縁を細かい毛先にする */
function bangsGeo(){
  return cached('bangs', ()=>{
    const N = 72, M = 8, pos = [], nor = [];
    const pt = (i,j) => {
      const u = i/N*2-1, phi = u*1.08, v = j/M;
      const tooth = [0,0.55,1,0.5][i%4], part = Math.exp(-((u-0.04)**2)/0.004)*0.07;
      const low = 0.235 - 0.24*u*u*u*u - 0.08*u*u - tooth*0.03 + part*0.5;           // 毛先の高さ
      const y = 0.385 + (low-0.385)*v;
      const k = Math.sqrt(Math.max(0.02, 1-((y)/0.39)**2));
      const x = Math.sin(phi)*0.403*k, z = Math.cos(phi)*0.375*k + 0.004;
      return [x, y+0.006, z];
    };
    for(let i=0;i<N;i++) for(let j=0;j<M;j++) for(const [a,b] of [[i,j],[i,j+1],[i+1,j+1],[i,j],[i+1,j+1],[i+1,j]]){
      const p = pt(a,b); pos.push(...p);
      const n = new THREE.Vector3(p[0]/0.16, p[1]/0.152, p[2]/0.14).normalize(); nor.push(n.x,n.y,n.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor,3));
    return g;
  });
}
const HIP = 1.02;
class Avatar{
  constructor(){
    this.root = new THREE.Group();
    this.anim = 'idle'; this.t = 0; this.target = null; this.queue = null; this.facing = 0; this.duration = 0;
  }
  build(a){
    for(const c of [...this.root.children]){ disposeGroup(c); }
    const joint = (parent, x,y,z, draw) => {
      const j = new THREE.Group(); j.position.set(x,y,z); parent.add(j);
      if(draw){ const b = new Batch(); draw(b); j.add(b.group()); }
      return j;
    };
    const skin = a.skin, top = a.top, bot = a.bottom, shoe = a.shoes, hair = a.hairColor;
    const twist = a.topStyle==='twist', fold = mix(top,0x000000,0.08), lift = mix(top,0xffffff,0.07);
    this.body = joint(this.root, 0,0,0);
    this.hips = joint(this.body, 0,HIP,0, b=>{
      b.ball(bot, 0,0.02,0, 0.235,0.16,0.19, {seg:16});
    });
    this.legs = [-1,1].map(s=>{
      const up = joint(this.hips, s*0.108,-0.02,0, b=>{ b.rod(bot,[0,0.04,0],[0,-0.46,0],0.11,0.082,{seg:10}); b.ball(bot,0,-0.46,0,0.082); });
      const lo = joint(up, 0,-0.46,0, b=>{
        b.rod(bot,[0,0,0],[0,-0.41,0],0.082,0.062,{seg:10});
        b.ball(shoe, 0,-0.452,0.04, 0.095,0.068,0.145, {gloss:true, seg:14});
        b.box(mix(shoe,0x000000,0.35), 0,-0.497,0.04, 0.17,0.036,0.26, 0.018);
      });
      return {up, lo};
    });
    this.torso = joint(this.hips, 0,0.06,0, b=>{
      b.add(G.cyl(0.78,1,28), top, {pos:[0,0.2,0], scale:[0.255,0.42,0.2], dark:0.08});
      b.ball(top, 0,0.41,0, 0.197,0.11,0.155, {seg:32, dark:0});
      b.ball(top, 0,0.0,0, 0.253,0.06,0.2, {seg:18});
      b.add(G.torus(1,0.2), mix(top,0x000000,0.15), {pos:[0,0.505,0], rot:[Math.PI/2,0,0], scale:0.082});
      b.rod(skin,[0,0.46,0],[0,0.57,0],0.075);
      if(twist){
        /* 裾の中央へ集まるひだと、交差した結び目 */
        for(const s of [-1,1]){
          b.curve(fold, [[s*0.2,0.2,0.13],[s*0.11,0.12,0.19],[0,0.055,0.204]], 0.004, 0.007, {dark:0});
          b.curve(fold, [[s*0.11,0.25,0.165],[s*0.06,0.15,0.192],[0,0.065,0.204]], 0.003, 0.005, {dark:0});
          b.curve(lift, [[s*0.19,0.11,0.15],[s*0.09,0.07,0.198],[-s*0.035,0.012,0.205]], 0.006, 0.01, {dark:0});
        }
        b.ball(top, 0,0.045,0.19, 0.055,0.04,0.035, {dark:0});
      }
      if(a.acc==='scarf'){ b.add(G.torus(1,0.42), 0xd9493f, {pos:[0,0.5,0], rot:[Math.PI/2,0,0], scale:0.12}); b.leaf(0xd9493f,[0.05,0.48,0.13],0.24,0.1,-1.35,{wide:0.3}); }
      if(a.acc==='towel'){ for(const s of [-1,1]) b.box(0xfdfaf2, s*0.11,0.36,0.17, 0.085,0.3,0.04,0.02); b.add(G.torus(1,0.3,Math.PI), 0xfdfaf2, {pos:[0,0.49,0], rot:[-Math.PI/2,0,0], scale:0.13}); }
    });
    this.arms = [-1,1].map(s=>{
      const up = joint(this.torso, s*0.222,0.37,0, b=>{ b.ball(top,0,0,0,0.082); if(twist) b.rod(top,[0,0,0],[0,-0.28,0],0.08,0.056,{seg:10}); else { b.rod(top,[0,0,0],[0,-0.2,0],0.088,0.068,{seg:10}); b.rod(skin,[0,-0.18,0],[0,-0.26,0],0.055); } });
      const lo = joint(up, 0,-0.28,0, b=>{ if(twist){ b.ball(top,0,0,0,0.056); b.rod(top,[0,0,0],[0,-0.21,0],0.056,0.042,{seg:10}); b.add(G.torus(1,0.22), fold, {pos:[0,-0.208,0], rot:[Math.PI/2,0,0], scale:0.039}); } else { b.ball(skin,0,0,0,0.055); b.rod(skin,[0,0,0],[0,-0.21,0],0.055,0.047); } b.ball(skin,0,-0.245,0,0.07,0.075,0.062); b.ball(skin,-s*0.045,-0.22,0.035,0.028); });
      return {up, lo, s};
    });
    this.head = joint(this.torso, 0,0.565,0, b=>{
      const y = 0.34;
      for(const s of [-1,1]){
        b.ball(skin, s*0.375,y-0.04,0, 0.055,0.078,0.045);
        const wink = a.face==='wink' && s===1, calm = a.face==='calm', almond = a.face==='grin';
        if(almond){
          /* アーモンド形の目：白目・茶色の瞳・上まぶたの線 */
          b.ball(0xfffaf6, s*0.128,y-0.018,0.324, 0.068,0.043,0.022, {dark:0, seg:20});
          b.ball(0x6a3f28, s*0.126,y-0.018,0.343, 0.037,0.04,0.01, {gloss:true, seg:18});
          b.ball(0x241610, s*0.126,y-0.018,0.351, 0.02,0.023,0.006, {seg:12});
          b.ball(0xffffff, s*0.126+0.013,y-0.003,0.357, 0.01,0.01,0.004, {dark:0, seg:8});
          b.curve(0x3b251b, [[s*0.06,y-0.012,0.35],[s*0.09,y+0.018,0.359],[s*0.13,y+0.027,0.358],[s*0.172,y+0.014,0.34],[s*0.198,y+0.006,0.322]], 0.0065,0.006, {dark:0, seg:6});
          b.curve(mix(skin,0x8a5a40,0.45), [[s*0.085,y-0.048,0.343],[s*0.13,y-0.056,0.344],[s*0.175,y-0.04,0.328]], 0.0035,0.0035, {dark:0, seg:5});
        }
        else if(wink || calm) b.add(G.torus(1,0.24,Math.PI), 0x3a2a24, {pos:[s*0.135,y-0.015,0.333], rot:[0,s*0.36,calm?Math.PI:0], scale:0.052});
        else {
          const r = a.face==='round' ? 1.3 : 1;
          b.ball(0x3a2a24, s*0.135,y-0.01,0.325, 0.04*r,0.058*r,0.025, {gloss:true});
          b.ball(0xffffff, s*0.135+0.012,y+0.018,0.35, 0.013*r,0.015*r,0.008, {dark:0, seg:8});
        }
        if(almond) b.curve(mix(hair,skin,0.25), [[s*0.064,y+0.069,0.344],[s*0.135,y+0.083,0.338],[s*0.2,y+0.075,0.31]], 0.0055,0.0035, {dark:0, seg:5});
        else b.add(G.torus(1,0.16,Math.PI*0.6), mix(hair,0x000000,0.2), {pos:[s*0.14,y+0.03,0.338], rot:[-0.2,s*0.38,Math.PI*0.2], scale:0.08});
        if(almond) b.ball(mix(skin,0xff6a5f,0.16), s*0.2,y-0.095,0.276, 0.046,0.026,0.008, {dark:0}); else b.ball(mix(skin,0xff5f6d,0.38), s*0.22,y-0.1,0.27, 0.055,0.03,0.012, {dark:0});
      }
      b.ball(mix(skin,0xc9704c,0.08), 0,y-0.087,0.336, 0.02,0.015,0.016, {dark:0});
      if(a.face==='grin'){
        const half = cached('halfdisc', ()=>new THREE.CircleGeometry(1,28,Math.PI,Math.PI));
        const m = {rot:[0.3,0,0], dark:0};
        b.add(half, 0xb9514c, {...m, pos:[0,y-0.146,0.328], scale:[0.074,0.043,1]});
        b.add(half, 0xfffdfa, {...m, pos:[0,y-0.147,0.3295], scale:[0.064,0.027,1]});
        b.curve(0xd9705f, [[-0.088,y-0.126,0.32],[-0.04,y-0.146,0.332],[0,y-0.148,0.334],[0.04,y-0.146,0.332],[0.088,y-0.126,0.32]], 0.0055,0.0055, {dark:0, seg:5});
        b.curve(0xd9705f, [[-0.074,y-0.148,0.323],[-0.038,y-0.178,0.32],[0,y-0.187,0.32],[0.038,y-0.178,0.32],[0.074,y-0.148,0.323]], 0.006,0.006, {dark:0, seg:5});
      } else b.add(G.torus(1,0.2,Math.PI*0.7), 0xb04a44, {pos:[0,y-0.105,0.335], rot:[0.25,0,Math.PI*1.15], scale:a.face==='calm'?0.04:0.058});
      this.hair(b, a, y);
      this.headwear(b, a, y);
    });
    this.head.scale.setScalar(0.66);
    /* 顔だけは少し自分で光らせて、下側が草の色で濁らないようにする */
    const face = new THREE.Mesh(faceGeo(), new THREE.MeshLambertMaterial({color:new THREE.Color(skin).multiplyScalar(0.66), emissive:new THREE.Color(skin).multiplyScalar(0.36)}));
    face.position.y = 0.34; face.castShadow = true; this.head.add(face);
    this.can = joint(this.arms[1].lo, 0,-0.29,0.05, b=>{
      b.add(G.cyl(0.85,1,14), 0x5fa9c9, {pos:[0,-0.1,0.08], scale:[0.14,0.22,0.14], gloss:true});
      b.add(G.torus(1,0.18,Math.PI), 0x4b8faf, {pos:[0,0.0,0.08], rot:[0,Math.PI/2,0], scale:0.11});
      b.rod(0x5fa9c9,[0,-0.14,0.18],[0,0.02,0.4],0.035,0.025,{gloss:true});
      b.ball(0x4b8faf,0,0.03,0.42,0.055,0.055,0.035);
    });
    this.can.visible = false;
    this.hoe = joint(this.arms[1].lo, 0,-0.3,0.04, b=>{
      b.rod(0xb07c48,[0,0.12,-0.08],[0,-0.34,0.46],0.028,0.028);
      b.box(0x6d7880, 0,-0.42,0.45, 0.2,0.16,0.035,0.01, {gloss:true});
    });
    this.hoe.visible = false;
  }
  hair(b, a, y){
    const c = a.hairColor, o = {seg:24, dark:0.18};
    const cap = () => {
      b.add(cached('haircap', ()=>new THREE.SphereGeometry(1,28,16,0,Math.PI*2,0,Math.PI*0.36)), c, {pos:[0,y+0.015,-0.005], rot:[-0.12,0,0], scale:[0.415,0.405,0.39], dark:0});
      b.add(cached('hairback', ()=>new THREE.SphereGeometry(1,28,20,Math.PI,Math.PI,0,Math.PI*0.72)), c, {pos:[0,y,-0.01], scale:[0.415,0.4,0.395], dark:0.15});
      if(a.hairStyle!=='wave') for(const [x,s,r] of [[-0.19,1,0.55],[0.0,1.1,0.2],[0.2,0.9,-0.5]]) b.ball(c, x,y+0.265,0.235, 0.17*s,0.078,0.11, {...o, rot:[0.5,0,r]});
    };
    cap();
    if(a.hairStyle==='wave'){
      const light = mix(c,0xffd9b0,0.14), deep = mix(c,0x000000,0.12);
      /* 前髪：生え際は面、眉にかかる先はすき間をあけた細い毛束 */
      b.add(bangsGeo(), c, {pos:[0,y,0], dark:0});
      [-0.235,-0.185,-0.14,-0.098,-0.06,-0.022,0.04,0.078,0.117,0.158,0.2,0.243].forEach((x,i)=>{
        const end = y+0.07-(Math.abs(x)>0.17?(Math.abs(x)-0.17)*0.9:0)+(i%3)*0.012;
        b.add(lockGeo([[x*0.55,y+0.33,0.25],[x*0.88,y+0.23,0.342],[x,y+0.15,0.357],[x*1.07+0.008,end,0.362-Math.abs(x)*0.19]], 0.019, 0.002), i%4===1?light:c, {dark:0});
      });
      /* 耳の横から胸へ、下にいくほど大きく波打つ */
      for(const s of [-1,1]){
        const lock = (col, x0, z0, phase, len, r, amp) => {
          const pts = [[s*0.07,y+0.375,z0*0.3],[s*x0*0.74,y+0.27,z0*0.7],[s*x0*0.97,y+0.08,z0]];
          for(let i=1;i<=12;i++){ const t=i/12, w=Math.sin(t*15+phase)*amp*Math.min(1,t*2.2); pts.push([s*(x0+0.055*Math.sin(t*Math.PI)-0.04*t*t+w), y+0.08-len*t, z0+0.17*Math.min(1,t*1.5)+w*0.5]); }
          b.add(lockGeo(pts, r, 0.004), col, {dark:0});
        };
        lock(deep, 0.34, -0.06, 4.2, 0.9, 0.11, 0.035);
        lock(c, 0.35, 0.04, 0.3, 1.0, 0.085, 0.045);
        lock(light, 0.35, 0.11, 1.0, 0.86, 0.036, 0.052);
        lock(c, 0.31, 0.13, 2.4, 0.97, 0.05, 0.048);
        lock(deep, 0.385, 0.05, 1.9, 0.8, 0.042, 0.05);
        lock(c, 0.275, 0.17, 3.4, 0.72, 0.026, 0.042);
      }
      b.ball(c, 0,y-0.19,-0.19, 0.33,0.42,0.18, o);
      for(let i=-2;i<=2;i++) b.add(lockGeo([[i*0.1,y+0.1,-0.32],[i*0.15+0.04,y-0.2,-0.35],[i*0.14-0.04,y-0.45,-0.32],[i*0.15+0.04,y-0.68,-0.27],[i*0.13-0.02,y-0.86,-0.22]], 0.1, 0.006), i%2?deep:c, {dark:0});
    }
    if(a.hairStyle==='bob') for(const s of [-1,1]){ b.ball(c, s*0.34,y-0.08,-0.03, 0.12,0.27,0.22, o); }
    if(a.hairStyle==='bob') b.ball(c, 0,y-0.12,-0.17, 0.36,0.24,0.24, o);
    if(a.hairStyle==='short') b.ball(c, 0,y+0.05,-0.12, 0.38,0.3,0.3, o);
    if(a.hairStyle==='long'){ b.ball(c, 0,y-0.26,-0.21, 0.34,0.45,0.17, o); for(const s of [-1,1]) b.ball(c, s*0.33,y-0.17,-0.02, 0.11,0.36,0.17, o); }
    if(a.hairStyle==='pony'){ b.ball(c, 0,y+0.16,-0.37, 0.13,0.13,0.13, o); b.ball(0xe58a6a,0,y+0.14,-0.39,0.14,0.055,0.14); b.ball(c, 0,y-0.07,-0.47, 0.15,0.3,0.13, {...o, rot:[0.3,0,0]}); }
    if(a.hairStyle==='bun'){ b.ball(c, 0,y+0.43,-0.1, 0.18,0.16,0.18, o); b.add(G.torus(1,0.18), 0xe9b44c, {pos:[0,y+0.34,-0.08], rot:[Math.PI/2-0.25,0,0], scale:0.14}); }
  }
  headwear(b, a, y){
    if(a.hat==='straw'){
      b.push([0,y+0.29,-0.02],[-0.16,0,0]);
      b.add(G.cyl(0.92,1,28), 0xe8c479, {scale:[0.57,0.035,0.57]});
      b.add(G.torus(1,0.035), 0xd6ac5c, {rot:[Math.PI/2,0,0], scale:0.55});
      b.ball(0xedcd85, 0,0.05,0, 0.34,0.21,0.34, {seg:22});
      b.add(G.cyl(1,1,24), 0xc25a46, {pos:[0,0.075,0], scale:[0.332,0.065,0.332]});
      b.pop();
    }
    if(a.hat==='cap'){ b.add(cached('cap', ()=>new THREE.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI/2)), 0x4d6c9c, {pos:[0,y+0.17,-0.01], scale:[0.42,0.29,0.41]}); b.ball(0x42608e, 0,y+0.19,0.4, 0.22,0.028,0.17); b.ball(0xf4efe4,0,y+0.46,-0.01,0.04); }
    if(a.hat==='beret'){ b.push([0.05,y+0.34,0],[0,0,-0.22]); b.ball(0xa4483f, 0,0,0, 0.42,0.12,0.4, {seg:24}); b.rod(0xa4483f,[0,0.08,0],[0.02,0.17,0],0.022); b.pop(); }
    if(a.hat==='crown') for(let i=0;i<12;i++){ const t=i*TAU/12, x=Math.sin(t)*0.36, z=Math.cos(t)*0.34; b.leaf(0x6aa83f,[x,y+0.27,z],0.14,t+1.6,0.2,{wide:0.4}); flower(b,x,y+0.3,z,[0xffffff,0xff9fb2,0xffd35a][i%3],0.055); }
    if(a.acc==='glasses') for(const s of [-1,1]){ b.add(G.torus(1,0.1), 0x8a6a3a, {pos:[s*0.14,y-0.012,0.372], rot:[0,s*0.3,0], scale:0.096}); b.rod(0x8a6a3a,[s*0.23,y,0.34],[s*0.385,y,0.0],0.008); b.rod(0x8a6a3a,[s*0.045,y,0.385],[0,y+0.01,0.39],0.008); }
    if(a.acc==='flower'){ flower(b, 0.33,y+0.2,0.2, 0xff8f6b, 0.11); b.leaf(0x6aa83f,[0.33,y+0.18,0.19],0.17,2,0.1); }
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
    this.body.position.set(0,0,0); this.hips.position.y = HIP; T.scale.set(1,1,1); this.can.visible = false; if(this.hoe) this.hoe.visible = false;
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
      const squat = k => { this.hips.position.y = HIP - 0.26*k; L.forEach(l=>{ l.up.rotation.x = -0.9*k; l.lo.rotation.x = 1.7*k; }); };
      switch(this.anim){
        case 'water': this.can.visible = true; A[1].up.rotation.x = -0.85; A[1].lo.rotation.x = -0.4 + s(t*4)*0.08; T.rotation.x = 0.16; H.rotation.x = 0.12; break;
        case 'dig': { this.hoe.visible = true; const k = (1+s(t*5.5))/2; T.rotation.x = 0.42-0.3*k; squat(0.35*(1-k)); A.forEach(a=>{ a.up.rotation.x = -0.45-1.5*k; a.lo.rotation.x = -0.35; a.up.rotation.z = -a.s*0.12; }); break; }
        case 'sow': { const k = 0.8+0.2*s(t*4); squat(k); T.rotation.x = 0.45; A.forEach((a,i)=>{ a.up.rotation.x = -1.0 - s(t*5+i*3)*0.3; a.lo.rotation.x = -0.3; }); break; }
        case 'harvest': { const k = Math.max(0, s(Math.min(t,1.4)/1.4*Math.PI)); squat(k); T.rotation.x = 0.4*k; const up = t>1.4 ? 1 : 0;
          A.forEach(a=>{ a.up.rotation.x = up ? -2.6 : -1.1*k; a.up.rotation.z = a.s*(up?0.35:0.1); a.lo.rotation.x = -0.25; }); if(up) this.body.position.y = Math.abs(s((t-1.4)*9))*0.09; break; }
        case 'neck': A.forEach(a=>{ a.up.rotation.z = a.s*(0.2+0.18*(1+s(t*2))); a.up.rotation.x = s(t*2+1.5)*0.3; }); H.rotation.z = s(t*0.9)*0.3; break;
        case 'spine': { const k = (1-Math.cos(t*1.25))/2; T.rotation.x = 1.25*k; H.rotation.x = 0.55*k; this.hips.rotation.x = 0.15*k; L.forEach(l=>l.up.rotation.x=-0.15*k); A.forEach(a=>a.up.rotation.x=-1.25*k); break; }
        case 'waist': this.hips.rotation.z = s(t*2)*0.13; this.hips.rotation.y = Math.cos(t*2)*0.3; T.rotation.z = -s(t*2)*0.13; A.forEach(a=>{ a.up.rotation.z = a.s*0.75; a.lo.rotation.z = -a.s*1.55; }); break;
        case 'hip': { const i = s(t*0.8)>0 ? 0 : 1, k = Math.abs(s(t*0.8))**0.4; L[i].up.rotation.x = -1.6*k; L[i].lo.rotation.x = 1.7*k; A.forEach(a=>{ a.up.rotation.x = -0.9*k; a.up.rotation.z = -a.s*0.1*k; a.lo.rotation.x = -0.7*k; }); break; }
        case 'knee': { const k = (1-Math.cos(t*1.8))/2*0.8; squat(k); T.rotation.x = 0.28*k; A.forEach(a=>{ a.up.rotation.x = -1.5*k; }); break; }
        case 'foot': { const k = (1-Math.cos(t*2.4))/2; this.body.position.y = 0.11*k; A.forEach(a=>a.up.rotation.z = a.s*0.45); break; }
        case 'breath': { const k = (1-Math.cos(t*1.15))/2; T.scale.set(1+0.13*k,1+0.03*k,1+0.12*k); A.forEach(a=>{ a.up.rotation.z = a.s*(0.55+0.25*k); a.lo.rotation.z = -a.s*1.7; a.lo.rotation.x = -0.5; }); H.rotation.x = -0.1*k; break; }
        case 'full': { const k = Math.min(1,t/1.2); A.forEach(a=>{ a.up.rotation.z = a.s*(0.14+2.75*k); }); T.rotation.z = s(t*1.2)*0.2*k; this.body.position.y = 0.04*k; break; }
        case 'joy': A.forEach(a=>{ a.up.rotation.z = a.s*2.4; a.lo.rotation.z = a.s*0.3*s(t*12); }); this.body.position.y = Math.abs(s(t*6))*0.22; break;
        default: /* 立ち姿：呼吸とときどき手を振る */
          T.scale.y = 1 + s(t*2.2)*0.012; H.rotation.z = s(t*0.7)*0.05; H.rotation.y = s(t*0.45)*(this.clasp?0.08:0.22);
          A.forEach(a=>a.up.rotation.x = wave*0.04);
          if(this.clasp) A.forEach(a=>{ a.up.rotation.set(-0.42,0,a.s*0.02); a.lo.rotation.set(-0.25,0,-a.s*0.74); });
          else if(t%11 > 8.6){ A[1].up.rotation.z = 2.3; A[1].lo.rotation.z = 0.5 + s(t*9)*0.35; }
      }
      if(this.duration && t > this.duration){ const f = this.done; this.rest(); f && f(); }
      if(['idle','joy','neck','spine','waist','hip','knee','foot','breath','full'].includes(this.anim)) this.facing = (this.view||0) + (this.anim==='spine'||this.anim==='knee' ? 0.6 : 0);
    }
    let diff = this.facing - this.root.rotation.y;
    diff = Math.atan2(s(diff), Math.cos(diff));
    this.root.rotation.y += diff*Math.min(1, dt*9);
  }
}
