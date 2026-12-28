/* 農園の景色。スマホ縦とPC横で配置を変える。 */
'use strict';
const LAYOUT = {
  portrait:{
    house:[-2.4,-9.4], shed:[2.5,-9.2], shop:[-5.9,6.5], field:[-1.5,-2.6], board:[3.9,-4.2], basket:[3.7,-1.2], deck:[-2.2,5.6],
    flowers:[4.2,1.9], land:[3.7,5.7], avatar:[3.0,0.8],
    trees:[[-6.1,-8,'apple'],[5.6,-7.4,'peach'],[0.6,-12.4,'pear'],[-6.6,1.2,'pear'],[6.6,4.0,'apple']],
    decor:{bench:[-4.8,-5.8], lamp:[1.2,-6.4], scarecrow:[3.0,-2.8], table:[1.6,4.4], fountain:[4.6,8.6]},
    paths:[[[-2.4,-7.4],[-1.8,-6.2],[2.4,-5.8],[2.7,-1],[2.6,3],[-1.4,3.6],[-2.2,4.6]],[[2.5,-7.6],[2.4,-5.8]],[[2.6,3],[2.8,13]]],
    bounds:{x:[-7.6,7.6], back:-14.2, front:14}, view:{w:11.8, cz:-0.8, pitch:44}
  },
  landscape:{
    house:[4.6,-6.4], shed:[0.6,-6.6], shop:[8.4,-4.8], field:[-1.4,-1.0], board:[-6.2,-3.2], basket:[4.1,-1.5], deck:[-7.4,2.3],
    flowers:[4.0,3.6], land:[8.0,2.6], avatar:[3.2,1.1],
    trees:[[-10.6,-5.4,'pear'],[-7.4,-7,'peach'],[-3.4,-7.8,'apple'],[9.6,-5.6,'apple'],[11.4,0,'pear'],[-12.6,0.4,'apple']],
    decor:{bench:[8.6,-2.2], lamp:[1.6,-3.9], scarecrow:[-5.2,0.2], table:[5.6,0.4], fountain:[-3.6,5.6]},
    paths:[[[4.6,-4.4],[3.0,-3.8],[2.4,-1],[2.5,3.6],[-1,4.6],[-5,3.6],[-7,3]],[[3.0,-3.8],[0.6,-4.8],[-3,-4.6],[-6,-2.2]],[[2.5,3.6],[3,10]],[[2.4,-1],[6,1],[8,2.4]]],
    bounds:{x:[-13,13], back:-10.4, front:10}, view:{w:19, cz:-0.6, pitch:38}
  }
};
const PLOT_GAP = 2.15;

