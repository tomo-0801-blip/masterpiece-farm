/* たぴログの部品：写真の保存、カレンダーの集計、六角形のグラフ */
'use strict';
const EXERCISES = ['ピラティス','ウォーキング','ランニング','筋トレ','ストレッチ','ヨガ','その他'];
/* 六角形の6つの軸（上から時計回り） */
const AXES = [['move','運動'],['walk','ウォーキング'],['veg','野菜'],['sleep','睡眠・休息'],['water','水分'],['care','セルフケア']];

/* 写真は大きいので、記録とは別の場所（端末内のデータベース）に置く */
const Photos = (()=>{
  const memory = new Map();
  let db = null, persistent = true;
  const open = () => db || (db = new Promise((ok,ng)=>{
    const r = indexedDB.open('mp-farm-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error);
  }));
  async function run(mode, fn){
    const d = await open();
    return new Promise((ok,ng)=>{ const t = d.transaction('photos', mode), q = fn(t.objectStore('photos')); t.oncomplete = ()=>ok(q.result); t.onerror = t.onabort = ()=>ng(t.error); });
  }
  return {
    get persistent(){ return persistent; },
    async put(id, data){ memory.set(id, data); try{ await run('readwrite', s=>s.put(data, id)); }catch(_){ persistent = false; } },
    async get(id){ if(memory.has(id)) return memory.get(id); try{ const v = await run('readonly', s=>s.get(id)); if(v) memory.set(id, v); return v; }catch(_){ persistent = false; } },
    async remove(id){ memory.delete(id); try{ await run('readwrite', s=>s.delete(id)); }catch(_){} }
  };
})();

/* 長い辺を900pxに縮めて保存する */
function shrinkPhoto(file){
  return new Promise((ok,ng)=>{
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 900/Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ng(new Error('decode')); };
    img.src = url;
  });
}

/* その日にできた軸 */
function axesOfDay(entry, habits){
  const set = new Set();
  if(!entry) return set;
  for(const id of entry.done||[]){ const h = habits.find(x=>x.id===id); set.add(h ? h.kind : id); }
  if(entry.care?.length) set.add('care');
  if(entry.lesson) set.add('move');
  for(const e of entry.exercises||[]) set.add(e.type==='ウォーキング' ? 'walk' : 'move');
  return set;
}

function monthStats(log, habits, year, month){
  const now = new Date(), total = new Date(year, month+1, 0).getDate();
  const current = year===now.getFullYear() && month===now.getMonth();
  const elapsed = current ? now.getDate() : total;
  const prefix = `${year}-${String(month+1).padStart(2,'0')}-`;
  const st = {total, elapsed, days:Object.fromEntries(AXES.map(([k])=>[k,0])), active:0, minutes:0, exercises:0, photos:0};
  for(const [k,e] of Object.entries(log)){
    if(!k.startsWith(prefix)) continue;
    const set = axesOfDay(e, habits);
    for(const a of set) if(a in st.days) st.days[a]++;
    if(set.size || e.photos?.length || e.memo) st.active++;
    for(const x of e.exercises||[]){ st.exercises++; st.minutes += x.min||0; }
    st.photos += e.photos?.length||0;
  }
  return st;
}

function radarSVG(st){
  const cx = 170, cy = 140, R = 90;
  const at = (i, r) => { const a = -Math.PI/2 + i*Math.PI/3; return [cx+Math.cos(a)*r, cy+Math.sin(a)*r]; };
  const ring = r => AXES.map((_,i)=>at(i,r).map(n=>n.toFixed(1)).join(',')).join(' ');
  const vals = AXES.map(([k])=>Math.min(1, st.days[k]/st.elapsed));
  const shape = vals.map((v,i)=>at(i, v*R).map(n=>n.toFixed(1)).join(',')).join(' ');
  const label = AXES.map(([k,n],i)=>{
    const [x,y] = at(i, R+18), anchor = Math.abs(x-cx)<5 ? 'middle' : x>cx ? 'start' : 'end';
    const dy = i===0 ? -14 : i===3 ? 10 : -2;
    return `<text x="${x.toFixed(1)}" y="${(y+dy).toFixed(1)}" text-anchor="${anchor}" class="ax">${n}<tspan x="${x.toFixed(1)}" dy="16" class="num">${st.days[k]}日</tspan></text>`;
  }).join('');
  return `<svg class="radar" viewBox="0 0 340 290" role="img" aria-label="${AXES.map(([k,n])=>`${n}${st.days[k]}日`).join('、')}">
    <polygon points="${ring(R)}" class="base"/>
    ${[0.25,0.5,0.75].map(f=>`<polygon points="${ring(R*f)}" class="grid"/>`).join('')}
    ${AXES.map((_,i)=>{ const [x,y] = at(i,R); return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" class="grid"/>`; }).join('')}
    <polygon points="${shape}" class="area"/>
    ${vals.map((v,i)=>{ const [x,y] = at(i,v*R); return v ? `<circle cx="${x}" cy="${y}" r="4.5" class="pt"><title>${AXES[i][1]} ${st.days[AXES[i][0]]}日（${Math.round(v*100)}%）</title></circle>` : ''; }).join('')}
    ${label}
  </svg>`;
}
