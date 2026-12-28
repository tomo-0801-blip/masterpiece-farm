/* 作物の形。stage 0=種 1=発芽 2=苗 3=成長 4=開花・結実 5=収穫。段階ごとに葉・茎・花・実が増える。 */
'use strict';
const TAU = Math.PI*2;
const LEAF = 0x66ad35, LEAF2 = 0x86c440, STEM = 0x9dbb48;

function seedMound(b, color){
  for(const [x,z] of [[-0.3,0.1],[0.12,-0.2],[0.3,0.26]]){
    b.ball(0x9a6b45, x,0.02,z, 0.17,0.07,0.17);
    b.ball(color||0xf0dca8, x,0.09,z, 0.055,0.04,0.075, {gloss:true});
  }
}
function sprout(b){
  for(const [x,z,r] of [[-0.3,0.1,0.3],[0.15,-0.2,1.7],[0.28,0.28,2.9]]){
    b.ball(0x9a6b45, x,0.02,z, 0.14,0.05,0.14);
    b.rod(STEM, [x,0,z], [x,0.24,z], 0.028, 0.022, {sway:0.2});
    b.leaf(LEAF2, [x,0.23,z], 0.22, r, 0.5, {wide:0.42, sway:0.35});
    b.leaf(LEAF2, [x,0.23,z], 0.22, r+Math.PI, 0.5, {wide:0.42, sway:0.35});
  }
}
/* へた */
function calyx(b, x,y,z, s, color=0x4f8a2c){
  for(let i=0;i<5;i++) b.leaf(color, [x,y,z], s, i*TAU/5+0.3, 0.15, {wide:0.2, droop:0.5});
}
function flower(b, x,y,z, color, s=0.09){
  for(let i=0;i<5;i++) b.leaf(color, [x,y,z], s*1.3, i*TAU/5, 0.45, {wide:0.45, sway:0.4});
  b.ball(0xf5c52c, x,y+0.02,z, s*0.35, s*0.3, s*0.35, {sway:0.4});
}
/* 小葉が並ぶ枝（トマト・ジャガイモ） */
function compound(b, from, yaw, len, size, color, teeth=4){
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const mid = [from[0]+dx*len*0.55, from[1]+len*0.34, from[2]+dz*len*0.55];
  const end = [from[0]+dx*len, from[1]+len*0.3, from[2]+dz*len];
  b.curve(STEM, [from, mid, end], 0.03, 0.014, {sway:0.3});
  b.leaf(color, end, size, yaw, 0.0, {teeth, sway:0.8, droop:0.4});
  b.leaf(color, mid, size*0.75, yaw+1.2, 0.05, {teeth, sway:0.6, droop:0.4});
  b.leaf(color, mid, size*0.75, yaw-1.2, 0.05, {teeth, sway:0.6, droop:0.4});
}

