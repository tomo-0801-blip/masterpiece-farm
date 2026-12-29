/* 形づくりの道具。多くの部品を1つのメッシュにまとめて、スマホでも軽く描く。 */
'use strict';
THREE.ColorManagement.legacyMode = false;

const WIND = { value: 0 };

function addWind(mat){
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = WIND;
    sh.vertexShader = 'attribute float sway;\nuniform float uTime;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float ph = position.x*1.3 + position.z*1.7;
       transformed.x += (sin(uTime*1.5+ph) + 0.4*sin(uTime*3.1+ph*2.0)) * sway * 0.05;
       transformed.z += cos(uTime*1.1+ph) * sway * 0.035;`);
  };
  return mat;
}
const MAT = {
  soft: addWind(new THREE.MeshLambertMaterial({vertexColors:true, side:THREE.DoubleSide})),
  gloss: addWind(new THREE.MeshPhongMaterial({vertexColors:true, shininess:55, specular:0x555555}))
};

const _cache = new Map();
function cached(key, make){
  let g = _cache.get(key);
  if(!g){ g = make(); if(g.index) g = g.toNonIndexed(); _cache.set(key, g); }
  return g;
}
const G = {
  sphere:(seg=12)=>cached('s'+seg, ()=>new THREE.SphereGeometry(1, seg, Math.max(6, seg*0.7|0))),
  cyl:(rt, rb, seg=10)=>cached(`c${rt}_${rb}_${seg}`, ()=>new THREE.CylinderGeometry(rt, rb, 1, seg)),
  cone:(seg=10)=>cached('n'+seg, ()=>new THREE.ConeGeometry(1, 1, seg)),
  torus:(r, t, arc=Math.PI*2)=>cached(`t${r}_${t}_${arc}`, ()=>new THREE.TorusGeometry(r, t, 8, 22, arc)),
  /* 角の丸い箱 */
  rbox:(w,h,d,r=0.08)=>cached(`b${w}_${h}_${d}_${r}`, ()=>{
    r = Math.min(r, w/2, h/2, d/2);
    const g = new THREE.BoxGeometry(w,h,d,4,4,4), p = g.attributes.position, n = g.attributes.normal;
    const inner = [w/2-r, h/2-r, d/2-r], v = new THREE.Vector3(), c = new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);
      const a = [v.x,v.y,v.z].map((x,k)=>{
        const half = [w,h,d][k]/2;
        const t = x/half; // -1,-.5,0,.5,1 の5列を、角に寄せる
        if(Math.abs(t)>0.99) return Math.sign(t)*half;
        if(Math.abs(t)>0.49) return Math.sign(t)*inner[k];
        return 0;
      });
      v.fromArray(a);
      c.set(Math.max(-inner[0],Math.min(inner[0],v.x)), Math.max(-inner[1],Math.min(inner[1],v.y)), Math.max(-inner[2],Math.min(inner[2],v.z)));
      v.sub(c);
      if(v.lengthSq()>1e-8){ v.normalize(); n.setXYZ(i,v.x,v.y,v.z); v.multiplyScalar(r).add(c); }
      else v.copy(c);
      p.setXYZ(i,v.x,v.y,v.z);
    }
    return g;
  }),
  /* 葉。根元が原点、+z方向に長さ1。teethでぎざぎざ、cupで反り返り */
  leaf:(teeth=0, wide=0.34, droop=0.22, cup=0.25)=>cached(`l${teeth}_${wide}_${droop}_${cup}`, ()=>{
    const N = teeth ? teeth*4 : 5, pos = [];
    const half = t => Math.sin(Math.PI*Math.pow(t,0.8))*wide*(teeth ? 0.82+0.3*((t*teeth)%1) : 1);
    const pt = (t,s) => { const w = half(t)*s; return [w, -droop*t*t + Math.abs(s)*cup*half(t) + 0.05*Math.sin(Math.PI*t), t]; };
    for(let i=0;i<N;i++){
      const a=i/N, b=(i+1)/N;
      for(const s of [-1,1]){
        const m0=pt(a,0), m1=pt(b,0), e0=pt(a,s), e1=pt(b,s);
        if(s<0) pos.push(...m0,...e0,...e1, ...m0,...e1,...m1);
        else pos.push(...m0,...e1,...e0, ...m0,...m1,...e1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
    g.computeVertexNormals();
    return g;
  })
};

/* 毎回同じ形になる乱数 */
function rng(seed){ let s = seed*9301+49297; return ()=>{ s = (s*16807) % 2147483647; return (s-1)/2147483646; }; }

const _m = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _v = new THREE.Vector3(),
      _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _c = new THREE.Color(), _c2 = new THREE.Color();

/* ---- 描き込みの模様（色は各部品の色を掛け合わせる） ---- */
const TEX = {
  tile(x,R){ x.fillStyle='#fff'; x.fillRect(0,0,256,256);
    for(let r=0;r<5;r++) for(let k=-1;k<5;k++){ const X=k*64+(r%2)*32, Y=r*51.2;
      const gr=x.createLinearGradient(0,Y,0,Y+51); gr.addColorStop(0,'#a9a9a9'); gr.addColorStop(0.35,'#e9e9e9'); gr.addColorStop(0.9,'#ffffff'); gr.addColorStop(1,'#8a8a8a');
      x.fillStyle=gr; x.beginPath(); x.moveTo(X+1,Y); x.lineTo(X+63,Y); x.lineTo(X+63,Y+38); x.quadraticCurveTo(X+32,Y+58,X+1,Y+38); x.fill();
      x.strokeStyle='rgba(40,40,40,.5)'; x.lineWidth=3; x.stroke(); } },
  wood(x,R){ x.fillStyle='#eee'; x.fillRect(0,0,256,256);
    for(let i=0;i<90;i++){ const y=R()*256; x.strokeStyle=R()>0.3?'rgba(90,55,25,.22)':'rgba(255,255,255,.55)'; x.lineWidth=1+R()*3; x.beginPath(); x.moveTo(0,y); x.bezierCurveTo(80,y+R()*14-7,170,y+R()*14-7,256,y); x.stroke(); }
    for(let y=0;y<=256;y+=64){ x.fillStyle='rgba(60,35,15,.55)'; x.fillRect(0,y-2,256,4); x.fillStyle='rgba(255,255,255,.6)'; x.fillRect(0,y+2,256,2); }
    for(let i=0;i<5;i++){ x.strokeStyle='rgba(80,45,20,.45)'; x.lineWidth=3; x.beginPath(); x.ellipse(R()*256,R()*256,10,4,0,0,7); x.stroke(); } },
  brick(x,R){ x.fillStyle='#e8ded0'; x.fillRect(0,0,256,256);
    for(let r=0;r<8;r++) for(let k=-1;k<5;k++){ const v=200+R()*55|0; x.fillStyle=`rgb(${v},${v*0.95|0},${v*0.9|0})`; x.fillRect(k*64+(r%2)*32+3,r*32+3,58,26); x.fillStyle='rgba(0,0,0,.18)'; x.fillRect(k*64+(r%2)*32+3,r*32+24,58,5); } },
  stone(x,R){ x.fillStyle='#9a958c'; x.fillRect(0,0,256,256);
    for(let r=0;r<4;r++) for(let k=-1;k<4;k++){ const X=k*85+(r%2)*42+R()*8, Y=r*64+R()*5, v=215+R()*40|0;
      x.fillStyle=`rgb(${v},${v-4},${v-10})`; x.beginPath(); x.roundRect(X+3,Y+3,78,57,18); x.fill();
      x.fillStyle='rgba(255,255,255,.55)'; x.beginPath(); x.roundRect(X+10,Y+7,55,10,5); x.fill(); } },
  plaster(x,R){ x.fillStyle='#f6f6f6'; x.fillRect(0,0,256,256);
    for(let i=0;i<900;i++){ const v=R()>0.5?255:214; x.fillStyle=`rgba(${v},${v},${v},.7)`; x.beginPath(); x.arc(R()*256,R()*256,1+R()*5,0,7); x.fill(); } },
  dirt(x,R){ x.fillStyle='#e6e6e6'; x.fillRect(0,0,256,256);
    for(let y=30;y<256;y+=62){ x.strokeStyle='rgba(90,50,20,.3)'; x.lineWidth=7; x.beginPath(); x.moveTo(0,y); for(let X=0;X<=256;X+=32) x.lineTo(X,y+(X%256?R()*16-8:0)); x.stroke(); }
    for(let i=0;i<150;i++){ const X=R()*256,Y=R()*256,r=2+R()*9; x.fillStyle='rgba(70,35,10,.28)'; x.beginPath(); x.ellipse(X,Y+2,r,r*0.7,0,0,7); x.fill(); x.fillStyle=R()>0.4?'#fff':'#cdcdcd'; x.beginPath(); x.ellipse(X,Y,r,r*0.66,0,0,7); x.fill(); } },
  grass(x,R){ x.fillStyle='#e4e4e4'; x.fillRect(0,0,256,256);
    for(let i=0;i<700;i++){ const X=R()*256,Y=R()*256,h=5+R()*11; x.strokeStyle=R()>0.45?'#ffffff':'#a9b59a'; x.lineWidth=2.5; x.lineCap='round'; x.beginPath(); x.moveTo(X,Y); x.lineTo(X+R()*6-3,Y-h); x.stroke(); } }
};
const TEX_SCALE = {tile:0.75, wood:0.9, brick:1.3, stone:0.8, plaster:0.45, dirt:0.6, grass:0.7};
const _texMat = {};
function texMat(name){
  if(!_texMat[name]){
    const t = canvasTex(256,256, x=>TEX[name](x, rng(name.length*13+name.charCodeAt(0))));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    _texMat[name] = addWind(new THREE.MeshLambertMaterial({vertexColors:true, side:THREE.DoubleSide, map:t}));
  }
  return _texMat[name];
}

class Batch{
  constructor(){ this.parts = {soft:{p:[],n:[],c:[],w:[]}, gloss:{p:[],n:[],c:[],w:[]}}; this.stack=[new THREE.Matrix4()]; }
  push(pos=[0,0,0], rot=[0,0,0], scale=1){ this.stack.push(this.top().clone().multiply(mat4(pos,rot,scale))); return this; }
  pop(){ this.stack.pop(); return this; }
  top(){ return this.stack[this.stack.length-1]; }
  /* o: pos, rot, scale, sway, gloss, dark(下側を暗くする量), m(行列を直接指定) */
  add(geo, color, o={}){
    const key = o.tex ? 'tex:'+o.tex : o.gloss?'gloss':'soft';
    const t = this.parts[key] || (this.parts[key] = {p:[],n:[],c:[],w:[],u:[]});
    const lp = o.pos || [0,0,0], ts = o.tex ? TEX_SCALE[o.tex] : 0;
    const m = _m.copy(this.top()).multiply(o.m || mat4(o.pos, o.rot, o.scale));
    _nm.getNormalMatrix(m);
    const P = geo.attributes.position, N = geo.attributes.normal;
    if(!geo.boundingBox) geo.computeBoundingBox();
    const y0 = geo.boundingBox.min.y, yh = (geo.boundingBox.max.y - y0) || 1;
    _c.set(color);
    const dark = o.dark ?? 0.12, sw = o.sway || 0;
    for(let i=0;i<P.count;i++){
      _v.fromBufferAttribute(P,i);
      const f = (1 - dark*(1-(_v.y-y0)/yh)) * (geo.attributes.shade ? geo.attributes.shade.getX(i) : 1);
      if(ts){
        /* 面の向きに合わせて模様を貼る。大きさが変わっても目の細かさは同じ */
        const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i));
        const x = _v.x+lp[0], y = _v.y+lp[1], z = _v.z+lp[2];
        if(o.uv==='slope') t.u.push(z*ts, -x*ts*(lp[0]<0?-1:1));
        else if(ay>=ax && ay>=az) t.u.push(x*ts, z*ts); else if(ax>=az) t.u.push(z*ts, y*ts); else t.u.push(x*ts, y*ts);
      }
      _v.applyMatrix4(m); t.p.push(_v.x,_v.y,_v.z);
      _v.fromBufferAttribute(N,i).applyMatrix3(_nm).normalize(); t.n.push(_v.x,_v.y,_v.z);
      t.c.push(_c.r*f, _c.g*f, _c.b*f);
      t.w.push(sw);
    }
    return this;
  }
  ball(color, x,y,z, sx, sy=sx, sz=sx, o={}){ const r = Math.max(sx,sy,sz), seg = r<0.07 ? 6 : r<0.16 ? Math.min(o.seg||8, 8) : o.seg||12;
    return this.add(G.sphere(seg), color, {...o, pos:[x,y,z], scale:[sx,sy,sz]}); }
  box(color, x,y,z, w,h,d, r=0.06, o={}){ return this.add(G.rbox(w,h,d,r), color, {...o, pos:[x,y,z]}); }
  /* 2点を結ぶ丸棒 */
  rod(color, a, b, r0, r1=r0, o={}){
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), d.normalize());
    const k = Math.round(r1/r0*20)/20;
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(r0, len, r0));
    return this.add(G.cyl(k,1,o.seg||7), color, {...o, m});
  }
  curve(color, pts, r0, r1, o={}){
    for(let i=0;i<pts.length-1;i++){
      const a = r0+(r1-r0)*i/(pts.length-1), b = r0+(r1-r0)*(i+1)/(pts.length-1);
      this.rod(color, pts[i], pts[i+1], a, b, o);
      this.ball(color, ...pts[i+1], b, b, b, {...o, seg:7});
    }
    return this;
  }
  /* yaw の向きへ、pitch だけ上げた葉 */
  leaf(color, p, len, yaw, pitch=0.3, o={}){
    return this.add(G.leaf(o.teeth||0, o.wide||0.34, o.droop??0.22, o.cup??0.25), color,
      {...o, m: new THREE.Matrix4().compose(_p.fromArray(p), _q.setFromEuler(_e.set(-pitch, yaw, o.roll||0, 'YXZ')), _s.set(len,len,len)), dark:0});
  }
  group(cast=true, receive=true){
    const g = new THREE.Group();
    for(const [k,t] of Object.entries(this.parts)){
      if(!t.p.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(t.p,3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(t.n,3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(t.c,3));
      geo.setAttribute('sway', new THREE.Float32BufferAttribute(t.w,1));
      if(t.u && t.u.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(t.u,2));
      const mesh = new THREE.Mesh(geo, k.startsWith('tex:') ? texMat(k.slice(4)) : MAT[k]); mesh.castShadow = cast; mesh.receiveShadow = receive;
      g.add(mesh);
    }
    return g;
  }
}
function mat4(pos=[0,0,0], rot=[0,0,0], scale=1){
  const s = Array.isArray(scale) ? scale : [scale,scale,scale];
  return new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s));
}
function disposeGroup(g){ if(!g) return; g.traverse(o=>{ if(o.isMesh) o.geometry.dispose(); }); g.removeFromParent(); }
function mix(a,b,t){ return _c2.set(a).lerp(new THREE.Color(b), t).getHex(); }
function canvasTex(w,h,draw){
  const c = document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
}