function fence(b, x0,z0, x1,z1){
  const len = Math.hypot(x1-x0, z1-z0), n = Math.max(1, Math.round(len/0.55)), yaw = Math.atan2(-(z1-z0), x1-x0);
  b.push([x0,0,z0],[0,yaw,0]);
  for(let i=0;i<=n;i++){
    const x = len*i/n;
    b.box(0xf6ead2, x,0.34,0, 0.22,0.68,0.11,0.05);
    b.add(G.cyl(1,1,14), 0xf6ead2, {pos:[x,0.68,0], rot:[Math.PI/2,0,0], scale:[0.11,0.108,0.11], dark:0});
  }
  for(const y of [0.22,0.5]) b.box(0xe8d6b2, len/2,y,-0.07, len,0.1,0.07,0.03);
  b.pop();
}
function leafClump(b, x,y,z, r, seed, palette){
  const R = rng(seed);
  b.ball(palette[0], x,y,z, r*0.86, r*0.8, r*0.86, {seg:16, sway:0.15, dark:0.35});
  const n = Math.round(95*r*r)+40;
  for(let i=0;i<n;i++){
    const u = R()*1.8-0.8, a = R()*TAU, q = Math.sqrt(1-u*u);
    const p = [x+Math.sin(a)*q*r*0.88, y+u*r*0.8, z+Math.cos(a)*q*r*0.88];
    const c = u>0.45 ? palette[2] : (R()>0.5 ? palette[1] : palette[0]);
    b.leaf(c, p, 0.24+R()*0.12, a+(R()-0.5)*0.6, -0.35+u*0.5, {wide:0.46, sway:0.18+u*0.1, droop:0.35});
  }
}
function tree(b, x,z, fruit, season, seed){
  const pal = {spring:[0x4f9a48,0x6db655,0xf7b6c8], summer:[0x2f7a40,0x45914a,0x6bae4c], autumn:[0xb8632a,0xd8892f,0xeab13c], winter:[0x2f7048,0x468a56,0xa9cfa0]}[season];
  b.curve(0xa5713f, [[x,0,z],[x+0.06,0.9,z],[x,1.9,z]], 0.36, 0.22, {seg:10});
  for(let i=0;i<5;i++){ const a=i*TAU/5; b.rod(0x9a683a,[x+Math.sin(a)*0.52,0,z+Math.cos(a)*0.52],[x,0.45,z],0.09,0.16); }
  leafClump(b, x-0.75,2.2,z+0.1, 0.95, seed, pal);
  leafClump(b, x+0.8,2.3,z, 0.95, seed+1, pal);
  leafClump(b, x,2.45,z+0.45, 0.95, seed+2, pal);
  leafClump(b, x,3.25,z, 1.05, seed+3, pal);
  if(season==='winter') return;
  const col = {apple:0xe0453a, peach:0xffb48a, pear:0xc7dc4f}[fruit];
  for(const [dx,dy,dz] of [[-1.15,2.05,0.95],[0.2,2.2,1.4],[1.2,2.35,0.82],[0.35,3.3,1.05]]){
    b.ball(col, x+dx,y0(dy),z+dz, 0.22, fruit==='pear'?0.25:0.21, 0.22, {gloss:true, sway:0.12});
    if(fruit==='pear') b.ball(col, x+dx,dy+0.19,z+dz, 0.13,0.15,0.13, {gloss:true, sway:0.12});
    b.rod(0x6b4a2a,[x+dx,dy+0.2,z+dz],[x+dx+0.04,dy+0.38,z+dz-0.04],0.022,0.022,{sway:0.12});
  }
  function y0(v){ return v; }
}
function bush(b, x,z, s, seed, season){
  const pal = season==='autumn' ? [0x8a8a35,0xb59a38,0xd2a840] : season==='winter' ? [0x39774a,0x4f8d57,0x9cc68c] : [0x3b8240,0x54984a,0x78b552];
  leafClump(b, x,0.38*s,z, 0.52*s, seed, pal);
}
function house(b, win, roof, season, rich){
  const W = 4.2, D = 2.8, H = 2.3;
  b.box(0xa79b8b, 0,0.14,0, W+0.2,0.28,D+0.2,0.06, {tex: rich?'stone':undefined});
  b.box(0xf7e6bd, 0,0.28+H/2,0, W,H,D,0.08, {tex: rich?'plaster':undefined});
  for(let y=0.55;y<2.45 && !rich;y+=0.27){ b.box(0xeed8a8, 0,y,D/2+0.005, W-0.1,0.035,0.03,0.012); for(const s of [-1,1]) b.box(0xe6cd9c, s*(W/2+0.005),y,0, 0.03,0.035,D-0.1,0.012); }
  for(const x of [-W/2,W/2]) for(const z of [-D/2,D/2]) b.box(0xfff8e6, x,0.28+H/2,z, 0.18,H,0.18,0.06);
  /* 三角の妻壁 */
  const tri = cached('gable', ()=>{ const s = new THREE.Shape(); s.moveTo(-W/2,0); s.lineTo(W/2,0); s.lineTo(0,1.55); s.closePath(); return new THREE.ExtrudeGeometry(s,{depth:D,bevelEnabled:false}); });
  b.add(tri, 0xf7e6bd, {pos:[0,0.28+H,-D/2], dark:0, tex: rich?'plaster':undefined});
  if(rich){ for(const x of [-1.2,0,1.2]) b.box(0x9a6a40, x,0.28+H+(x?0.3:0.65),D/2+0.03, 0.12,x?0.6:1.2,0.06,0.02, {tex:'wood'}); b.box(0x9a6a40, 0,0.28+H+0.02,D/2+0.04, W,0.14,0.08,0.03, {tex:'wood'}); }
  /* 屋根瓦 */
  const slope = Math.atan2(1.55, W/2), len = Math.hypot(W/2,1.55)+0.45;
  for(const s of [-1,1]){
    b.push([0,0.28+H+1.66,0],[0,0,-s*slope]);
    b.box(mix(roof,0x000000,0.25), s*len/2,-0.04,0, len,0.1,D+0.6,0.04);
    const rows = 7;
    if(rich){
      b.box(roof, s*len/2,0.07,0, len,0.14,D+0.62,0.04, {tex:'tile', uv:'slope', dark:0});
      for(let r=0;r<5;r++) b.box(mix(roof,0x000000,0.18), s*(len*(r+1)/5-0.02),0.155,0, 0.07,0.05,D+0.6,0.02);
    } else for(let r=0;r<rows;r++) for(let k=0;k<8;k++){
      const z = -((D+0.6)/2) + (k+0.5)*(D+0.6)/8 + (r%2?0.1:-0.1);
      b.box(mix(roof, (k*7+r*3)%5<2?0xffffff:0x000000, 0.08), s*(len - (r+0.5)*len/rows), 0.04+r*0.006, z, len/rows+0.1,0.085,(D+0.6)/8-0.025, 0.04, {rot:[0,0,0]});
    }
    b.box(0xfff8e6, s*len/2,0.0,(D+0.6)/2+0.03, len,0.17,0.09,0.04);
    b.pop();
  }
  b.rod(mix(roof,0x000000,0.15),[0,0.28+H+1.72,-(D+0.7)/2],[0,0.28+H+1.72,(D+0.7)/2],0.13,0.13,{seg:10});
  /* 煙突 */
  b.box(rich?0xc0684a:0x8d6753, 1.35,3.75,-0.5, 0.52,1.2,0.52,0.05, {tex: rich?'brick':undefined});
  b.box(0xd9cbb4, 1.35,4.4,-0.5, 0.66,0.16,0.66,0.06);
  /* 扉 */
  const z = D/2;
  b.box(0xfff8e6, 0.75,1.14,z+0.03, 1.14,1.78,0.1,0.04);
  b.box(0x6fa59a, 0.75,1.1,z+0.09, 0.92,1.62,0.1,0.04, {tex: rich?'wood':undefined});
  for(const x of [0.52,0.98]) for(const y of [0.68]) b.box(0x5f948a, x,y,z+0.15, 0.3,0.55,0.04,0.02);
  b.ball(0xe3b64c, 1.04,1.1,z+0.19, 0.065, 0.065, 0.065, {gloss:true});
  win.box(0xfff1bd, 0.75,1.55,z+0.16, 0.5,0.38,0.03,0.01);
  b.box(0xfff8e6, 0.75,1.55,z+0.18, 0.05,0.4,0.03,0.01); b.box(0xfff8e6, 0.75,1.55,z+0.18, 0.52,0.05,0.03,0.01);
  /* 窓 */
  for(const x of [-1.05]){
    b.box(0xfff8e6, x,1.55,z+0.04, 1.18,0.98,0.1,0.04);
    win.box(0xfff1bd, x,1.55,z+0.1, 0.96,0.76,0.03,0.01);
    b.box(0xfff8e6, x,1.55,z+0.13, 0.07,0.8,0.04,0.02); b.box(0xfff8e6, x,1.55,z+0.13, 1,0.07,0.04,0.02);
    b.box(0x9a6a40, x,0.96,z+0.22, 1.2,0.24,0.28,0.06);
    for(let i=0;i<6;i++){ const fx=x-0.48+i*0.19; b.ball(0x57993c,fx,1.11,z+0.23,0.12,0.09,0.11,{sway:0.2}); flower(b,fx,1.2,z+0.28,[0xff8fa3,0xffd35a,0xffffff][i%3],0.065); }
  }
  win.ball(0xffe9a8, -0.1,1.75,z+0.2, 0.09,0.12,0.09);
  b.box(0x444038, -0.1,1.91,z+0.18, 0.24,0.07,0.2,0.03); b.box(0x444038, -0.1,1.6,z+0.18, 0.18,0.05,0.16,0.02);
  b.box(0xc4b9a8, 0.75,0.18,z+0.42, 1.5,0.18,0.6,0.06); b.box(0xb3a797, 0.75,0.06,z+0.82, 1.7,0.12,0.45,0.05);
}
/* ショップの小屋：しま模様のひさしと、品物を並べたカウンター */
function shopHut(b, win){
  b.box(0xc4b69a, 0,0.08,0.1, 2.7,0.16,2.3,0.05, {tex:'stone'});
  b.box(0xf3e2b8, 0,1.15,-0.55, 2.2,2.0,0.8,0.08, {tex:'plaster'});
  for(const x of [-1.12,1.12]) for(const z of [-0.95,0.85]) b.box(0x9a6438, x,1.2,z, 0.17,2.2,0.17,0.04, {tex:'wood'});
  b.box(0xb5794a, 0,0.55,0.72, 2.2,0.8,0.42,0.05, {tex:'wood'});
  b.box(0xd09a62, 0,0.99,0.76, 2.45,0.11,0.62,0.04, {tex:'wood'});
  win.box(0xfff1bd, 0,1.55,-0.14, 1.3,0.7,0.04,0.01);
  b.box(0x8a5530, 0,1.17,-0.12, 1.5,0.09,0.1,0.02); b.box(0x8a5530, 0,1.93,-0.12, 1.5,0.09,0.1,0.02);
  /* 屋根とひさし */
  b.box(0x8a5530, 0,2.43,-0.15, 2.65,0.16,1.9,0.05, {tex:'wood'});
  b.box(0x3f8279, 0,2.6,-0.2, 2.45,0.2,1.6,0.07, {tex:'tile'});
  for(let i=0;i<8;i++){ const x=-1.14+i*0.326, c = i%2?0xfff6e2:0xe4664f;
    b.push([x,2.22,1.02],[0.42,0,0]); b.box(c, 0,0,0, 0.33,0.07,0.75,0.02, {dark:0}); b.pop();
    b.ball(c, x,2.04,1.37, 0.165,0.13,0.05, {dark:0}); }
  /* 看板：コインの印 */
  b.box(0xb5794a, 0,3.02,0.25, 1.15,0.62,0.12,0.06, {tex:'wood'});
  b.add(G.cyl(1,1,22), 0xf6c933, {pos:[0,3.02,0.33], rot:[Math.PI/2,0,0], scale:[0.24,0.07,0.24], dark:0});
  b.add(G.torus(1,0.14), 0xd99a12, {pos:[0,3.02,0.37], scale:0.17});
  /* 並べた品物 */
  for(let i=0;i<3;i++){ b.ball(0xd8503c, -0.9+i*0.17,1.14,0.82, 0.09); b.ball(0xf2a23a, 0.55+i*0.18,1.13,0.82, 0.085); }
  b.add(G.cyl(1,0.75,14), 0xc4714c, {pos:[-0.1,1.18,0.76], scale:[0.15,0.27,0.15]});
  flower(b, -0.17,1.4,0.76, 0xff8fa3, 0.09); flower(b, -0.03,1.47,0.74, 0xffd35a, 0.09);
  sack(b, 1.55,0.1,0.55); crate(b, -1.6,0,0.6, 0.55, 0.3); lantern(b, win, 1.6,1.2);
}
function shed(b){
  b.box(0xf6ecd4, 0,1.05,0, 1.45,2.1,1.1,0.07);
  for(let x=-0.5;x<=0.5;x+=0.25) b.box(0xe4d4b2, x,1.0,0.56, 0.025,1.9,0.02,0.008);
  b.box(0x8a6550, -0.38,2.28,0, 0.9,0.13,1.3,0.05, {}); b.box(0x8a6550, 0.38,2.28,0, 0.9,0.13,1.3,0.05);
  b.box(0x9b735b, 0,2.4,0, 1.1,0.2,1.2,0.08);
  for(const y of [0.55,1.6]) b.box(0x4a4740, -0.42,y,0.6, 0.45,0.08,0.04,0.02);
  b.box(0x4a4740, 0.3,1.1,0.6, 0.07,0.34,0.07,0.03);
  /* 樽と袋 */
  b.add(G.cyl(0.85,0.85,16), 0x9c6638, {pos:[1.25,0.5,0.1], scale:[0.45,1.0,0.45]});
  b.ball(0x9c6638, 1.25,0.5,0.1, 0.43,0.42,0.43);
  for(const y of [0.18,0.5,0.82]) b.add(G.torus(1,0.05), 0x55483c, {pos:[1.25,y,0.1], rot:[Math.PI/2,0,0], scale:y===0.5?0.44:0.4});
  for(const [x,y] of [[-1.15,0.17],[-1.2,0.45],[-1.1,0.72]]){ b.box(0xd9a84e, x,y,0.35, 0.7,0.27,0.5,0.13); b.box(0x8aa65a, x,y,0.61, 0.3,0.17,0.02,0.01); }
}
function board(b){
  for(const x of [-0.85,0.85]){ b.rod(0x8a5c35,[x,0,0],[x,1.9,0],0.11,0.1,{seg:10}); }
  b.box(0xb57f4a, 0,1.3,0, 2.0,1.15,0.14,0.06);
  b.box(0xd9ad74, 0,1.3,0.07, 1.78,0.94,0.05,0.02);
  for(const [x,y,w,h,c,r] of [[-0.5,1.45,0.55,0.5,0xfffbee,0.05],[0.12,1.3,0.5,0.62,0xfff0b8,-0.06],[0.62,1.48,0.34,0.4,0xd6ecdc,0.1],[-0.48,1.0,0.45,0.25,0xffd9cf,-0.04]]){
    b.box(c, x,y,0.11, w,h,0.02,0.008, {});
    for(let i=0;i<3;i++) b.box(0xa89a85, x-0.02,y+h*0.18-i*h*0.2,0.125, w*0.65-i*0.05,0.025,0.008,0.003);
    b.ball(0xd9493f, x,y+h*0.42,0.14, 0.035,0.035,0.025, {gloss:true});
  }
  for(const s of [-1,1]) b.box(0x6f8f4e, s*0.55,2.05,0, 1.25,0.13,0.5,0.05, {});
  b.box(0x5f7f42, 0,2.13,0, 1.2,0.1,0.56,0.04);
}
function deck(b){
  b.box(0x8f6238, 0,0.07,0, 4.5,0.14,3.3,0.05);
  for(let i=0;i<9;i++) b.box(i%2?0xd3a06a:0xc7925c, -2+i*0.5,0.17,0, 0.47,0.09,3.2,0.03, {tex:'wood'});
  /* ヨガマットとクッション、植木、タオル */
  b.box(0x6fae9c, 0,0.235,0.1, 1.5,0.045,2.5,0.02);
  b.add(G.cyl(1,1,18), 0xe59a7c, {pos:[1.45,0.38,-0.9], rot:[0,0.4,Math.PI/2], scale:[0.17,0.85,0.17]});
  b.ball(0xf1dfb8, -1.5,0.34,0.8, 0.45,0.16,0.45); b.ball(0xb98a5e,-1.5,0.47,0.8,0.05);
  b.add(G.cyl(1,0.75,16), 0xc4714c, {pos:[-1.75,0.47,-1.15], scale:[0.3,0.5,0.3]});
  for(let i=0;i<26;i++){ const a=i*2.4; b.leaf(i%2?0x4f9a48:0x71b552, [-1.75,0.72+(i%5)*0.09,-1.15], 0.45-(i%5)*0.03, a, 0.3+(i%5)*0.2, {wide:0.3, sway:0.5}); }
  for(const i of [0,1]) b.add(G.cyl(1,1,16), i?0xfdfaf2:0xbfd9ea, {pos:[1.55,0.29+i*0.13,0.95], rot:[0,0,Math.PI/2], scale:[0.08,0.6,0.11]});
}
function basketBase(b){
  b.box(0x9c6b40, 0,0.28,0, 1.3,0.56,0.95,0.12);
  b.box(0xb98552, 0,0.72,0, 1.45,0.36,1.05,0.17);
  for(let x=-0.6;x<=0.6;x+=0.2) b.box(0x9a6a3c, x,0.72,0.535, 0.075,0.34,0.03,0.012);
  b.add(G.torus(1,0.09), 0xcf9c65, {pos:[0,0.91,0], rot:[Math.PI/2,0,0], scale:[0.68,0.48,0.68]});
  b.add(G.torus(1,0.065,Math.PI), 0xa9763f, {pos:[0,0.9,0], scale:[0.68,0.82,0.68]});
}
function flowerBed(b, season){
  b.box(0x8a5f3d, 0,0.1,0, 1.9,0.2,2.3,0.09);
  for(const s of [-1,1]){ for(let z=-1.1;z<=1.1;z+=0.3) b.ball(0xcfc3b0, s*0.97,0.1,z, 0.14,0.12,0.16); }
  const cols = {spring:[0xff9fbc,0xffffff,0xffd35a], summer:[0xff8a2a,0xffd21f,0xf2545b], autumn:[0xd9542b,0xe89a2c,0xb2496b], winter:[0xffffff,0xc9b6f2,0xf27d8e]}[season];
  const R = rng(21);
  for(let i=0;i<16;i++){
    const x = -0.65+(i%4)*0.43+(R()-0.5)*0.15, z = -0.85+((i/4)|0)*0.55+(R()-0.5)*0.15, h = 0.38+R()*0.3;
    b.rod(0x5f9a3a,[x,0.2,z],[x,h,z],0.022,0.018,{sway:0.4});
    for(let k=0;k<3;k++) b.leaf(0x5fa33c,[x,0.22,z],0.26,k*2.1+i,0.5,{sway:0.25});
    flower(b,x,h,z,cols[(i*5)%3],0.12);
  }
}
const DECOR_BUILD = {
  bench(b){ for(const x of [-0.7,0.7]){ b.box(0x6f4a2c,x,0.22,0,0.12,0.44,0.55,0.04); b.box(0x6f4a2c,x,0.75,-0.26,0.11,0.7,0.1,0.04); }
    for(const z of [-0.18,0.02,0.22]) b.box(0xc48d55,0,0.48,z,1.7,0.08,0.18,0.035); for(const y of [0.78,1.0]) b.box(0xc48d55,0,y,-0.28,1.7,0.17,0.07,0.03); },
  lamp(b, win){ b.rod(0x4d463d,[0,0,0],[0,1.6,0],0.07,0.055); b.ball(0x4d463d,0,0.07,0,0.2,0.09,0.2); win.box(0xffe7a0,0,1.82,0,0.3,0.36,0.3,0.06); b.add(G.cone(4),0x4d463d,{pos:[0,2.12,0],rot:[0,Math.PI/4,0],scale:[0.34,0.26,0.34]}); b.box(0x4d463d,0,1.62,0,0.36,0.06,0.36,0.02); },
  scarecrow(b){ b.rod(0x8a5c35,[0,0,0],[0,1.5,0],0.06); b.rod(0x8a5c35,[-0.65,1.2,0],[0.65,1.2,0],0.05); b.box(0x5f86b5,0,1.05,0,0.55,0.6,0.3,0.14); for(const s of [-1,1]){ b.rod(0x5f86b5,[s*0.22,1.22,0],[s*0.55,1.2,0],0.13,0.09); for(let i=0;i<4;i++) b.rod(0xe4c067,[s*0.6,1.2,0],[s*0.8,1.1+i*0.07,(i-2)*0.05],0.012); }
    b.ball(0xf1d9a8,0,1.62,0,0.27); for(const s of [-1,1]) b.ball(0x3a2a24,s*0.09,1.65,0.25,0.03); b.add(G.cyl(0.95,1,20),0xe8c479,{pos:[0,1.84,0],scale:[0.46,0.04,0.46]}); b.ball(0xedcd85,0,1.88,0,0.26,0.18,0.26); },
  table(b){ b.add(G.cyl(1,1,24),0xe9cf9f,{pos:[0,0.8,0],scale:[0.6,0.08,0.6]}); b.rod(0x4a4238,[0,0,0],[0,0.78,0],0.05); for(let i=0;i<3;i++){const a=i*TAU/3; b.rod(0x4a4238,[Math.sin(a)*0.35,0,Math.cos(a)*0.35],[0,0.25,0],0.035);} b.ball(0xfdfaf2,-0.15,0.97,0,0.17,0.14,0.17,{gloss:true}); b.rod(0xfdfaf2,[-0.02,0.96,0],[0.14,1.06,0],0.035,0.025,{gloss:true}); b.add(G.cyl(1,0.8,14),0x6fa59a,{pos:[0.3,0.9,0.15],scale:[0.09,0.13,0.09],gloss:true});
    b.add(G.cyl(1,1,18),0xd3a06a,{pos:[0.95,0.46,0.2],scale:[0.33,0.09,0.33]}); for(const x of [0.77,1.13]) for(const z of [0.02,0.38]) b.rod(0x4a4238,[x,0,z],[x,0.45,z],0.03); },
  fountain(b){ b.add(G.cyl(0.6,1,16),0xbdb5a8,{pos:[0,0.35,0],scale:[0.3,0.7,0.3]}); b.add(G.cyl(1,0.55,24),0xd2cabd,{pos:[0,0.8,0],scale:[0.66,0.24,0.66]}); b.add(G.cyl(1,1,24),0x79c3e6,{pos:[0,0.93,0],scale:[0.55,0.02,0.55],gloss:true}); b.ball(0xf2c14e,0.42,1.08,0.2,0.13,0.11,0.16); b.ball(0xf2c14e,0.42,1.21,0.29,0.085); b.add(G.cone(8),0xe0702c,{pos:[0.42,1.2,0.4],rot:[Math.PI/2,0,0],scale:[0.03,0.09,0.03]}); }
};

