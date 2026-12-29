/* 分身。お手本の絵を1枚の立ち絵として立たせ、傾き・弾み・伸び縮みで動きを表す。 */
'use strict';
const PX = 0.0056;                       // 絵の1ドットの大きさ
/* 子ども：顔は目を大きく、目鼻を下げ、ほっぺをふっくら。あごより下の胴と脚は短く細くする。数字はすべて絵のドット */
const NECK = [190,183,190,196,185,182,188,200,185,185];
const CHILD = {long:0.6, wide:0.78, pad:30};
/* 左目・右目・口の中心 */
const FACE = [[117,117,188,105,163,138], [87,108,160,97,131,125], [103,106,173,90,147,125], [122,121,193,106,165,142], [118,113,185,98,162,135],
  [110,120,188,107,160,138], [106,95,178,76,155,117], [115,117,183,95,163,137], [92,118,165,95,140,132], [125,115,197,94,172,132]];
/* ひげのある人は、子どもではひげを消す。囲みの中を、すぐ上の肌の色で塗り直す */
const BEARD = {7:[[66,174],[100,176],[140,168],[174,150],[204,138],[224,146],[224,166],[206,190],[176,202],[120,202],[84,196],[66,188]]};
function shave(x, w, h, poly){
  const im = x.getImageData(0,0,w,h), d = im.data;
  const xs = poly.map(p=>p[0]), from = Math.min(...xs), to = Math.max(...xs), span = [], tone = [];
  for(let px=from; px<=to; px++){
    const cut = [];
    for(let i=0;i<poly.length;i++){
      const [x0,y0] = poly[i], [x1,y1] = poly[(i+1)%poly.length];
      if((x0<=px && px<x1) || (x1<=px && px<x0)) cut.push(y0+(y1-y0)*(px-x0)/(x1-x0));
    }
    if(cut.length<2) continue;
    const top = Math.round(Math.min(...cut)), c = [0,0,0]; let n = 0;
    for(let y=top-6; y<top; y++){ const i = (y*w+px)*4; if(d[i+3]>200 && d[i]>170){ c[0]+=d[i]; c[1]+=d[i+1]; c[2]+=d[i+2]; n++; } }
    span[px] = [top, Math.round(Math.max(...cut))];
    if(n) tone[px] = c.map(v=>v/n);
  }
  for(let px=from; px<=to; px++){
    if(!span[px]) continue;
    const c = [0,0,0]; let n = 0;
    for(let k=-8;k<=8;k++) if(tone[px+k]){ tone[px+k].forEach((v,j)=>c[j]+=v); n++; }
    if(!n) continue;
    const [top,bot] = span[px];
    for(let y=top;y<=bot;y++){
      const i = (y*w+px)*4, t = (y-top)/Math.max(1,bot-top);
      /* 服の黄色と、ほぼ透明な所はそのまま */
      if(d[i+3]<40 || (y>192 && d[i]<72) || (y>182 && d[i+1]>d[i]*0.69 && d[i+2]<d[i+1]*0.5)) continue;
      const soft = Math.min(1, (y-top)/4);
      for(let j=0;j<3;j++) d[i+j] = d[i+j]*(1-soft) + c[j]/n*(1-0.13*t*t)*soft;
    }
  }
  x.putImageData(im,0,0);
}
const bump = q => q<1 ? (1-q)*(1-q) : 0;
/* 頭の部分をゆがめて、子どもらしい顔にする */
function babyFace(n, src, w, h){
  const [ax,ay,bx,by,mx,my] = FACE[n], neck = NECK[n], pad = CHILD.pad;
  const fx = (ax+bx+mx)/3, fy = (ay+by+my)/3, grow = n===4 ? 0.22 : 0.37, drop = 11;
  const out = document.createElement('canvas'); out.width = w+pad*2; out.height = neck;
  const o = out.getContext('2d'), im = o.createImageData(out.width, neck), d = im.data;
  const s = src.getContext('2d').getImageData(0,0,w,h).data;
  for(let Y=0; Y<neck; Y++) for(let X=0; X<out.width; X++){
    /* 首の近くでは元の形に戻して、体とつながるようにする */
    const keep = Math.min(1, (neck-Y)/16);
    let x = X-pad, y = Y;
    x = fx + (x-fx)/(1 + 0.2*keep*bump(((y-my)/58)**2));
    y -= drop*keep*bump(((x-fx)**2+(y-fy)**2)/(88*88));
    for(const [ex,ey] of [[ax,ay+drop],[bx,by+drop]]){
      const f = 1 - grow*bump(((x-ex)**2+(y-ey)**2)/(38*38));
      x = ex+(x-ex)*f; y = ey+(y-ey)*f;
    }
    const x0 = Math.floor(x), y0 = Math.floor(y), u = x-x0, v = y-y0;
    let r = 0, g = 0, b = 0, al = 0;
    for(const [i,j,wt] of [[0,0,(1-u)*(1-v)],[1,0,u*(1-v)],[0,1,(1-u)*v],[1,1,u*v]]){
      const px = x0+i, py = y0+j; if(px<0||py<0||px>=w||py>=h) continue;
      const k = (py*w+px)*4, a = s[k+3]*wt; r += s[k]*a; g += s[k+1]*a; b += s[k+2]*a; al += a;
    }
    if(!al) continue;
    const k = (Y*out.width+X)*4; d[k] = r/al; d[k+1] = g/al; d[k+2] = b/al; d[k+3] = al;
  }
  o.putImageData(im,0,0);
  /* ほっぺの赤み */
  o.globalCompositeOperation = 'source-atop';
  for(const [ex,side] of [[ax,-1],[bx,1]]){
    const cx = ex+side*14+pad, cy = (side<0 ? ay : by)+drop+32, g = o.createRadialGradient(cx,cy,0,cx,cy,22);
    g.addColorStop(0,'rgba(255,86,90,0.5)'); g.addColorStop(1,'rgba(255,96,90,0)');
    o.fillStyle = g; o.fillRect(cx-22,cy-22,44,44);
  }
  return out;
}
const figureImg = FIGURES.map(f => { const img = new Image(); img.src = f.src; return img; });
const childH = n => Math.round(NECK[n] + (FIGURES[n].h-NECK[n])*CHILD.long);
const childW = n => FIGURES[n].w + CHILD.pad*2;
function childCanvas(n){
  const {w,h} = FIGURES[n], neck = NECK[n], src = document.createElement('canvas'), cv = document.createElement('canvas');
  src.width = w; src.height = h;
  const sx_ = src.getContext('2d', {willReadFrequently:true});
  sx_.drawImage(figureImg[n], 0,0);
  if(BEARD[n]) shave(sx_, w, h, BEARD[n]);
  cv.width = childW(n); cv.height = childH(n);
  const x = cv.getContext('2d');
  x.drawImage(babyFace(n, src, w, h), 0,0);
  for(let y=neck; y<cv.height; y++){
    const sy = neck + (y-neck)/CHILD.long, dw = w*(1-(1-CHILD.wide)*Math.min(1,(y-neck)/22));
    x.drawImage(src, 0,sy,w,Math.min(1/CHILD.long, h-sy), (cv.width-dw)/2,y,dw,1);
  }
  return cv;
}
const figureTex = {};
function textureOf(n, child){
  const key = n+(child?'c':'');
  if(!figureTex[key]){
    const img = figureImg[n], tex = new THREE.Texture(img);
    tex.encoding = THREE.sRGBEncoding;
    const ready = () => { if(child) tex.image = childCanvas(n); tex.needsUpdate = true; };
    if(img.complete && img.naturalWidth) ready(); else img.addEventListener('load', ready);
    figureTex[key] = tex;
  }
  return figureTex[key];
}
/* 選ぶ画面の小さな絵 */
const childSrc = [];
function figureSrc(n, child){
  if(!child || !figureImg[n].naturalWidth) return FIGURES[n].src;
  return childSrc[n] || (childSrc[n] = childCanvas(n).toDataURL());
}
class Avatar{
  constructor(){
    this.root = new THREE.Group();
    this.anim = 'idle'; this.t = 0; this.target = null; this.facing = 0; this.duration = 0; this.light = 0xffffff;
    this.size = [1,1];
  }
  build(a){
    for(const c of [...this.root.children]){ if(c.isSprite){ c.material.dispose(); c.removeFromParent(); } else disposeGroup(c); }
    const n = FIGURES[a.figure] ? a.figure : DEFAULT_AVATAR.figure, f = FIGURES[n], child = a.age==='child', k = PX*(child ? 0.9 : 1);
    this.size = [(child ? childW(n) : f.w)*k, (child ? childH(n) : f.h)*k];
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({map:textureOf(n, child), alphaTest:0.45, toneMapped:false}));
    this.sprite.center.set(0.5, 0.012);
    this.sprite.scale.set(...this.size, 1);
    this.sprite.material.color.set(this.light);
    this.root.add(this.sprite);
    /* 足もとの影 */
    const shade = new THREE.Mesh(new THREE.CircleGeometry(0.36, 24), new THREE.MeshBasicMaterial({color:0x1d2a12, transparent:true, opacity:0.22, depthWrite:false}));
    shade.rotation.x = -Math.PI/2; shade.position.y = 0.03; shade.scale.set(1.15, 0.75, 1); this.root.add(shade);
    const tool = draw => { const g = new THREE.Group(), b = new Batch(); draw(b); g.add(b.group()); g.visible = false; this.root.add(g); return g; };
    this.can = tool(b=>{
      b.add(G.cyl(0.85,1,14), 0x5fa9c9, {pos:[0,0,0], scale:[0.17,0.27,0.17], gloss:true});
      b.add(G.torus(1,0.18,Math.PI), 0x4b8faf, {pos:[0,0.12,0], rot:[0,0,0], scale:0.14});
      b.rod(0x5fa9c9,[0.1,-0.03,0],[0.38,0.17,0],0.042,0.03,{gloss:true});
      b.ball(0x4b8faf,0.4,0.19,0,0.065);
    });
    this.hoe = tool(b=>{
      b.rod(0xb07c48,[0,0.55,0],[0,-0.32,0],0.035,0.035);
      b.box(0x6d7880, 0.08,-0.36,0, 0.26,0.18,0.045,0.012, {gloss:true});
    });
  }
  /* 時間帯に合わせて、絵の明るさを変える */
  tint(color){ this.light = color; this.sprite?.material.color.set(color); }
  play(anim, seconds=2.2, done){ this.anim = anim; this.t = 0; this.duration = seconds; this.done = done; this.target = null; }
  walkTo(x,z, then){
    this.target = new THREE.Vector3(x,0,z); this.anim = 'walk'; this.then = then; this.duration = 0; this.done = null;
  }
  rest(){ this.anim='idle'; this.target=null; this.then=null; this.done=null; this.duration=0; }
  update(dt){
    if(!this.sprite) return;
    this.t += dt;
    const t = this.t, s = Math.sin;
    let lift = 0, tilt = 0, wide = 1, tall = 1 + s(t*2.2)*0.008;
    this.can.visible = this.hoe.visible = false;
    const squash = k => { tall *= 1-k; wide *= 1+k*0.5; };

    if(this.anim==='walk' && this.target){
      const p = this.root.position, d = this.target.clone().sub(p); d.y = 0;
      const len = d.length();
      if(len < 0.08){ const f = this.then; this.rest(); f && f(); }
      else p.addScaledVector(d.normalize(), Math.min(len, dt*2.6));
      lift = Math.abs(s(t*8.5))*0.09; tilt = s(t*8.5)*0.055;
    } else {
      const wave = w => (1-Math.cos(t*w))/2;
      switch(this.anim){
        case 'water': this.can.visible = true; tilt = -0.1 + s(t*4)*0.02; break;
        case 'dig': this.hoe.visible = true; tilt = s(t*5.5)*0.13; squash((1+s(t*5.5))*0.04); break;
        case 'sow': squash(0.14 + 0.04*s(t*6)); tilt = s(t*4)*0.05; break;
        case 'harvest': if(t<1.4) squash(0.18*s(t/1.4*Math.PI)); else { lift = Math.abs(s((t-1.4)*9))*0.16; } break;
        case 'joy': lift = Math.abs(s(t*6))*0.26; squash(0.05*Math.max(0, Math.cos(t*12))); break;
        case 'neck': tilt = s(t*0.9)*0.09; break;
        case 'spine': squash(0.2*wave(1.25)); break;
        case 'waist': tilt = s(t*2)*0.13; break;
        case 'hip': tilt = (s(t*0.8)>0 ? 1 : -1)*0.11*Math.abs(s(t*0.8))**0.4; break;
        case 'knee': squash(0.17*wave(1.8)); break;
        case 'foot': lift = 0.13*wave(2.4); break;
        case 'breath': wide *= 1+0.07*wave(1.15); tall *= 1+0.025*wave(1.15); break;
        case 'full': tall *= 1+0.08*Math.min(1,t/1.2); tilt = s(t*1.2)*0.1; break;
      }
      if(this.duration && t > this.duration){ const f = this.done; this.rest(); f && f(); }
    }
    this.sprite.position.y = lift;
    this.sprite.material.rotation = tilt;
    this.sprite.scale.set(this.size[0]*wide, this.size[1]*tall, 1);
    /* 道具は、見ている向きの手前の横に出す */
    const view = this.view||0, side = (g, x, y) => { g.position.set(Math.cos(view)*x + s(view)*0.3, y, -s(view)*x + Math.cos(view)*0.3); };
    const h = this.size[1];
    side(this.can, 0.55, h*0.3); this.can.rotation.set(0, view, -0.35 + s(t*4)*0.06);
    side(this.hoe, 0.6, h*0.24); this.hoe.rotation.set(0, view, 0.5*s(t*5.5));
  }
}