const PLANTS = {
  tomato(b, st, col=0xe8432a){
    const H = [0,0,0.7,1.25,1.65,1.75][st];
    b.curve(STEM, [[0,0,0],[0.03,H*0.35,0.01],[-0.02,H*0.7,0],[0.02,H,0]], 0.065, 0.025, {sway:0.12});
    const n = [0,0,3,5,6,6][st];
    for(let i=0;i<n;i++){
      const y = H*(0.3 + 0.65*i/Math.max(1,n-1));
      compound(b, [0,y,0], i*2.4+0.6, 0.34+0.1*(st>2)-(i/n)*0.12, 0.34+0.04*st, i%3?LEAF:LEAF2);
    }
    compound(b, [0,H,0], 0.5, 0.2, 0.28, LEAF2);
    if(st===4){
      for(const [x,y,z] of [[0.32,0.85,0.2],[-0.3,1.1,0.22],[0.18,1.35,0.25]]) flower(b,x,y,z,0xffd83a);
      for(const [x,y,z] of [[-0.25,0.65,0.3],[0.3,0.55,0.25],[-0.1,0.7,0.34]]) b.ball(0xa9c94a, x,y,z, 0.09,0.085,0.09, {gloss:true, sway:0.2});
    }
    if(st===5){
      for(const [cx,cy,cz] of [[-0.34,0.72,0.28],[0.36,0.6,0.25],[0.08,1.15,0.34]]){
        b.curve(STEM, [[0,cy+0.3,0],[cx,cy+0.2,cz]], 0.025, 0.018, {sway:0.15});
        for(const [ox,oy,oz] of [[-0.12,0,0.02],[0.12,-0.04,0.06],[0.01,-0.15,-0.03]]){
          b.ball(col, cx+ox,cy+oy,cz+oz, 0.155,0.14,0.155, {gloss:true, sway:0.15, seg:16});
          calyx(b, cx+ox,cy+oy+0.135,cz+oz, 0.1);
        }
      }
    }
  },
  carrot(b, st, col=0xf5801f){
    const spots = [[-0.34,0.2],[0.34,0.14],[0,-0.3]];
    const len = [0,0,0.35,0.55,0.68,0.75][st], fr = [0,0,3,5,6,7][st];
    spots.forEach(([x,z],k)=>{
      for(let i=0;i<fr;i++){
        const a = i*TAU/fr + k, tip = [x+Math.sin(a)*len*0.4, len, z+Math.cos(a)*len*0.4];
        b.curve(LEAF, [[x,0.05,z],[x+Math.sin(a)*len*0.14, len*0.65, z+Math.cos(a)*len*0.14], tip], 0.018, 0.008, {sway:0.6*len});
        for(let j=1;j<=3;j++){
          const t = 0.35+j*0.2, p = [x+(tip[0]-x)*t*0.9, len*t, z+(tip[2]-z)*t*0.9];
          b.leaf(i%2?LEAF2:LEAF, p, len*0.28, a+1, 0.6, {teeth:3, wide:0.25, sway:len*t});
          b.leaf(i%2?LEAF2:LEAF, p, len*0.28, a-1, 0.6, {teeth:3, wide:0.25, sway:len*t});
        }
        b.leaf(LEAF2, tip, len*0.3, a, 0.7, {teeth:3, sway:len});
      }
      if(st>=4){
        const up = st===5 ? 0.16 : 0.0, r = st===5 ? 0.17 : 0.12;
        b.ball(col, x,up,z, r, r*1.15, r, {gloss:true, seg:14});
        for(const h of [-0.3,0.25]) b.add(G.torus(1,0.05), mix(col,0x000000,0.2), {pos:[x,up+h*r,z], rot:[Math.PI/2,0,0], scale:r*(h<0?0.98:0.97)});
      }
    });
  },
  broccoli(b, st){
    const n = [0,0,4,7,9,9][st], s = [0,0,0.4,0.6,0.7,0.75][st];
    for(let i=0;i<n;i++){
      const a = i*2.4, p = [Math.sin(a)*0.06, 0.08+i*0.015, Math.cos(a)*0.06];
      b.leaf(i%2?0x5f9e6a:0x4f8f5c, p, s*(1-i*0.02), a, 0.45+(i/n)*0.5, {wide:0.38, teeth:2, sway:0.25, cup:0.45});
    }
    if(st>=3){
      const h = [0,0,0,0.3,0.5,0.6][st], r = [0,0,0,0.14,0.26,0.36][st];
      b.rod(0xa8c96b, [0,0,0], [0,h,0], 0.1, 0.07);
      const R = rng(7);
      for(let i=0;i<34;i++){
        const a = R()*TAU, d = Math.sqrt(R())*r, y = h + (1-(d/r)**2)*r*0.55;
        const fr = r*(0.24+R()*0.12);
        b.ball(mix(0x3f7f35,0x66a040,R()), Math.sin(a)*d, y, Math.cos(a)*d, fr, fr*0.9, fr, {seg:9, dark:0.3});
      }
    }
  },
  potato(b, st){
    const n = [0,0,4,7,10,9][st], H = [0,0,0.3,0.55,0.75,0.65][st];
    for(let i=0;i<n;i++){
      const a = i*2.4, y = H*(0.15+0.7*(i%4)/4);
      b.rod(STEM, [0,0,0], [Math.sin(a)*0.12,y+0.05,Math.cos(a)*0.12], 0.03, 0.02, {sway:0.15});
      compound(b, [Math.sin(a)*0.12,y,Math.cos(a)*0.12], a, 0.26, 0.24+0.02*st, st===5?mix(LEAF,0xc9b13c,0.35):(i%2?0x57992f:LEAF), 0);
    }
    if(st===4) for(const [x,z] of [[0,0.1],[0.25,-0.1],[-0.22,0.05]]){ b.rod(STEM,[0,0.4,0],[x,H+0.25,z],0.018,0.014,{sway:0.3}); flower(b,x,H+0.25,z,0xf6eefc); flower(b,x+0.1,H+0.2,z+0.08,0xe6d2f4,0.07); }
    if(st===5) for(const [x,y,z,s] of [[-0.45,0.1,0.42,0.17],[-0.12,0.08,0.55,0.13],[0.4,0.1,0.45,0.18],[0.55,0.08,0.12,0.13]]){
      b.ball(0xd9aa63, x,y,z, s*1.25, s*0.85, s, {seg:14});
      b.ball(0xa9783f, x+s*0.4, y+s*0.62, z+s*0.4, 0.02,0.012,0.02);
    }
  },
  pumpkin(b, st, col=0xf0861f){
    const n = [0,0,3,6,8,7][st], R = rng(11);
    let prev = [0,0.05,0];
    for(let i=0;i<n;i++){
      const a = i*2.2, d = 0.15+0.5*(i/8), p = [Math.sin(a)*d, 0.2+R()*0.18, Math.cos(a)*d];
      b.curve(0x88a83a, [[0,0.05,0],[p[0]*0.6,0.12,p[2]*0.6], p], 0.035, 0.018, {sway:0.2});
      b.leaf(i%2?0x4f9433:0x62a83a, p, 0.34+0.03*st, a, 0.1, {teeth:3, wide:0.62, cup:0.35, droop:0.3, sway:0.4});
      if(st>=3){ b.curve(0x88a83a, [prev,[p[0]*1.1,0.06,p[2]*1.1]], 0.022, 0.018); prev=[p[0]*1.1,0.06,p[2]*1.1]; }
    }
    if(st===3||st===4){ flower(b,0.3,0.34,0.4,0xffc21a,0.14); flower(b,-0.45,0.3,0.1,0xffc21a,0.12); }
    if(st>=4){
      const r = st===5?0.4:0.18, c = st===5?col:0x8fb13f, x = 0.12, z = 0.32;
      for(let i=0;i<10;i++){
        const a = i*TAU/10;
        b.ball(mix(c, 0x000000, i%2?0.07:0), x+Math.sin(a)*r*0.45, r*0.72, z+Math.cos(a)*r*0.45, r*0.58, r*0.74, r*0.58, {gloss:true, seg:16});
      }
      b.curve(0x6f8a2e, [[x,r*1.35,z],[x+0.02,r*1.6,z],[x+0.1,r*1.72,z]], 0.06*r/0.4, 0.035*r/0.4);
    }
  },
  corn(b, st, col=0xf8cf35){
    const H = [0,0,0.55,1.3,1.9,2.0][st];
    for(const [x,z,s] of [[-0.28,0.08,1],[0.3,-0.12,0.88]]){
      const h = H*s;
      b.curve(0x93b947, [[x,0,z],[x,h*0.5,z],[x,h,z]], 0.06, 0.03, {sway:0.1});
      const n = [0,0,4,6,8,8][st];
      for(let i=0;i<n;i++){
        const y = h*(0.1+0.75*i/n);
        b.leaf(i%2?0x72ad38:0x8abf45, [x,y,z], 0.45+0.12*Math.min(st,4), i*Math.PI+ (i%3)*0.5, 0.75, {wide:0.12, droop:0.75, cup:0.6, sway:0.3+y*0.2});
      }
      if(st>=4){
        for(let i=0;i<6;i++){ const a=i*TAU/6; b.curve(0xdcc070, [[x,h,z],[x+Math.sin(a)*0.1,h+0.18,z+Math.cos(a)*0.1],[x+Math.sin(a)*0.2,h+0.24,z+Math.cos(a)*0.2]], 0.014, 0.007, {sway:0.6}); }
        const cy = h*0.5, cx = x+0.06, cz = z+0.15;
        b.push([cx,cy,cz],[0.35,0,0]);
        if(st===5){
          b.ball(col, 0,0.08,0, 0.11,0.27,0.11, {gloss:true});
          for(let r=0;r<7;r++) for(let k=0;k<6;k++){
            const a = k*TAU/6 - 0.2 + r*0.2, y = -0.08+r*0.062, w = 0.105*Math.sqrt(1-((y-0.08)/0.29)**2);
            b.ball(mix(col,0xffffff,0.12), Math.sin(a)*w, y, Math.cos(a)*w, 0.036,0.032,0.036, {gloss:true, seg:7});
          }
          for(const a of [2.2,3.4,4.4]) b.leaf(0xa9c95a, [0,-0.2,0], 0.5, a, 1.25, {wide:0.2, cup:0.8});
          b.ball(0x9a5a2c, 0,0.37,0, 0.03,0.07,0.03);
        } else {
          for(const a of [0,2.1,4.2]) b.leaf(0x9fc24e, [0,-0.14,0], 0.38, a, 1.35, {wide:0.22, cup:0.9});
          for(let i=0;i<5;i++) b.rod(0xe79a86, [0,0.18,0], [(i-2)*0.03,0.3,0.03], 0.008);
        }
        b.pop();
      }
    }
  },
  eggplant(b, st, col=0x532a7d){
    const H = [0,0,0.45,0.8,1.05,1.1][st], n = [0,0,4,7,9,8][st];
    b.curve(0x6d5a78, [[0,0,0],[0,H*0.5,0],[0,H,0]], 0.055, 0.025, {sway:0.1});
    for(let i=0;i<n;i++){
      const a = i*2.4, y = H*(0.35+0.65*i/n), p = [Math.sin(a)*0.22, y+0.08, Math.cos(a)*0.22];
      b.rod(0x6d5a78, [0,y,0], p, 0.022, 0.015, {sway:0.2});
      b.leaf(i%2?0x55913c:0x679f45, p, 0.3+0.03*st, a, 0.15, {wide:0.45, droop:0.45, sway:0.6});
    }
    if(st===4){ flower(b,0.25,0.75,0.3,0xb58be0,0.1); flower(b,-0.3,0.6,0.25,0xb58be0,0.1); b.ball(mix(col,0x99aa66,0.3), 0.05,0.5,0.34, 0.06,0.1,0.06,{gloss:true}); }
    if(st===5) for(const [x,y,z,t] of [[-0.3,0.55,0.28,-0.2],[0.3,0.48,0.3,0.25],[0.05,0.8,0.36,0.05]]){
      b.rod(0x6d5a78, [0,y+0.35,0], [x,y+0.2,z], 0.02, 0.018);
      b.push([x,y,z],[0,0,t]);
      b.ball(col, 0,0.05,0, 0.085,0.16,0.085, {gloss:true, seg:14});
      b.ball(col, 0,-0.07,0, 0.125,0.14,0.125, {gloss:true, seg:14});
      calyx(b, 0,0.2,0, 0.14, 0x4f6b3a);
      b.pop();
    }
  },
  cabbage(b, st, col=0xb9dc8a){
    const outer = [0,0,4,7,9,8][st], s = [0,0,0.34,0.55,0.65,0.68][st];
    for(let i=0;i<outer;i++){
      const a = i*TAU/outer + (i%2)*0.2;
      b.leaf(i%2?0x6fa85a:0x7fb866, [Math.sin(a)*0.05,0.07,Math.cos(a)*0.05], s, a, st<3?0.6:0.3+(i%2)*0.25, {wide:0.55, cup:0.55, droop:0.05, sway:0.12, teeth:2});
    }
    if(st>=3){
      const r = [0,0,0,0.18,0.27,0.35][st];
      b.ball(col, 0,r*0.85,0, r, r*0.92, r, {seg:18});
      const wraps = st===3?3:6;
      for(let i=0;i<wraps;i++){
        const a = i*TAU/wraps+0.4;
        b.leaf(mix(col, 0x5f9b48, 0.25+0.1*(i%2)), [Math.sin(a)*r*0.75,0.03,Math.cos(a)*r*0.75], r*(st===5?1.55:1.9), a+Math.PI, st===3?1.15:1.28, {wide:0.6, cup:0.3, droop:-0.05, sway:0.05});
      }
    }
  },
  strawberry(b, st, col=0xe8293f){
    const n = [0,0,4,8,11,11][st], s = [0,0,0.18,0.22,0.25,0.26][st];
    for(let i=0;i<n;i++){
      const a = i*2.4, d = 0.12+0.3*((i%3)/3), y = 0.14+0.24*(1-(i%3)/3)*(st/5), p = [Math.sin(a)*d, y, Math.cos(a)*d];
      b.curve(STEM, [[0,0.02,0],[p[0]*0.5,y*0.9,p[2]*0.5],p], 0.018, 0.012, {sway:0.2});
      for(const k of [-1.3,0,1.3]) b.leaf(i%2?0x3f8a34:0x55a03c, p, s, a+k, 0.15, {teeth:4, wide:0.45, sway:0.45});
    }
    if(st===3||st===4) for(const [x,z] of [[0.3,0.35],[-0.34,0.2],[0.05,0.46]]) flower(b,x,0.34,z,0xffffff,0.085);
    if(st>=4) for(const [x,y,z] of [[-0.4,0.14,0.36],[0.02,0.13,0.55],[0.42,0.15,0.32],[0.55,0.12,-0.1],[-0.55,0.12,-0.05]].slice(0, st===5?5:3)){
      const c = st===5?col:0xd8e59a, k = st===5?1:0.6;
      b.curve(STEM, [[x*0.4,0.25,z*0.4],[x*0.85,0.3,z*0.85],[x,y+0.11*k,z]], 0.014, 0.01);
      b.ball(c, x,y+0.04*k,z, 0.115*k,0.09*k,0.115*k, {gloss:true, seg:14});
      b.add(G.cone(12), c, {pos:[x,y-0.055*k,z], rot:[Math.PI,0,0], scale:[0.108*k,0.13*k,0.108*k], gloss:true, dark:0});
      if(st===5) for(let i=0;i<9;i++){ const a=i*2.4; b.ball(0xffe27a, x+Math.sin(a)*0.108, y+0.06-(i%3)*0.045, z+Math.cos(a)*0.108*(1-(i%3)*0.12), 0.011,0.014,0.011, {seg:6}); }
      calyx(b, x,y+0.135*k,z, 0.1*k);
    }
  },
  apple(b, st, col=0xd9322b){
    const H = [0,0,0.55,0.95,1.3,1.35][st], R = [0,0,0.2,0.38,0.55,0.58][st];
    b.curve(0x8a5a36, [[0,0,0],[0.04,H*0.5,0],[0,H,0]], 0.05+0.012*st, 0.035, {});
    const rnd = rng(5);
    const centers = [[0,H+R*0.3,0],[-R*0.6,H,R*0.2],[R*0.6,H+R*0.1,-R*0.1],[0,H,R*0.45]];
    for(const [cx,cy,cz] of centers){
      b.ball(0x4c8f35, cx,cy,cz, R*0.55, R*0.5, R*0.55, {sway:0.12});
      for(let i=0;i<14+st*9;i++){
        const u = rnd()*2-1, a = rnd()*TAU, q = Math.sqrt(1-u*u);
        b.leaf(mix(0x4f9636,0x8cc447,rnd()), [cx+Math.sin(a)*q*R*0.55, cy+u*R*0.5, cz+Math.cos(a)*q*R*0.55], 0.14+rnd()*0.07, a, u*0.9, {wide:0.45, sway:0.25});
      }
    }
    if(st===4) for(let i=0;i<9;i++){ const a=i*2.4; flower(b, Math.sin(a)*R*0.9, H+((i%3)-0.8)*R*0.4, Math.abs(Math.cos(a))*R*0.95, 0xffe9ee, 0.08); }
    if(st===5) for(const [x,y,z] of [[-0.55,0,0.55],[0.1,0.35,0.75],[0.62,-0.05,0.4],[-0.15,-0.2,0.8],[0.4,0.55,0.4],[-0.5,0.45,0.35]]){
      b.ball(col, x*R*1.35, H+y*R, z*R*1.1, 0.125,0.12,0.125, {gloss:true, sway:0.15, seg:14});
      b.rod(0x6b4a2a, [x*R*1.35, H+y*R+0.1, z*R*1.1], [x*R*1.35+0.02, H+y*R+0.19, z*R*1.1], 0.012, 0.012, {sway:0.15});
    }
  }
};