function groundTexture(L, season, size){
  const S = size, span = 44, toPx = v => (v/span+0.5)*S, u = S/span;
  return canvasTex(S,S,(g)=>{
    const pal = {spring:['#86c95c','#79bd51','#9ad66c'], summer:['#6fbd4f','#62ae45','#86cd5d'], autumn:['#a9b84f','#999f41','#c0c862'], winter:['#7cb963','#6faa5a','#93c878']}[season];
    g.fillStyle = pal[0]; g.fillRect(0,0,S,S);
    const R = rng(3);
    for(let i=0;i<260;i++){ const x=R()*S,y=R()*S,r=(0.6+R()*2.2)*u; const gr=g.createRadialGradient(x,y,0,x,y,r); const c=pal[1+(i%2)]; gr.addColorStop(0,c+'cc'); gr.addColorStop(1,c+'00'); g.fillStyle=gr; g.fillRect(x-r,y-r,r*2,r*2); }
    for(let i=0;i<9000;i++){ const x=R()*S,y=R()*S,r=(0.05+R()*0.09)*u; g.fillStyle=pal[1+(i%2)]; g.beginPath(); g.moveTo(x,y-r); g.lineTo(x+r*0.8,y+r*0.6); g.lineTo(x-r*0.8,y+r*0.6); g.fill(); }
    const stroke = (pts, w, color) => {
      g.strokeStyle = color; g.lineWidth = w*u; g.lineCap='round'; g.lineJoin='round'; g.beginPath();
      pts.forEach(([x,z],i)=>{ if(!i) g.moveTo(toPx(x),toPx(z)); else { const [px,pz]=pts[i-1]; g.quadraticCurveTo(toPx(px),toPx(pz), toPx((px+x)/2), toPx((pz+z)/2)); if(i===pts.length-1) g.lineTo(toPx(x),toPx(z)); } });
      g.stroke();
    };
    const dots = (pts, w, color, n) => { g.fillStyle=color; for(let i=1;i<pts.length;i++){ const [a,b2]=pts[i-1],[c,d]=pts[i]; for(let k=0;k<n;k++){ const t=R(), x=a+(c-a)*t+(R()-0.5)*w, z=b2+(d-b2)*t+(R()-0.5)*w; g.beginPath(); g.arc(toPx(x),toPx(z),(0.03+R()*0.08)*u,0,TAU); g.fill(); } } };
    for(const p of L.paths){ stroke(p, 1.85, '#b9a861'); }
    for(const p of L.paths){ stroke(p, 1.55, '#e0bc7c'); }
    for(const p of L.paths){ dots(p, 1.4, 'rgba(176,132,77,.45)', 110); dots(p, 1.1, 'rgba(250,224,170,.55)', 70); }
    /* 畑まわりの踏み土 */
    const [fx,fz] = L.field; g.fillStyle = 'rgba(190,150,92,.35)';
    g.beginPath(); g.roundRect ? g.roundRect(toPx(fx-3.6),toPx(fz-3.5),7.2*u,9.1*u*0.77,u) : g.rect(toPx(fx-3.6),toPx(fz-3.5),7.2*u,7*u); g.fill();
    /* 小さな白い花 */
    for(let i=0;i<420;i++){ const x=R()*S,y=R()*S; g.fillStyle=i%4?'#f4f6dc':'#ffe27a'; for(let k=0;k<4;k++){ g.beginPath(); g.arc(x+Math.cos(k*1.57)*0.055*u, y+Math.sin(k*1.57)*0.055*u, 0.045*u,0,TAU); g.fill(); } }
  });
}
let _rich;
/* うね・土くれ・小石まで描いた濃いめの土 */
function richSoil(){
  return _rich || (_rich = canvasTex(512,512,(g)=>{
    g.fillStyle='#8e5a36'; g.fillRect(0,0,512,512); const R = rng(19);
    for(let y=64;y<512;y+=128){ const gr=g.createLinearGradient(0,y-64,0,y+64); gr.addColorStop(0,'#5d3620'); gr.addColorStop(0.45,'#b07a4c'); gr.addColorStop(0.55,'#b9855a'); gr.addColorStop(1,'#5d3620'); g.fillStyle=gr; g.fillRect(0,y-64,512,128); }
    for(let i=0;i<1500;i++){ const x=R()*512,y=R()*512,r=2+R()*R()*13; g.fillStyle='rgba(45,22,8,.45)'; g.beginPath(); g.ellipse(x+2,y+3,r,r*0.7,0,0,TAU); g.fill();
      g.fillStyle=['#7a4a2a','#a97248','#8f5c38','#c49266'][i%4]; g.beginPath(); g.ellipse(x,y,r,r*0.7,R()*3,0,TAU); g.fill(); g.fillStyle='rgba(255,225,185,.35)'; g.beginPath(); g.ellipse(x-r*0.25,y-r*0.25,r*0.45,r*0.25,0,0,TAU); g.fill(); }
    for(let i=0;i<60;i++){ g.fillStyle='#d8c6a8'; g.beginPath(); g.ellipse(R()*512,R()*512,3+R()*3,2+R()*2,R()*3,0,TAU); g.fill(); }
  }));
}
let _soil;
function soilTexture(){
  return _soil || (_soil = canvasTex(256,256,(g)=>{
    g.fillStyle='#b07a4d'; g.fillRect(0,0,256,256);
    const R = rng(9);
    for(let y=20;y<256;y+=54){ const gr=g.createLinearGradient(0,y-18,0,y+18); gr.addColorStop(0,'rgba(90,52,28,0)'); gr.addColorStop(0.5,'rgba(90,52,28,.55)'); gr.addColorStop(1,'rgba(90,52,28,0)'); g.fillStyle=gr; g.fillRect(0,y-18,256,36); }
    for(let i=0;i<1100;i++){ const x=R()*256,y=R()*256,r=1+R()*3.6; g.fillStyle=['#8a5a36','#c08c5c','#99673f','#cfa070'][i%4]; g.beginPath(); g.ellipse(x,y,r,r*0.75,R()*3,0,TAU); g.fill(); }
  }));
}

