/* 分身。お手本の絵を1枚の立ち絵として立たせ、傾き・弾み・伸び縮みで動きを表す。 */
'use strict';
const PX = 0.0056;                       // 絵の1ドットの大きさ
/* 子どもの体型：あごより上（頭）はそのまま、胴と脚だけを短く細くする。NECK は各人のあごの高さ（絵のドット） */
const NECK = [190,183,190,196,185,182,188,188,185,185];
const CHILD = {long:0.6, wide:0.8};
const figureImg = FIGURES.map(f => { const img = new Image(); img.src = f.src; return img; });
const childH = n => Math.round(NECK[n] + (FIGURES[n].h-NECK[n])*CHILD.long);
function childCanvas(n){
  const {w,h} = FIGURES[n], img = figureImg[n], neck = NECK[n], cv = document.createElement('canvas');
  cv.width = w; cv.height = childH(n);
  const x = cv.getContext('2d');
  x.drawImage(img, 0,0,w,neck, 0,0,w,neck);
  for(let y=neck; y<cv.height; y++){
    const sy = neck + (y-neck)/CHILD.long, dw = w*(1-(1-CHILD.wide)*Math.min(1,(y-neck)/22));
    x.drawImage(img, 0,sy,w,Math.min(1/CHILD.long, h-sy), (w-dw)/2,y,dw,1);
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
    this.size = [f.w*k, (child ? childH(n) : f.h)*k];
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
