// lib/renderer.js  — Full HD 1080×1920 Islamic canvas renderer

export const VW = 1080, VH = 1920;

export const THEMES = {
  night:   { bg0:'#020C1E', bg1:'#061A34', bg2:'#0A2448', accent:'#D4AF37', text:'#F0E6C0', panelBg:'rgba(4,14,28,0.94)' },
  golden:  { bg0:'#0C0800', bg1:'#1A1200', bg2:'#261A00', accent:'#FFD700', text:'#FFF4CC', panelBg:'rgba(12,8,0,0.95)'   },
  emerald: { bg0:'#02100A', bg1:'#041E0F', bg2:'#072E17', accent:'#00C853', text:'#C8F5D8', panelBg:'rgba(2,12,7,0.95)'   },
  royal:   { bg0:'#08020E', bg1:'#120420', bg2:'#1C0632', accent:'#9C27B0', text:'#EED8FF', panelBg:'rgba(8,2,14,0.95)'   },
  dawn:    { bg0:'#1A0A00', bg1:'#2E1200', bg2:'#3D1800', accent:'#FF9800', text:'#FFE0B2', panelBg:'rgba(20,8,0,0.95)'   },
};

function rgb(hex) {
  const r=parseInt(hex.slice(1,3),16), g=parseInt(hex.slice(3,5),16), b=parseInt(hex.slice(5,7),16);
  return `${r},${g},${b}`;
}

// ── 8-Pointed Islamic Star ──────────────────────────────────
function star8(ctx, cx, cy, r, rot=0) {
  ctx.beginPath();
  for(let i=0;i<16;i++){
    const a = i*Math.PI/8 + rot;
    const rad = i%2===0 ? r : r*0.42;
    i===0 ? ctx.moveTo(cx+Math.cos(a)*rad, cy+Math.sin(a)*rad)
           : ctx.lineTo(cx+Math.cos(a)*rad, cy+Math.sin(a)*rad);
  }
  ctx.closePath();
}

// ── Wrap text ───────────────────────────────────────────────
function wrap(ctx, text, maxW) {
  const words=text.split(' '); let lines=[], cur='';
  words.forEach(w=>{
    const t=cur?cur+' '+w:w;
    if(ctx.measureText(t).width>maxW&&cur){lines.push(cur);cur=w;}else cur=t;
  });
  if(cur)lines.push(cur); return lines;
}