/* ---- 立体感のある景色の部品 ---- */
const STREAM = {portrait:3.6, landscape:5.7};
function pine(b, x,z, s=1){
  b.curve(0x8a5a36, [[x,0,z],[x,1.1*s,z]], 0.24*s, 0.18*s, {seg:10});
  for(let i=0;i<4;i++){
    const y = (0.9+i*0.72)*s, r = (1.3-i*0.24)*s, col = mix(0x1f5a5c,0x3f8f72,i/3);
    b.add(G.cone(18), col, {pos:[x,y+0.55*s,z], scale:[r,1.25*s,r], dark:0.45});
    for(let k=0;k<18;k++){ const a = k*TAU/18+i*0.3; b.add(G.cone(6), mix(col,0x9fd8b0,0.18), {pos:[x+Math.sin(a)*r*0.9, y-0.08*s, z+Math.cos(a)*r*0.9], rot:[Math.PI,0,0], scale:[0.19*s,0.3*s,0.19*s], sway:0.1, dark:0}); }
  }
}
function puffy(b, x,z, s=1, season='summer'){
  const [deep, top] = {spring:[0x5fae4a,0xb5e86a], summer:[0x3f9a3a,0x9fdc48], autumn:[0xc56a28,0xf2b83a], winter:[0x3f8a55,0x9ccf7a]}[season];
  b.curve(0x9a683a, [[x,0,z],[x,1.5*s,z]], 0.3*s, 0.2*s, {seg:10});
  for(const [dx,dy,dz,r] of [[-0.75,1.85,0.15,0.9],[0.75,1.95,-0.1,0.95],[0,2.75,0.05,1.05]]){
    const cx=x+dx*s, cy=dy*s, cz=z+dz*s, R=r*s;
    b.ball(deep, cx,cy,cz, R, R*0.8, R, {seg:24, dark:0.45, sway:0.08});
    b.ball(top, cx,cy+R*0.24,cz, R*0.82, R*0.62, R*0.82, {seg:24, dark:0.35, sway:0.08});
    for(let k=0;k<22;k++){ const a=k*TAU/22; b.ball(mix(deep,top,(k%3)*0.2), cx+Math.sin(a)*R*0.93, cy-R*0.2, cz+Math.cos(a)*R*0.93, R*0.17, R*0.2, R*0.17, {seg:8, sway:0.1}); }
  }
}
function hydrangea(b, x,z, s=1, y=0){
  leafClump(b, x,y+0.34*s,z, 0.46*s, Math.abs(Math.round(x*7+z*3))+5, [0x2f7a3c,0x459447,0x66ad50]);
  const R = rng(Math.abs(Math.round(x*11+z*5))+3);
  for(let i=0;i<6;i++){ const a=R()*TAU, d=R()*0.38*s, cx=x+Math.sin(a)*d, cz=z+Math.cos(a)*d, cy=y+(0.62+R()*0.18)*s;
    for(let k=0;k<9;k++){ const q=k*2.4; b.ball(k%3?0xfffdf2:0xe9f2d8, cx+Math.sin(q)*0.09*s*(k/9+0.3), cy+Math.cos(k)*0.04*s, cz+Math.cos(q)*0.09*s*(k/9+0.3), 0.06*s,0.055*s,0.06*s, {seg:7, sway:0.15, dark:0}); } }
}
function spiky(b, x,z, color, s=1, y=0){
  for(let i=0;i<16;i++){ const a=i*2.4; b.leaf(i%3?color:mix(color,0xffffff,0.25), [x+Math.sin(a)*0.08*s,y,z+Math.cos(a)*0.08*s], (0.34+(i%4)*0.08)*s, a, 0.65+(i%3)*0.22, {wide:0.2, droop:0.15, cup:0.6, sway:0.25}); }
}
/* 側面が見える土の段。上は芝で、花を植える */
function block(b, x,z, w,d,h, season){
  const grass = season==='autumn'?0xb2b84a:0x84cc48;
  b.box(0xc98a5a, x,h*0.5-0.02,z, w,h,d,0.1, {dark:0.35, tex:'dirt'});
  b.box(0x9c6240, x,h*0.34,z, w+0.02,0.07,d+0.02,0.03);
  b.box(grass, x,h+0.05,z, w+0.1,0.2,d+0.1,0.09, {tex:'grass'});
  for(let i=-w/2+0.12;i<=w/2;i+=0.24) for(const s of [-1,1]) b.ball(grass, x+i,h-0.04,z+s*(d/2+0.02), 0.13,0.1,0.07, {seg:8, dark:0});
  for(let i=-d/2+0.12;i<=d/2;i+=0.24) for(const s of [-1,1]) b.ball(grass, x+s*(w/2+0.02),h-0.04,z+i, 0.07,0.1,0.13, {seg:8, dark:0});
}
function lantern(b, win, x,z, y=0){
  b.box(0x8d8478, x,y+0.07,z, 0.4,0.14,0.4,0.04); b.box(0x8d8478, x,y+0.36,z, 0.16,0.46,0.16,0.04);
  win.box(0xffe39a, x,y+0.74,z, 0.3,0.3,0.3,0.05);
  b.box(0x6f675d, x,y+0.93,z, 0.46,0.09,0.46,0.04); b.box(0x6f675d, x,y+1.02,z, 0.28,0.09,0.28,0.04);
}
function stream(b, z, x0, x1, bridges){
  const len = x1-x0, cx = (x0+x1)/2;
  b.box(0x2f9fd6, cx,0.02,z, len,0.08,0.9,0.02, {gloss:true, dark:0});
  for(let i=0;i<len*2.2;i++){ const x=x0+0.3+i*0.45; if(x<x1) b.box(0xbfeaff, x,0.066,z+((i*7)%5-2)*0.13, 0.22,0.008,0.035,0.003, {dark:0}); }
  for(const s of [-1,1]) for(let x=x0+0.25;x<x1;x+=0.52) b.box((Math.round(x*3)%2)?0xd8ccb4:0xc6b9a0, x,0.14,z+s*0.56, 0.48,0.26,0.26,0.09);
  for(const bx of bridges) for(let i=0;i<5;i++) b.box(i%2?0xc48d55:0xb57f48, bx-0.68+i*0.34,0.33,z, 0.31,0.12,1.6,0.04, {tex:'wood'});
}
function richDetails(b, win, L, name, season){
  const [hx,hz] = L.house, [fx,fz] = L.field;
  /* 家の石積みの段と階段 */
  b.box(0xd5c7ab, hx,0.24,hz-0.05, 5.2,0.48,3.7,0.08, {dark:0.25, tex:'stone'});
  for(let x=-2.4;x<=2.4;x+=0.6) b.box(0xb9ab90, hx+x,0.25,hz+1.81, 0.04,0.42,0.02,0.01);
  for(let z=-1.6;z<=1.6;z+=0.6) for(const s of [-1,1]) b.box(0xb9ab90, hx+s*2.61,0.25,hz+z, 0.02,0.42,0.04,0.01);
  for(let i=0;i<3;i++) b.box(0xc4b69a, hx+0.75,0.08+(2-i)*0.14-0.02,hz+2.05+i*0.3, 1.6,0.15,0.34,0.04, {tex:'stone'});
  /* 横の壁の窓と、軒から下がる蔦 */
  for(const s of [-1,1]){
    b.box(0xfff8e6, hx+s*2.14,1.95,hz+0.1, 0.1,0.98,1.05,0.04);
    win.box(0xfff1bd, hx+s*2.2,1.95,hz+0.1, 0.03,0.76,0.84,0.01);
    b.box(0xfff8e6, hx+s*2.22,1.95,hz+0.1, 0.03,0.8,0.07,0.01); b.box(0xfff8e6, hx+s*2.22,1.95,hz+0.1, 0.03,0.07,0.88,0.01);
    b.box(0x9a6a40, hx+s*2.28,1.38,hz+0.1, 0.26,0.22,1.1,0.05);
    for(let i=0;i<6;i++){ b.ball(0x57993c, hx+s*2.3,1.53,hz-0.35+i*0.18, 0.11,0.1,0.11); flower(b, hx+s*2.36,1.62,hz-0.35+i*0.18, [0xff8fa3,0xffd35a,0xffffff][i%3], 0.07); }
  }
  for(let i=0;i<9;i++){ const x = hx-2.2+i*0.55, n = 3+(i*5)%5; for(let k=0;k<n;k++) for(const t of [-1,1]) b.leaf(k%2?0x3f9140:0x64b04a, [x+t*0.03, 2.95-k*0.14, hz+1.55], 0.17, t*1.4, -0.5, {wide:0.55, sway:0.2+k*0.08}); }
  /* 水路と橋 */
  const B = L.bounds, sz = STREAM[name];
  stream(b, sz, B.x[0]-1.3, B.x[1]+1.3, name==='portrait' ? [2.7,-2.0] : [2.6,-4.6]);
  /* 高さのある花壇 */
  const blocks = name==='portrait'
    ? [[-6.3,-4.4,1.7,2.2,0.75],[-6.4,-1.6,1.5,1.6,0.45],[6.2,-2.6,1.5,2.0,0.8],[6.3,-0.2,1.3,1.6,0.4],[6.0,8.4,2.0,1.8,0.55],[-4.2,9.2,2.2,1.5,0.4]]
    : [[-11.2,-2.6,2.2,2.4,0.75],[-11.0,4.0,2.0,1.6,0.5],[11.2,-2.8,2.0,2.4,0.8],[10.8,5.0,2.4,1.6,0.55],[-6.2,7.4,3.0,1.5,0.4],[6.4,7.4,2.6,1.5,0.5]];
  blocks.forEach(([x,z,w,d,h],i)=>{
    block(b, x,z,w,d,h,season);
    const top = h+0.14;
    if(d<1) return;
    if(i%2) { hydrangea(b, x-w*0.18,z-d*0.12,1, top); spiky(b, x+w*0.24,z+d*0.22, 0xf2a93a, 1, top); }
    else { spiky(b, x-w*0.24,z+d*0.2, 0x55b85a, 1.1, top); spiky(b, x+w*0.05,z-d*0.25, 0x86cf52, 1, top); hydrangea(b, x+w*0.22,z+d*0.12,0.8, top); }
    if(i%3===0) lantern(b, win, x+w*0.3, z-d*0.3, top);
  });
  /* 水辺の草花と石、桶 */
  const R = rng(123);
  for(let x=B.x[0]; x<B.x[1]; x+=1.15){
    const s = R()>0.5?1:-1, z = sz+s*(0.85+R()*0.2);
    if(name==='portrait' && (Math.abs(x-2.7)<1.3 || Math.abs(x+2)<1.2)) continue;
    if(name==='landscape' && (Math.abs(x-2.6)<1.3 || Math.abs(x+4.6)<1.2)) continue;
    if(R()<0.35) b.ball(0xb6b0a4, x,0.14,z, 0.3+R()*0.18,0.2+R()*0.14,0.3, {seg:9, dark:0.35});
    else spiky(b, x,z, [0x4fae52,0x7cc84a,0xf0a63c][(R()*3)|0], 0.75);
  }
  for(const [x,z] of name==='portrait' ? [[fx-4.3,fz+1.2],[fx+0.3,fz-4.0]] : [[fx-4.4,fz+1.6],[fx+4.6,fz-2.6]]){ hydrangea(b,x,z,0.9); }
  lantern(b, win, fx+1.35, sz-1.0); lantern(b, win, hx+2.95, hz+2.2);
  const [tx,tz] = name==='portrait' ? [-5.4,1.6] : [6.6,3.9];
  b.add(G.cyl(1,0.9,26), 0x9c6638, {pos:[tx,0.34,tz], scale:[0.9,0.68,0.9]});
  b.add(G.cyl(1,1,26), 0x5fc4ea, {pos:[tx,0.69,tz], scale:[0.8,0.02,0.8], gloss:true, dark:0});
  for(const y of [0.14,0.56]) b.add(G.torus(1,0.045), 0x55483c, {pos:[tx,y,tz], rot:[Math.PI/2,0,0], scale:0.94});
}