/* 稲は田んぼに列で植える。0=植えた苗 … 5=黄金色の穂。 */
function riceField(b, stage){
  const H = [0.2,0.3,0.48,0.62,0.68,0.66][stage], green = [0x8fd04a,0x7cc43e,0x5cae36,0x5cae36,0x7fb640,0xd9b23c][stage];
  const R = rng(31);
  for(let i=0;i<5;i++) for(let j=0;j<5;j++){
    const x = (i-2)*0.45+(R()-0.5)*0.06, z = (j-2)*0.4+(R()-0.5)*0.06, n = stage<2 ? 3 : 5;
    for(let k=0;k<n;k++){
      const a = k*TAU/n+R(), lean = stage<2 ? 0.05 : 0.09+R()*0.04, h = H*(0.82+R()*0.3);
      const top = [x+Math.sin(a)*lean, h, z+Math.cos(a)*lean];
      b.rod(green, [x,0,z], top, 0.028, 0.012, {sway:0.3});
      if(stage>=3 && k%2===0){
        const ripe = stage===5, ear = [top[0]+Math.sin(a)*(ripe?0.1:0.03), top[1]+(ripe?-0.07:0.08), top[2]+Math.cos(a)*(ripe?0.1:0.03)];
        b.rod(ripe?0xf2b92e:0xc8dc7a, top, ear, 0.045, 0.028, {sway:0.4});
        if(stage===4) b.ball(0xfffbe8, ear[0],ear[1],ear[2], 0.02,0.02,0.02, {sway:0.4});
      }
    }
  }
}
function buildPlant(cropId, stage, varietyId){
  const b = new Batch(), v = VARIETIES.find(x=>x.id===varietyId);
  if(cropId==='rice') riceField(b, stage);
  else if(stage===0) seedMound(b, {pumpkin:0xfff1cf, corn:0xf5c84a, potato:0xc9985c}[cropId]);
  else if(stage===1) sprout(b);
  else PLANTS[cropId](b, stage, v ? v.color : undefined);
  return b.group();
}