// ── Animated background ─────────────────────────────────────
function drawBg(ctx, t, th) {
  const g=ctx.createRadialGradient(VW/2,VH*0.38,0,VW/2,VH*0.5,VH*0.95);
  g.addColorStop(0,th.bg1); g.addColorStop(0.5,th.bg0); g.addColorStop(1,th.bg2);
  ctx.fillStyle=g; ctx.fillRect(0,0,VW,VH);
  // Noise vignette
  const v=ctx.createRadialGradient(VW/2,VH/2,VH*0.2,VW/2,VH/2,VH*0.75);
  v.addColorStop(0,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(0,0,0,0.55)');
  ctx.fillStyle=v; ctx.fillRect(0,0,VW,VH);
}

// ── Tiling geometric pattern ────────────────────────────────
function drawPattern(ctx, t, th) {
  const a = 0.07+Math.sin(t*0.0007)*0.025;
  ctx.strokeStyle=`rgba(${rgb(th.accent)},${a})`; ctx.lineWidth=1.5;
  const sz=68, rot=t*0.00015;
  for(let r=0;r*sz<VH+sz;r++) for(let c=0;c*sz<VW+sz;c++){
    const x=c*sz-sz*0.5, y=r*sz-sz*0.5;
    const inBorder = x<100||x>VW-100||y<260||y>VH-260;
    if(inBorder){ star8(ctx,x,y,sz*0.42,rot); ctx.stroke(); }
  }
  // Corner mandalas — layered rings
  ctx.globalAlpha=0.35;
  [[100,160],[VW-100,160],[100,VH-160],[VW-100,VH-160]].forEach(([cx,cy])=>{
    [22,44,66,88].forEach(r=>{
      ctx.strokeStyle=`rgba(${rgb(th.accent)},${0.5-r/180})`;
      star8(ctx,cx,cy,r,rot*1.5+(r*0.1)); ctx.stroke();
    });
  });
  ctx.globalAlpha=1;
}

// ── Decorative border ───────────────────────────────────────
function drawBorder(ctx, t, th) {
  const ac=rgb(th.accent);
  // Outer frame lines
  ctx.strokeStyle=`rgba(${ac},0.3)`; ctx.lineWidth=2;
  [[130,160],[VH-130,VH-160]].forEach(([y1,y2])=>{
    ctx.beginPath(); ctx.moveTo(110,y1); ctx.lineTo(VW-110,y1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(120,y2); ctx.lineTo(VW-120,y2); ctx.stroke();
  });
  [[108,128],[VW-108,VW-128]].forEach(([x1,x2])=>{
    ctx.beginPath(); ctx.moveTo(x1,130); ctx.lineTo(x1,VH-130); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2,140); ctx.lineTo(x2,VH-140); ctx.stroke();
  });
  // Diamond accents at midpoints
  const diamonds = [[VW/2,130],[VW/2,VH-130],[108,VH/2],[VW-108,VH/2]];
  diamonds.forEach(([dx,dy])=>{
    const sz2=10, glow=0.6+Math.sin(t*0.001+(dx+dy)*0.003)*0.3;
    ctx.fillStyle=`rgba(${ac},${glow})`;
    ctx.beginPath(); ctx.moveTo(dx,dy-sz2); ctx.lineTo(dx+sz2,dy); ctx.lineTo(dx,dy+sz2); ctx.lineTo(dx-sz2,dy); ctx.closePath(); ctx.fill();
  });
}

// ── Mosque silhouette ────────────────────────────────────────
function drawMosque(ctx, t, th) {
  const ac=rgb(th.accent), ground=VH*0.86;
  // Ground fog
  const fog=ctx.createLinearGradient(0,ground-60,0,ground+120);
  fog.addColorStop(0,'rgba(0,0,0,0)'); fog.addColorStop(0.5,`rgba(${ac},0.06)`); fog.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=fog; ctx.fillRect(0,ground-60,VW,180);

  ctx.fillStyle=`rgba(${ac},0.07)`;
  // Left minaret
  ctx.fillRect(VW*0.15-14,ground-180,28,180);
  ctx.beginPath(); ctx.moveTo(VW*0.15,ground-230); ctx.lineTo(VW*0.15-18,ground-180); ctx.lineTo(VW*0.15+18,ground-180); ctx.closePath(); ctx.fill();
  // Left dome
  ctx.beginPath(); ctx.arc(VW*0.28,ground-12,90,Math.PI,0); ctx.lineTo(VW*0.28+90,ground); ctx.lineTo(VW*0.28-90,ground); ctx.closePath(); ctx.fill();
  // Right minaret
  ctx.fillRect(VW*0.85-14,ground-180,28,180);
  ctx.beginPath(); ctx.moveTo(VW*0.85,ground-230); ctx.lineTo(VW*0.85-18,ground-180); ctx.lineTo(VW*0.85+18,ground-180); ctx.closePath(); ctx.fill();
  // Right dome
  ctx.beginPath(); ctx.arc(VW*0.72,ground-12,90,Math.PI,0); ctx.lineTo(VW*0.72+90,ground); ctx.lineTo(VW*0.72-90,ground); ctx.closePath(); ctx.fill();
  // Main central tower
  ctx.fillRect(VW/2-26,ground-320,52,320);
  // Central dome
  ctx.beginPath(); ctx.arc(VW/2,ground-320,130,Math.PI,0); ctx.lineTo(VW/2+130,ground-100); ctx.lineTo(VW/2-130,ground-100); ctx.closePath(); ctx.fill();
  // Crescent on central tower — glowing
  const cx=VW/2, cy=ground-390, cr=22;
  const glow=0.78+Math.sin(t*0.0012)*0.18;
  ctx.shadowBlur=30; ctx.shadowColor=`rgba(${ac},0.8)`;
  ctx.fillStyle=`rgba(${ac},${glow})`; ctx.beginPath(); ctx.arc(cx,cy,cr,0,Math.PI*2); ctx.fill();
  ctx.fillStyle=th.bg0; ctx.beginPath(); ctx.arc(cx+9,cy-5,cr*0.72,0,Math.PI*2); ctx.fill();
  ctx.shadowBlur=0;
  ctx.fillStyle=`rgba(${ac},${glow})`; ctx.beginPath(); ctx.arc(cx+20,cy-17,5,0,Math.PI*2); ctx.fill();
}

// ── Header — Bismillah + crescent ───────────────────────────
function drawHeader(ctx, t, th) {
  const ac=rgb(th.accent), glow=0.75+Math.sin(t*0.0009)*0.18;
  ctx.shadowBlur=24; ctx.shadowColor=`rgba(${ac},0.7)`;
  ctx.fillStyle=`rgba(${ac},${glow})`; ctx.beginPath(); ctx.arc(VW/2,96,48,0,Math.PI*2); ctx.fill();
  ctx.fillStyle=th.bg0; ctx.beginPath(); ctx.arc(VW/2+17,88,36,0,Math.PI*2); ctx.fill();
  ctx.shadowBlur=0;
  ctx.fillStyle=`rgba(${ac},${glow})`; ctx.beginPath(); ctx.arc(VW/2+58,66,9,0,Math.PI*2); ctx.fill();
  // Bismillah
  ctx.shadowBlur=14; ctx.shadowColor=`rgba(${ac},0.5)`;
  ctx.fillStyle=`rgba(${ac},0.96)`; ctx.font=`bold 42px 'Noto Naskh Arabic','Amiri',serif`; ctx.textAlign='center';
  ctx.fillText('بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيم', VW/2, 56);
  ctx.shadowBlur=0;
}

// ── Title area ───────────────────────────────────────────────
function drawTitle(ctx, s, th) {
  if(!s.title) return;
  ctx.shadowBlur=12; ctx.shadowColor='rgba(0,0,0,0.9)';
  ctx.fillStyle=`rgba(${rgb(th.text)},0.95)`; ctx.font=`700 64px 'Cinzel',Georgia,serif`; ctx.textAlign='center';
  wrap(ctx,s.title,VW-200).slice(0,2).forEach((l,i)=>ctx.fillText(l,VW/2,VH*0.24+i*76));
  ctx.shadowBlur=0;
  if(s.subtitle){
    ctx.fillStyle=`rgba(${rgb(th.accent)},0.62)`; ctx.font=`italic 40px 'Amiri',serif`;
    ctx.fillText(s.subtitle,VW/2,VH*0.24+160);
  }
}

// ── Central content panel ────────────────────────────────────
function drawPanel(ctx, s, t, th) {
  const pX=80, pY=VH*0.345, pW=VW-160, pH=VH*0.39;
  const ac=rgb(th.accent);
  // Shadow
  ctx.shadowBlur=40; ctx.shadowColor=`rgba(${ac},0.15)`;
  const pg=ctx.createLinearGradient(pX,pY,pX,pY+pH);
  pg.addColorStop(0,th.panelBg); pg.addColorStop(1,'rgba(2,6,12,0.97)');
  ctx.fillStyle=pg; ctx.beginPath(); ctx.roundRect(pX,pY,pW,pH,32); ctx.fill();
  ctx.shadowBlur=0;
  // Border
  ctx.strokeStyle=`rgba(${ac},0.6)`; ctx.lineWidth=2.5;
  ctx.beginPath(); ctx.roundRect(pX,pY,pW,pH,32); ctx.stroke();
  ctx.strokeStyle=`rgba(${ac},0.14)`; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.roundRect(pX+16,pY+16,pW-32,pH-32,22); ctx.stroke();

  // Top ornament
  const oY=pY+64, oX=pX+60, oW=pW-120;
  ctx.strokeStyle=`rgba(${ac},0.35)`; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.moveTo(oX,oY); ctx.lineTo(oX+oW,oY); ctx.stroke();
  star8(ctx,VW/2,oY,14,t*0.001); ctx.fillStyle=`rgba(${ac},0.55)`; ctx.fill();

  // Arabic verse
  if(s.arabicVerse){
    ctx.shadowBlur=16; ctx.shadowColor=`rgba(${ac},0.5)`;
    ctx.fillStyle=`rgba(${ac},0.97)`; ctx.font=`bold 52px 'Noto Naskh Arabic','Amiri',serif`; ctx.textAlign='center';
    ctx.fillText(s.arabicVerse.substring(0,38),VW/2,pY+116);
    ctx.shadowBlur=0;
    if(s.arabicSource){
      ctx.fillStyle=`rgba(${ac},0.48)`; ctx.font=`italic 32px 'Amiri',serif`;
      ctx.fillText(`— ${s.arabicSource}`,VW/2,pY+158);
    }
    if(s.arabicTrans){
      ctx.fillStyle='rgba(220,210,188,0.6)'; ctx.font=`italic 34px 'Amiri',serif`;
      wrap(ctx,s.arabicTrans,pW-120).slice(0,2).forEach((l,i)=>ctx.fillText(l,VW/2,pY+202+i*42));
    }
    // Divider
    const dY=pY+265;
    ctx.strokeStyle=`rgba(${ac},0.22)`; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(pX+80,dY); ctx.lineTo(pX+pW-80,dY); ctx.stroke();
    star8(ctx,VW/2,dY,12,t*0.0012); ctx.fillStyle=`rgba(${ac},0.45)`; ctx.fill();
  }

  // Narration line
  if(s.lineText){
    const alpha=Math.max(0,Math.min(1,s.lineAlpha||1));
    ctx.globalAlpha=alpha;
    ctx.shadowBlur=10; ctx.shadowColor='rgba(0,0,0,0.9)';
    ctx.fillStyle=th.text; ctx.font=`bold 56px 'Amiri','Georgia',serif`; ctx.textAlign='center';
    const baseY=s.arabicVerse ? pY+308 : pY+pH/2-30;
    const tl=wrap(ctx,s.lineText,pW-120); const lh=72, tot=tl.length*lh;
    tl.forEach((l,i)=>ctx.fillText(l,VW/2,baseY+i*lh-tot/2+lh/2));
    ctx.shadowBlur=0; ctx.globalAlpha=1;
  }

  // Bottom ornament
  const bOY=pY+pH-66;
  ctx.strokeStyle=`rgba(${ac},0.35)`; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.moveTo(oX,bOY); ctx.lineTo(oX+oW,bOY); ctx.stroke();

  // Progress dots
  const dotY=pY+pH-36, ds=32, total=s.totalLines||1;
  const dStart=VW/2-(total-1)*ds/2;
  for(let i=0;i<total;i++){
    const active=i===(s.lineIdx||0);
    ctx.beginPath(); ctx.arc(dStart+i*ds,dotY,active?9:5,0,Math.PI*2);
    if(active){ctx.shadowBlur=12;ctx.shadowColor=`rgba(${ac},0.9)`;}
    ctx.fillStyle=active?`rgba(${ac},1)`:`rgba(${ac},0.25)`; ctx.fill();
    ctx.shadowBlur=0;
  }
}

// ── Progress bar ─────────────────────────────────────────────
function drawProgress(ctx, s, th) {
  const ac=rgb(th.accent), bY=VH-128, bW=VW-240, bH=8;
  ctx.fillStyle=`rgba(${ac},0.12)`; ctx.beginPath(); ctx.roundRect(120,bY,bW,bH,4); ctx.fill();
  const p=s.progress||0;
  if(p>0){
    const pg2=ctx.createLinearGradient(120,bY,120+bW,bY);
    pg2.addColorStop(0,`rgba(${ac},0.4)`); pg2.addColorStop(p,th.accent); pg2.addColorStop(1,`rgba(${ac},0.1)`);
    ctx.fillStyle=pg2; ctx.beginPath(); ctx.roundRect(120,bY,bW*p,bH,4); ctx.fill();
    ctx.shadowBlur=12; ctx.shadowColor=`rgba(${ac},0.9)`;
    ctx.fillStyle=th.accent; ctx.beginPath(); ctx.arc(120+bW*p,bY+4,9,0,Math.PI*2); ctx.fill();
    ctx.shadowBlur=0;
  }
}

// ── Footer ────────────────────────────────────────────────────
function drawFooter(ctx, th) {
  ctx.fillStyle=`rgba(${rgb(th.accent)},0.42)`; ctx.font=`bold 32px 'Cinzel',serif`; ctx.textAlign='center';
  ctx.fillText('ISLAMIC AI STUDIO', VW/2, VH-70);
  ctx.fillStyle=`rgba(${rgb(th.accent)},0.2)`; ctx.font=`28px 'Noto Naskh Arabic','Amiri',serif`;
  ctx.fillText('لا إله إلا الله محمد رسول الله', VW/2, VH-30);
}

// ── Main render function ──────────────────────────────────────
export function renderFrame(canvas, t, state, themeName='night', particles=[]) {
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,VW,VH);
  const th=THEMES[themeName]||THEMES.night;
  drawBg(ctx,t,th);
  drawPattern(ctx,t,th);
  // Animate particles
  particles.forEach(p=>{
    p.y-=p.spd; p.x+=Math.sin(t*0.0005+p.ph)*0.4;
    if(p.y<-10){p.y=VH+10;p.x=Math.random()*VW;}
    ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
    ctx.fillStyle=`rgba(${rgb(th.accent)},${p.a*(0.5+Math.sin(t*0.001+p.ph)*0.5)})`; ctx.fill();
  });
  drawMosque(ctx,t,th);
  drawBorder(ctx,t,th);
  drawHeader(ctx,t,th);
  drawTitle(ctx,state,th);
  drawPanel(ctx,state,t,th);
  drawProgress(ctx,state,th);
  drawFooter(ctx,th);
}