function foxglove(b, x,z, y=0, color=0xfffdf0){
  for(let k=0;k<3;k++){
    const px = x+(k-1)*0.17, pz = z+(k%2)*0.12, h = 0.75+(k%2)*0.3+(k===1?0.15:0);
    b.rod(0x5f9a3a,[px,y,pz],[px,y+h,pz],0.022,0.012,{sway:0.3});
    for(let i=0;i<9;i++){ const a=i*2.4, t=i/9, r=0.072*(1-t*0.55); b.ball(color, px+Math.sin(a)*0.065, y+h*(0.42+t*0.6), pz+Math.cos(a)*0.065, r,r*1.15,r, {seg:8, sway:0.2+t*0.3, dark:0.15}); }
    for(let i=0;i<4;i++) b.leaf(0x4f9a40,[px,y+0.04,pz],0.3,i*1.6+k,0.6,{wide:0.3, sway:0.15});
  }
}
function crate(b, x,y,z, s=0.7, turn=0){
  b.push([x,y,z],[0,turn,0]);
  b.box(0xc58a50, 0,s/2,0, s,s,s,0.04, {tex:'wood'});
  for(const px of [-1,1]) for(const pz of [-1,1]) b.box(0x8a5530, px*s*0.46,s/2,pz*s*0.46, s*0.14,s*1.04,s*0.14,0.02, {tex:'wood'});
  for(const py of [0.07,0.93]) for(const p of [-1,1]){ b.box(0x9a6438, 0,s*py,p*s*0.5, s,s*0.13,0.04,0.015); b.box(0x9a6438, p*s*0.5,s*py,0, 0.04,s*0.13,s,0.015); }
  b.pop();
}
function sack(b, x,y,z, s=1){ b.ball(0xd9bd84, x,y+0.24*s,z, 0.28*s,0.28*s,0.25*s, {dark:0.25}); b.ball(0xc9a96e, x,y+0.53*s,z, 0.11*s,0.09*s,0.1*s); b.add(G.torus(1,0.25), 0x8a5a36, {pos:[x,y+0.5*s,z], rot:[Math.PI/2,0,0], scale:0.09*s}); }
function wheat(b, x,z, y=0, n=44){
  const R = rng(31);
  for(let i=0;i<n;i++){ const px=x+(R()-0.5)*1.3, pz=z+(R()-0.5)*1.3, h=0.55+R()*0.25;
    b.rod(0xd2b04a,[px,y,pz],[px,y+h,pz],0.014,0.01,{sway:0.55, seg:5});
    b.ball(mix(0xf2c94c,0xe2a838,R()), px,y+h+0.08,pz, 0.04,0.12,0.04, {seg:7, sway:0.65, dark:0.2}); }
}
function mushrooms(b, x,z, y=0){ for(const [dx,dz,s] of [[0,0,1],[0.2,0.1,0.65],[-0.14,0.17,0.5]]){ b.rod(0xf5ecd8,[x+dx,y,z+dz],[x+dx,y+0.2*s,z+dz],0.05*s,0.04*s); b.ball(0xd8503c,x+dx,y+0.21*s,z+dz,0.14*s,0.085*s,0.14*s); for(let i=0;i<3;i++) b.ball(0xfff6e4,x+dx+Math.sin(i*2.1)*0.08*s,y+0.28*s,z+dz+Math.cos(i*2.1)*0.08*s,0.022*s,0.012*s,0.022*s,{seg:6}); } }
/* 切り株にとまる丸い小鳥の置物（この農園の目印） */
function birdStatue(b, x,z){
  b.add(G.cyl(0.9,1,14), 0x9a6a40, {pos:[x,0.22,z], scale:[0.36,0.44,0.36], tex:'wood'});
  b.ball(0x7fc3b0, x,0.74,z, 0.3,0.32,0.28); b.ball(0xfdf3da, x,0.66,z+0.14, 0.2,0.2,0.17); b.ball(0x7fc3b0, x,1.09,z+0.02, 0.21);
  for(const s of [-1,1]){ b.ball(0x2f2420, x+s*0.08,1.13,z+0.2, 0.028); b.ball(0x5fa997, x+s*0.29,0.74,z, 0.07,0.18,0.14); }
  b.add(G.cone(10), 0xf2a23a, {pos:[x,1.07,z+0.25], rot:[Math.PI/2,0,0], scale:[0.06,0.11,0.05]});
  b.leaf(0x6aa83f,[x,1.28,z],0.2,0.8,0.7,{wide:0.45});
}
function pergola(b, x,z){
  for(const dx of [0,1.55]) for(const dz of [-0.6,1.25]) b.box(0xa5693c, x+dx,1.3,z+dz, 0.17,2.6,0.17,0.04, {tex:'wood'});
  for(const dz of [-0.6,1.25]) b.box(0xb5794a, x+0.78,2.62,z+dz, 2.05,0.16,0.18,0.04, {tex:'wood'});
  for(let i=0;i<6;i++) b.box(0xc4895a, x+i*0.31,2.75,z+0.32, 0.12,0.11,2.25,0.03, {tex:'wood'});
  const R = rng(61);
  for(let i=0;i<22;i++){ const px=x+R()*1.6, pz=z-0.6+R()*1.9;
    leafClump(b, px,2.88,pz, 0.2+R()*0.08, 200+i, [0x3f8a3c,0x5caa46,0x86c955]);
    if(i%3===0) flower(b, px,3.14,pz, [0xffd35a,0xff9a4a,0xffffff][(i/3)%3|0], 0.11); }
  for(let i=0;i<11;i++){ const px=x+(i%6)*0.31, pz=i<6?z+1.33:z-0.6, n=3+(i*7)%6; for(let k=0;k<n;k++) for(const t of [-1,1]) b.leaf(k%2?0x3f9140:0x6ab44c,[px+t*0.03,2.55-k*0.15,pz], 0.16, t*1.4+i, -0.5, {wide:0.55, sway:0.2+k*0.08}); }
  b.box(0xb5794a, x+0.78,0.45,z-0.3, 1.2,0.1,0.45,0.03, {tex:'wood'});
  for(const dx of [0.35,1.2]) b.box(0x8a5530, x+dx,0.22,z-0.3, 0.1,0.44,0.36,0.03);
  b.add(G.cyl(1,0.75,14), 0xc4714c, {pos:[x+0.6,0.66,z-0.3], scale:[0.15,0.28,0.15]}); hydrangea(b, x+0.6,z-0.3,0.42, 0.62);
}
function clutter(b, win, L, name){
  const [hx,hz] = L.house, [fx,fz] = L.field, B = L.bounds, sz = STREAM[name];
  pergola(b, hx+2.75, hz+0.3);
  const P = name==='portrait';
  /* 木箱と袋の山 */
  const [cx,cz] = P ? [5.2,-5.8] : [8.2,-5.4];
  crate(b, cx,0,cz, 0.8, 0.2); crate(b, cx+0.85,0,cz+0.15, 0.65, -0.25); crate(b, cx+0.2,0.8,cz, 0.55, 0.5);
  sack(b, cx-0.62,0,cz+0.35); sack(b, cx-0.3,0,cz+0.75,0.85); sack(b, fx-4.2,0,fz+2.7,0.9); crate(b, fx-4.3,0,fz-2.9,0.6,0.4);
  /* 麦の段 */
  const [wx,wz] = P ? [-5.6,-7.0] : [-9.4,1.0];
  block(b, wx,wz, 1.7,1.7,0.35, 'summer'); wheat(b, wx,wz, 0.49);
  birdStatue(b, ...(P ? [4.4,-6.9] : [6.4,-1.0]));
  for(const [x,z] of P ? [[hx-2.6,hz+2.6],[1.4,-7.4],[5.9,2.3],[-6.0,4.7],[2.0,8.3],[-1.0,9.0]] : [[hx-2.7,hz+2.6],[-4.6,-5.6],[10.0,1.6],[-9.6,5.0],[1.0,7.2],[9.6,-1.2]]) foxglove(b,x,z);
  for(const [x,z] of P ? [[-5.2,-5.9],[5.5,4.6],[0.6,8.6],[-6.6,9.0]] : [[-8.8,-4.4],[10.4,7.0],[-3.0,7.6],[12.2,1.4]]) mushrooms(b,x,z);
  /* 茂み・花・草むら・石を、道と建物と畑を避けてすきまに */
  const R = rng(202), keep = ['house','shed','shop','board','deck','basket','flowers','land','avatar'];
  const clear = (x,z) => {
    if(Math.abs(z-sz)<1.15) return false;
    if(z>sz && Math.abs(x-CANAL_X[name])<0.8) return false;
    if(Math.abs(x-fx)<4.0 && z>fz-3.9 && z<fz+6.4) return false;
    if(keep.some(k=>{ const [ax,az]=L[k], r = k==='house'?3.6 : k==='deck'?2.9 : 1.6; return Math.abs(x-ax)<r && Math.abs(z-az)<r; })) return false;
    return !L.paths.some(pts=>pts.some((p,i)=>{ if(!i) return false; const [ax,az]=pts[i-1], dx=p[0]-ax, dz=p[1]-az, t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz))); return Math.hypot(x-ax-dx*t, z-az-dz*t)<1.25; }));
  };
  let placed = 0;
  for(let i=0;i<600 && placed<(P?46:58);i++){
    const x = B.x[0]-0.9 + R()*(B.x[1]-B.x[0]+1.8), z = B.back+1.4 + R()*(B.front-B.back-5.5);
    if(!clear(x,z)) continue;
    const k = placed++%6;
    if(k===0) hydrangea(b,x,z,0.75+R()*0.35);
    else if(k===1) spiky(b,x,z,0x58b84e,1+R()*0.3);
    else if(k===2) spiky(b,x,z,R()>0.5?0xf4a83a:0x9bd45a,0.8);
    else if(k===3) leafClump(b,x,0.3,z,0.42,300+i,[0x2f7a3c,0x4a9a44,0x78bb52]);
    else if(k===4){ for(let j=0;j<5;j++){ const fx2=x+(R()-0.5)*0.8, fz2=z+(R()-0.5)*0.8; b.rod(0x5f9a3a,[fx2,0,fz2],[fx2,0.24,fz2],0.018,0.015,{sway:0.3}); flower(b,fx2,0.25,fz2,[0xff8fa3,0xffd35a,0xffffff,0xb99cf0][(R()*4)|0],0.1); } }
    else for(let j=0;j<3;j++) b.ball(j?0xc2bcae:0xaaa396, x+(j-1)*0.3,0.1,z+(j%2)*0.22, 0.26-j*0.05,0.19-j*0.04,0.24-j*0.04, {seg:9, dark:0.35, tex:'stone'});
  }
  /* 道の敷石 */
  for(const pts of L.paths) for(let i=1;i<pts.length;i++){
    const [ax,az]=pts[i-1], [bx,bz]=pts[i], len=Math.hypot(bx-ax,bz-az), n=Math.ceil(len/0.52), nx=-(bz-az)/len, nz=(bx-ax)/len;
    for(let k=0;k<n;k++) for(const s of [-1,0,1]){
      const t=(k+R()*0.4)/n, x=ax+(bx-ax)*t+nx*s*0.45+(R()-0.5)*0.1, z=az+(bz-az)*t+nz*s*0.45+(R()-0.5)*0.1;
      if(Math.abs(z-sz)<0.75) continue;
      b.add(G.cyl(0.9,1,7), mix(0xe6d3ac,0xc4ad86,R()), {pos:[x,0.025,z], rot:[0,R()*3,0], scale:[0.2+R()*0.06,0.05,0.18+R()*0.05], tex:'plaster', dark:0});
    }
  }
}