/* 収穫した1個（カゴに入れる・図鑑用） */
function buildProduce(cropId, varietyId){
  const b = new Batch(), v = VARIETIES.find(x=>x.id===varietyId), c = d => v ? v.color : d;
  const stem = (y)=> b.rod(0x5f8a2e, [0,y,0], [0.03,y+0.1,0], 0.025, 0.02);
  switch(cropId){
    case 'tomato': b.ball(c(0xe8432a),0,0,0,0.19,0.17,0.19,{gloss:true}); calyx(b,0,0.165,0,0.13); break;
    case 'carrot': b.add(G.cone(12),c(0xf5801f),{rot:[0,0,Math.PI/2],scale:[0.11,0.44,0.11],gloss:true}); for(const a of [-0.5,0,0.5]) b.leaf(LEAF,[0.22,0,0],0.22,Math.PI/2+a,0.4,{teeth:3}); break;
    case 'broccoli': b.rod(0xa8c96b,[0,-0.15,0],[0,0.05,0],0.07,0.05); for(let i=0;i<9;i++){const a=i*2.4,d=i?0.11:0; b.ball(0x4c8c38,Math.sin(a)*d,0.1-d*0.3,Math.cos(a)*d,0.085);} break;
    case 'potato': b.ball(0xd9aa63,0,0,0,0.21,0.15,0.17); break;
    case 'pumpkin': for(let i=0;i<8;i++){const a=i*TAU/8; b.ball(c(0xf0861f),Math.sin(a)*0.1,0,Math.cos(a)*0.1,0.13,0.15,0.13,{gloss:true});} stem(0.13); break;
    case 'corn': b.ball(c(0xf8cf35),0,0,0,0.11,0.26,0.11,{gloss:true}); for(const a of [1,3,5]) b.leaf(0xa9c95a,[0,-0.24,0],0.42,a,1.3,{wide:0.2,cup:0.8}); break;
    case 'eggplant': b.ball(c(0x532a7d),0,-0.06,0,0.13,0.15,0.13,{gloss:true}); b.ball(c(0x532a7d),0,0.07,0,0.09,0.15,0.09,{gloss:true}); calyx(b,0,0.21,0,0.13,0x4f6b3a); break;
    case 'cabbage': b.ball(c(0xb9dc8a),0,0,0,0.2,0.18,0.2); for(const a of [0,2.1,4.2]) b.leaf(0x7fb866,[0,-0.17,0],0.3,a,0.9,{wide:0.6,cup:0.5}); break;
    case 'strawberry': b.ball(c(0xe8293f),0,0.03,0,0.13,0.1,0.13,{gloss:true}); b.add(G.cone(12),c(0xe8293f),{pos:[0,-0.08,0],rot:[Math.PI,0,0],scale:[0.122,0.15,0.122],gloss:true,dark:0}); calyx(b,0,0.13,0,0.13); break;
    case 'rice': b.ball(0xd9bd84,0,0,0,0.17,0.19,0.15); b.ball(0xc9a96e,0,0.19,0,0.07,0.06,0.06); b.box(0xfff6e0,0,-0.02,0.14,0.14,0.11,0.03,0.01); break;
    case 'apple': b.ball(c(0xd9322b),0,0,0,0.18,0.17,0.18,{gloss:true}); stem(0.14); b.leaf(LEAF,[0.02,0.2,0],0.14,1.4,0.2); break;
  }
  return b.group(true,false);
}