export function makeParticles(n=120) {
  return Array.from({length:n},()=>({
    x:Math.random()*VW, y:Math.random()*VH,
    r:Math.random()*2+0.5, spd:Math.random()*0.5+0.12,
    a:Math.random()*0.45+0.08, ph:Math.random()*Math.PI*2,
  }));
}

// ── Ambient Audio Synthesizer ─────────────────────────────────
export function startAmbientAudio() {
  try {
    const ac=new (window.AudioContext||window.webkitAudioContext)();
    const master=ac.createGain(); master.gain.value=0.15; master.connect(ac.destination);
    // Reverb IR
    const len=ac.sampleRate*3, ir=ac.createBuffer(2,len,ac.sampleRate);
    for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,1.8);}
    const rev=ac.createConvolver(); rev.buffer=ir;
    const revGain=ac.createGain(); revGain.gain.value=0.35;
    rev.connect(revGain); revGain.connect(ac.destination);
    // Maqam Rast-inspired drone notes (A, D, E, A, C)
    [220,293.66,329.63,440,523.25].forEach((freq,i)=>{
      const osc=ac.createOscillator(), g=ac.createGain();
      const lfo=ac.createOscillator(), lg=ac.createGain();
      osc.type='sine'; osc.frequency.value=freq;
      g.gain.value=0.032+i*0.006;
      lfo.type='sine'; lfo.frequency.value=0.06+i*0.018;
      lg.gain.value=0.06;
      lfo.connect(lg); lg.connect(g.gain);
      osc.connect(g); g.connect(master); g.connect(rev);
      osc.start(); lfo.start();
    });
    return { ac, master, stop:()=>{ try{ac.close();}catch(e){} } };
  } catch(e) { return null; }
}