/* 田んぼ：農園の手前に橋でつながる土地。中心は景色を作るときに決める。 */
const PADDY_AT = {x:0, z:0, edge:0};
function paddyLand(b, win, edge, open, season){
  const cx = PADDY_AT.x, cz = PADDY_AT.z, winter = season==='winter';
  b.box(winter?0xcfe3c8:0x86bd55, cx,-0.5,cz, 9.0,1.0,8.0,0.2);
  b.box(0xc99565, cx,-1.5,cz, 8.8,1.2,7.8,0.2, {dark:0.4, tex:'dirt'});
  for(let x=-4.3;x<=4.31;x+=0.86) for(const s of [-1,1]) b.ball(0x6cb34a, cx+x,-0.04,cz+s*3.95, 0.55,0.14,0.26);
  for(let z=-3.5;z<=3.51;z+=0.875) for(const s of [-1,1]) b.ball(0x6cb34a, cx+s*4.45,-0.04,cz+z, 0.26,0.14,0.55);
  for(let z=edge-0.5; z<=cz-3.6; z+=0.34) b.box(0xc48d55, cx-2.4,0.09,z, 1.5,0.12,0.3,0.04, {tex:'wood'});
  for(const s of [-1,1]){ const rx = cx-2.4+s*0.75; b.rod(0x8a5c35,[rx,0,edge-0.4],[rx,0.55,edge-0.4],0.07); b.rod(0x8a5c35,[rx,0,cz-3.7],[rx,0.55,cz-3.7],0.07); b.rod(0xa8743f,[rx,0.45,edge-0.4],[rx,0.45,cz-3.7],0.04); }
  for(const [dx,dz] of [[-3.95,-3.1],[3.95,-3.1],[-3.95,3.1],[3.95,3.1],[-3.95,0],[2.2,3.55],[-2.2,3.55]]) hydrangea(b, cx+dx, cz+dz, 0.55);
  b.push([cx+3.85,0,cz]); win.push([cx+3.85,0,cz]); DECOR_BUILD.scarecrow(b, win); b.pop(); win.pop();
  lantern(b, win, cx+1.3, cz-3.55);
  if(!open){
    /* 水を張る前の乾いた土と、縄の囲い */
    for(const sx of [-1,1]) for(const sz of [-1,1]){
      const x = cx+sx*1.95, z = cz+sz*1.62;
      b.box(0xb08a62, x,0.03,z, 2.9,0.06,2.7,0.02, {tex:'dirt'});
      for(const a of [-1,1]) for(const c of [-1,1]) b.rod(0x9a6a40,[x+a*1.35,0,z+c*1.25],[x+a*1.35,0.4,z+c*1.25],0.06);
      for(const c of [-1,1]){ b.rod(0xe0c593,[x-1.35,0.3,z+c*1.25],[x+1.35,0.3,z+c*1.25],0.025); b.rod(0xe0c593,[x+c*1.35,0.3,z-1.25],[x+c*1.35,0.3,z+1.25],0.025); }
    }
  }
}
function buildPaddy(wet){
  const g = new THREE.Group();
  const mud = new THREE.Mesh(new THREE.BoxGeometry(2.9,0.08,2.7), new THREE.MeshLambertMaterial({map:soilTexture(), color: wet?0x9a8578:0xffffff}));
  mud.position.y = 0.02; mud.receiveShadow = true; g.add(mud); g.userData.soil = mud;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2.9,2.7), new THREE.MeshPhongMaterial({color:0x56b4e0, specular:0xffffff, shininess:90, transparent:true, opacity:0.58, depthWrite:false}));
  water.rotation.x = -Math.PI/2; water.position.y = 0.12; g.add(water);
  const b = new Batch();
  for(const s of [-1,1]){ b.box(0x9b7248, 0,0.11,s*1.48, 3.25,0.22,0.26,0.08, {tex:'dirt'}); b.box(0x9b7248, s*1.55,0.11,0, 0.24,0.22,2.7,0.08, {tex:'dirt'}); }
  const R = rng(9);
  for(let i=0;i<26;i++){ const s = R()<0.5?-1:1, side = R()<0.5; const x = side ? (R()-0.5)*3 : s*1.55, z = side ? s*1.48 : (R()-0.5)*2.7;
    for(let k=0;k<3;k++) b.leaf(0x6fb443, [x,0.21,z], 0.15, k*2.1+i, 0.9, {wide:0.18, sway:0.3}); }
  g.add(b.group());
  return g;
}
/* 実った田んぼに来るスズメ */
function sparrow(){
  const b = new Batch();
  b.ball(0xa06b3f,0,0,0,0.13,0.11,0.17); b.ball(0x8a5530,0,0.11,0.1,0.09,0.09,0.09); b.ball(0xf1e2c4,0,-0.03,0.05,0.09,0.08,0.11);
  b.add(G.cone(8),0x4a3524,{pos:[0,0.1,0.21],rot:[Math.PI/2,0,0],scale:[0.03,0.08,0.03]}); b.box(0x7a4a2a,0,0.04,-0.2,0.08,0.03,0.14,0.01);
  return b.group();
}

/* 水路：川から手前へ伸び、橋の下の空いた所を樋で渡って、田んぼの真ん中を通る。 */
const CANAL_X = {portrait:0.9, landscape:-0.8};
function canalPoints(name){
  const x = CANAL_X[name], edge = PADDY_AT.edge, cx = PADDY_AT.x, cz = PADDY_AT.z;
  return [[x, STREAM[name]+0.45], [x, edge-1.1], [cx, edge-1.1], [cx, cz+3.3]].filter((p,i,a)=>!i || p[0]!==a[i-1][0] || p[1]!==a[i-1][1]);
}
/* 川からの道のり d の位置 */
function canalAt(pts, d){
  for(let i=1;i<pts.length;i++){
    const [ax,az]=pts[i-1], [bx,bz]=pts[i], len = Math.hypot(bx-ax,bz-az);
    if(d<=len || i===pts.length-1){ const t = Math.min(1,d/len); return [ax+(bx-ax)*t, az+(bz-az)*t, Math.atan2(bx-ax,bz-az)]; }
    d -= len;
  }
}
const canalLength = pts => pts.reduce((n,p,i)=> i ? n+Math.hypot(p[0]-pts[i-1][0], p[1]-pts[i-1][1]) : 0, 0);
function buildCanal(name, dug){
  const g = new THREE.Group(), b = new Batch(), pts = canalPoints(name), total = canalLength(pts), step = 0.3, edge = PADDY_AT.edge;
  const done = total*dug/CANAL.segments, full = dug>=CANAL.segments;
  for(let d=step/2; d<total; d+=step){
    const [x,z,a] = canalAt(pts,d), bridge = z>edge-0.2 && z<PADDY_AT.z-3.9;
    b.push([x,0,z],[0,a,0]);
    if(d<done){
      if(bridge){ b.box(0x9a6a40, 0,0.0,0, 0.56,0.08,step+0.03,0.01, {tex:'wood'}); for(const s of [-1,1]) b.box(0xb07c48, s*0.27,0.11,0, 0.08,0.18,step+0.03,0.02, {tex:'wood'}); }
      else { b.box(0x6b4a30, 0,0.025,0, 0.44,0.04,step+0.04,0.01, {dark:0}); for(const s of [-1,1]) b.box((Math.round(d/step)%2)?0xd8ccb4:0xc6b9a0, s*0.28,0.09,0, 0.16,0.18,step-0.02,0.05); }
      if(full){ b.box(0x2f9fd6, 0,0.085,0, 0.4,0.05,step+0.04,0.01, {gloss:true, dark:0}); if(Math.round(d/step)%3===0) b.box(0xbfeaff, 0.06,0.115,0, 0.04,0.006,0.16,0.002, {dark:0}); }
    } else if(Math.round(d/step)%3===0){
      /* まだ掘っていない所は、杭と縄の目印 */
      for(const s of [-1,1]) b.rod(0x9a6a40,[s*0.3,0,0],[s*0.3,0.28,0],0.035);
      b.rod(0xe0c593,[-0.3,0.22,0],[0.3,0.22,0],0.018);
    }
    b.pop();
  }
  if(full){
    /* 水を喜んで来るカエルと魚 */
    for(const [dx,dz] of [[-0.45,0.35],[0.5,-2.6]]){ const x=PADDY_AT.x+dx, z=PADDY_AT.z+dz;
      b.ball(0x5cae36,x,0.26,z,0.14,0.09,0.16); for(const s of [-1,1]){ b.ball(0x6fc144,x+s*0.07,0.35,z+0.07,0.05,0.05,0.05); b.ball(0x1f2a18,x+s*0.07,0.36,z+0.115,0.022,0.022,0.022); } }
    for(const d of [total*0.18, total*0.5]){ const [x,z,a] = canalAt(pts,d); b.push([x,0.13,z],[0,a,0]); b.ball(0xf07a2a,0,0,0,0.06,0.04,0.13,{gloss:true}); b.ball(0xf07a2a,0,0,-0.15,0.06,0.03,0.04); b.pop(); }
  }
  g.add(b.group());
  return g;
}

/* 景色一式を組み立てる */
function buildScenery(layoutName, opts){
  const L = LAYOUT[layoutName], {season, roof, decor, expanded, groundSize, rich, paddy} = opts;
  const root = new THREE.Group(), b = new Batch(), win = new Batch(), hits = [];
  const hit = (id, x,y,z, w,h,d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshBasicMaterial({visible:false})); m.position.set(x,y,z); m.userData.hit = id; root.add(m); hits.push(m); };

  /* 地面（高台）とがけ */
  const B = L.bounds, W = B.x[1]-B.x[0]+(rich?3.2:14), D = B.front-B.back+(rich?(layoutName==='portrait'?-1.5:-0.5):8), cz = B.back + D/2;
  const tex = groundTexture(L, season, groundSize);
  const gg = new THREE.PlaneGeometry(W, D); gg.rotateX(-Math.PI/2); gg.translate(0,0,cz);
  const uv = gg.attributes.uv, p = gg.attributes.position;
  for(let i=0;i<p.count;i++) uv.setXY(i, p.getX(i)/44+0.5, 0.5-p.getZ(i)/44);
  const ground = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({map:tex})); ground.receiveShadow = true; root.add(ground);
  for(let x=-W/2; x<W/2; x+=1.3){ b.box(0xb98a5a, x+0.65,-0.75,B.back-0.25, 1.36,1.4,0.5,0.2); b.ball(0x6cb34a, x+0.65,-0.06,B.back, 0.8,0.14,0.34); }
  if(rich){
    for(const s of [-1,1]) for(let z=B.back; z<B.back+D; z+=1.3){ b.box(0xc99565, s*(W/2+0.1),-0.95,z+0.65, 0.5,1.8,1.36,0.2, {dark:0.4, tex:'dirt'}); b.ball(0x6cb34a, s*W/2,-0.06,z+0.65, 0.34,0.14,0.8); }
    for(let x=-W/2; x<W/2; x+=1.3){ b.box(0xc99565, x+0.65,-0.95,B.back+D+0.1, 1.36,1.8,0.5,0.2, {dark:0.4, tex:'dirt'}); b.ball(0x6cb34a, x+0.65,-0.06,B.back+D, 0.8,0.14,0.34); }
  }
  /* 奥の海と丘 */
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(160,50), new THREE.MeshLambertMaterial({color:0x69c4de}));
  sea.rotation.x = -Math.PI/2; sea.position.set(0,-4.5,B.back-24); if(!rich) root.add(sea);
  for(const [x,dz,s,c] of [[-13,9,5,0x5f9f62],[-4,15,3.4,0x78b27a],[11,11,4.4,0x62a366],[20,17,6,0x80b98a],[-23,18,6,0x74ad80]])
    if(!rich) b.ball(season==='winter'?mix(c,0xd8e8f0,0.3):c, x,-4.5,B.back-dz, s,s*0.62,s*0.8, {seg:20, dark:0.3});

  /* 奥の柵 */
  for(let x=rich?-W/2+0.4:B.x[0]-4; x<(rich?W/2-3.8:B.x[1]+3); x+=4.4) fence(b, x,B.back+0.55, x+3.8,B.back+0.55);

  const at = (key, fn) => { const [x,z] = L[key]; b.push([x,0,z]); win.push([x,0,z]); fn(); b.pop(); win.pop(); };
  at('house', ()=>{ if(rich){ b.push([0,0.45,0]); win.push([0,0.45,0]); } house(b, win, roof, season, rich); if(rich){ b.pop(); win.pop(); } }); hit('house', L.house[0],2,L.house[1], 4.6,4,3.2);
  at('shop', ()=>shopHut(b, win)); hit('shop', L.shop[0],1.4,L.shop[1], 2.8,3.2,2.2);
  at('shed', ()=>shed(b)); hit('storage', L.shed[0],1.2,L.shed[1], 2.4,2.6,1.6);
  at('board', ()=>board(b)); hit('board', L.board[0],1.2,L.board[1], 2.5,2.6,1.2);
  at('deck', ()=>deck(b)); hit('deck', L.deck[0],0.4,L.deck[1], 4.6,0.9,3.4);
  at('basket', ()=>basketBase(b)); hit('storage', L.basket[0],0.7,L.basket[1], 1.7,1.5,1.3);
  at('flowers', ()=>flowerBed(b, season)); hit('flowers', L.flowers[0],0.5,L.flowers[1], 2.1,1,2.4);

  if(!rich) L.trees.forEach(([x,z,f],i)=>tree(b, x,z,f, season, 40+i*7));
  else {
    L.trees.forEach(([x,z,f],i)=>{ if(i%2) puffy(b,x,z,1.05,season); else tree(b,x,z,f,season,40+i*7); });
    const back = layoutName==='portrait' ? [[-5.6,-12.4,1.15],[-3.6,-13.2,0.95],[3.4,-12.6,1.2],[5.6,-11.4,0.95],[6.8,-9.4,1.05],[-6.9,-10.6,0.9]] : [[-12,-8.6,1.2],[-9.2,-9.2,0.95],[6.8,-9,1.15],[8.4,-8.4,0.9],[11.6,-7.6,1.2],[-1,-9.3,1.0]];
    back.forEach(([x,z,s])=>pine(b,x,z,s));
    richDetails(b, win, L, layoutName, season);
    clutter(b, win, L, layoutName);
  }

  /* 畑の柵（手前は中央をあける） */
  const [fx,fz] = L.field, x0 = fx-3.45, x1 = fx+3.45, z0 = fz-3.35, z1 = fz-3.35 + (expanded?8.8:6.65);
  fence(b, x0,z0, x1,z0); fence(b, x0,z0+0.2, x0,z1); fence(b, x1,z0+0.2, x1,z0+2.4);
  fence(b, x0+0.5,z1, fx-1.0,z1); fence(b, fx+1.0,z1, x1,z1);

  /* これから広がる土地 */
  if(!expanded){
    const [lx,lz] = L.land;
    for(const [dx,dz] of [[-1.3,-1.1],[1.3,-1.1],[-1.3,1.4],[1.3,1.4]]) b.rod(0x9a6a40,[lx+dx,0,lz+dz],[lx+dx,0.5,lz+dz],0.1,0.09);
    for(const [a,c] of [[[-1.3,-1.1],[1.3,-1.1]],[[1.3,-1.1],[1.3,1.4]],[[-1.3,1.4],[1.3,1.4]],[[-1.3,-1.1],[-1.3,1.4]]]) b.rod(0xe0c593,[lx+a[0],0.38,lz+a[1]],[lx+c[0],0.38,lz+c[1]],0.028);
    b.rod(0x8a5c35,[lx,0,lz],[lx,0.8,lz],0.08); b.box(0xc48d55,lx,0.95,lz,1.1,0.55,0.12,0.05);
    for(const dx of [-0.25,0,0.25]) b.leaf(0x6aa83f,[lx,0.9,lz+0.09],0.28,dx*4,1.2,{wide:0.4});
    hit('land', lx,0.6,lz, 2.6,1.2,2.6);
  }

  for(const id of decor){ const [x,z] = L.decor[id]; b.push([x,0,z]); win.push([x,0,z]); DECOR_BUILD[id](b, win); b.pop(); win.pop(); }

  /* 田んぼの土地 */
  const edge = B.back+D;
  PADDY_AT.x = layoutName==='portrait' ? -0.6 : -0.8; PADDY_AT.z = edge+5.2; PADDY_AT.edge = edge;
  { const pts = canalPoints(layoutName), total = canalLength(pts);
    for(let d=0.8; d<total; d+=1.6){ const [x,z] = canalAt(pts,d); hit('canal', x,0.3,z, 1.1,0.7,1.5); } }
  paddyLand(b, win, edge, paddy, season);
  if(!paddy) hit('paddyland', PADDY_AT.x,0.4,PADDY_AT.z, 6.5,0.8,6);

  /* 茂み・草・石・手前の丸太 */
  const R = rng(77);
  const busy = (x,z) => ['house','shed','shop','board','deck','basket','flowers','land','field'].some(k=>{ const [ax,az]=L[k]; const r = k==='field'?4.4:k==='house'||k==='deck'?3:1.8; return Math.abs(x-ax)<r && Math.abs(z-az)<r; });
  const onPath = (x,z) => L.paths.some(pts=>pts.some((p1,i)=>{ if(!i) return false; const [ax,az]=pts[i-1],[cx,cz2]=p1, dx=cx-ax, dz=cz2-az, t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz))); return Math.hypot(x-ax-dx*t, z-az-dz*t)<1.2; }));
  const hw = (B.x[1]-B.x[0])/2;
  [[-hw,-11],[hw-0.4,-10.6],[-hw+0.2,-2.8],[hw,-1.4],[-hw,4.4],[hw-0.2,7.6],[-hw+0.4,9.4],[-2.4,9.8],[0,10],[hw-1.8,9.8]].forEach(([x,z],i)=>{ if(!rich&&!busy(x,z)&&!onPath(x,z)&&z<B.front-0.5) bush(b,x,z,0.9+(i%3)*0.18,90+i,season); });
  for(let i=0;i<190;i++){
    const x = B.x[0]-3 + R()*(B.x[1]-B.x[0]+6), z = B.back+1 + R()*(B.front-B.back);
    if((z>STREAM[layoutName] && Math.abs(x-CANAL_X[layoutName])<0.6)||busy(x,z)||onPath(x,z)||(rich&&(Math.abs(z-STREAM[layoutName])<0.9||Math.abs(x)>W/2-0.3||z>B.back+D-0.3))) continue;
    const c = season==='winter'?0x4f9a50:season==='autumn'?0xa7a83e:0x57a83c;
    for(let k=0;k<5;k++) b.leaf(c, [x,0,z], 0.2+R()*0.17, k*1.26+i, 1.0, {wide:0.14, sway:0.3, droop:0.3});
    if(i%7===0 && season!=='winter') flower(b,x+0.2,0.16,z,[0xffffff,0xffd35a,0xff9fb2][i%3],0.08);
    if(i%19===0) b.ball(0xbdb6a8, x-0.3,0.04,z+0.2, 0.22,0.11,0.18);
  }
  if(L.view.w < 15) for(let i=0;i<5;i++){ const x=-4.6+i*0.55, h=0.45+(i%2)*0.3, z=8.4+(i%2)*0.2; b.rod(0x8a5c35,[x,0,z],[x,h,z],0.22,0.2,{seg:12}); b.add(G.cyl(1,1,12),0xe4bd84,{pos:[x,h+0.012,z],scale:[0.18,0.03,0.18]}); }

  const static_ = b.group(); root.add(static_);
  const winMat = new THREE.MeshLambertMaterial({color:0xffffff, vertexColors:true, emissive:0xffc766, emissiveIntensity:0});
  const winG = win.group(false,false); winG.traverse(o=>{ if(o.isMesh) o.material = winMat; }); root.add(winG);
  return {root, hits, winMat};
}

/* 畑の区画の位置 */
function plotPos(layoutName, i){
  const [fx,fz] = LAYOUT[layoutName].field;
  if(i>=PADDY.first){ const k = i-PADDY.first; return [PADDY_AT.x + (k%2?1.95:-1.95), PADDY_AT.z + (k<2?-1.62:1.62)]; }
  return [fx + ((i%3)-1)*PLOT_GAP, fz + (((i/3)|0)-1)*PLOT_GAP];
}
function buildPlot(wet, season, rich){
  const g = new THREE.Group();
  const soil = new THREE.Mesh(G.rbox(1.9,0.26,1.9,0.12), new THREE.MeshLambertMaterial({map: rich?richSoil():soilTexture(), color: wet?0x9a8578:0xffffff}));
  soil.position.y = rich ? 0.36 : 0.06; soil.receiveShadow = true; soil.castShadow = true; g.add(soil); g.userData.soil = soil;
  if(rich){
    const b = new Batch();
    for(const s of [-1,1]) for(let k=-0.81;k<=0.82;k+=0.27){ b.box(0xb0713f, k,0.22,s*0.97, 0.25,0.46,0.12,0.04, {dark:0.3, tex:'wood'}); b.box(0xa3683a, s*0.97,0.22,k, 0.12,0.46,0.25,0.04, {dark:0.3, tex:'wood'}); }
    for(const x of [-0.97,0.97]) for(const z of [-0.97,0.97]) b.box(0x8a5530, x,0.27,z, 0.18,0.56,0.18,0.05, {tex:'wood'});
    for(const s of [-1,1]){ b.box(0xc58a50, 0,0.47,s*0.99, 2.1,0.09,0.2,0.03, {tex:'wood'}); b.box(0xbd824a, s*0.99,0.47,0, 0.2,0.09,1.8,0.03, {tex:'wood'}); }
    const R = rng(4); for(let i=0;i<46;i++){ const x=(R()-0.5)*1.6, z=(R()-0.5)*1.6, r=0.035+R()*0.055; b.ball(mix(0x8a5530,0x5a3420,R()), x,0.49,z, r,r*0.6,r, {seg:6}); }
    g.add(b.group());
  }
  return g;
}
