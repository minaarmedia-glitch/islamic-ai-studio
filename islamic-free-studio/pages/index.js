import { useState, useRef, useEffect, useCallback } from 'react';
import Head from 'next/head';
import { renderFrame, makeParticles, startAmbientAudio, VW, VH, THEMES } from '../lib/renderer';

/* ── Constants ──────────────────────────────────────────────── */
const GOLD = '#D4AF37';
const g = a => `rgba(212,175,55,${a})`;

const TOPIC_CHIPS = ['Sabr','Tawakkul','Tawbah','Dhikr','Salah','Jannah','Fajr','Sunnah','Du\'a','Hijab','Zakat','Ramadan'];
const RANDOM_TOPICS = [
  'The Power of Istighfar','Signs of the Last Day','Why We Pray 5 Times a Day',
  "Prophet Muhammad's ﷺ Mercy","Du'a — Your Direct Line to Allah",
  'The Miracle of Surah Al-Fatiha','Tawakkul — Trusting Allah Completely',
  'Story of Prophet Ibrahim AS','Benefits of Reciting Ayatul Kursi',
  'The Day of Judgment','Forgiveness in Islam','Shukr — Gratitude to Allah',
  'The Night of Power — Laylatul Qadr','Islam and Mental Health',
];
const THEME_LIST = [
  { id:'night',   label:'Night Sky', dot:'#1a4a8a' },
  { id:'golden',  label:'Golden',    dot:'#8a5500' },
  { id:'emerald', label:'Emerald',   dot:'#0a5a28' },
  { id:'royal',   label:'Royal',     dot:'#5a1a8a' },
  { id:'dawn',    label:'Dawn',      dot:'#8a4400' },
];

/* ── Helpers ─────────────────────────────────────────────────── */
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function loadVoices() {
  const v = window.speechSynthesis.getVoices();
  if (v.length) return v;
  return new Promise(res => {
    window.speechSynthesis.onvoiceschanged = () => res(window.speechSynthesis.getVoices());
    setTimeout(() => res(window.speechSynthesis.getVoices()), 1200);
  });
}
function bestVoice(voices) {
  const prefs = ['Google US English','Samantha','Karen','Daniel','Alex','Microsoft David'];
  for (const p of prefs) { const v = voices.find(x => x.name.includes(p)); if (v) return v; }
  return voices.find(v => v.lang.startsWith('en')) || voices[0] || null;
}
function speak(text, voice, rate=0.83, pitch=1.05) {
  return new Promise(res => {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate=rate; u.pitch=pitch; u.volume=1; u.lang='en-US';
    if (voice) u.voice = voice;
    u.onend = res; u.onerror = res;
    window.speechSynthesis.speak(u);
    setTimeout(res, Math.max(4000, text.length * 85));
  });
}
function fadeAlpha(sRef, from, to, ms) {
  return new Promise(res => {
    const start = Date.now();
    const iv = setInterval(() => {
      const p = Math.min((Date.now()-start)/ms, 1);
      sRef.current.lineAlpha = from + (to-from)*p;
      if (p >= 1) { clearInterval(iv); res(); }
    }, 16);
  });
}

/* ── Component ───────────────────────────────────────────────── */
export default function Home() {
  const [phase,    setPhase]    = useState('idle');
  const [topic,    setTopic]    = useState('');
  const [theme,    setTheme]    = useState('night');
  const [script,   setScript]   = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [log,      setLog]      = useState('');
  const [error,    setError]    = useState('');
  const [lineIdx,  setLineIdx]  = useState(0);
  const [pct,      setPct]      = useState(0);
  const [auto,     setAuto]     = useState(true);
  const [quality,  setQuality]  = useState('1080p');

  const canvasRef   = useRef(null);
  const sRef        = useRef({ title:'',subtitle:'',arabicVerse:'',arabicSource:'',arabicTrans:'',lineText:'',lineAlpha:1,lineIdx:0,totalLines:1,progress:0 });
  const ptRef       = useRef([]);
  const cycleRef    = useRef(null);
  const audioRef    = useRef(null);
  const recRef      = useRef(null);
  const chunksRef   = useRef([]);

  useEffect(() => { ptRef.current = makeParticles(110); }, []);

  // Canvas loop
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    let af;
    const loop = t => { renderFrame(canvas, t, sRef.current, theme, ptRef.current); af = requestAnimationFrame(loop); };
    af = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(af);
  }, [theme]);

  // Line cycling during preview
  useEffect(() => {
    clearInterval(cycleRef.current);
    if (phase !== 'preview' || !script) return;
    cycleRef.current = setInterval(() => {
      setLineIdx(prev => {
        const next = (prev+1) % script.lines.length;
        sRef.current = { ...sRef.current, lineText:script.lines[next], lineIdx:next, lineAlpha:1, progress:(next+1)/script.lines.length };
        setPct((next+1)/script.lines.length);
        return next;
      });
    }, 2700);
    return () => clearInterval(cycleRef.current);
  }, [phase, script]);

  /* ── Generate script ── */
  const generate = useCallback(async () => {
    clearInterval(cycleRef.current);
    const t = topic.trim() || RANDOM_TOPICS[Math.floor(Math.random()*RANDOM_TOPICS.length)];
    setPhase('generating'); setError(''); setPct(0);
    setLog(`✦ Gemini AI is writing your script about "${t}"...`);
    sRef.current = { ...sRef.current, lineText:'', title:'', arabicVerse:'', progress:0 };
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: t, theme }),
      });
      if (res.status === 429) throw new Error('Rate limit hit — please wait a moment and try again.');
      if (!res.ok) { const e = await res.json(); throw new Error(e.error || 'Server error'); }
      const data = await res.json();
      setScript(data); setLineIdx(0);
      sRef.current = {
        title:data.title, subtitle:data.subtitle||'', arabicVerse:data.arabicVerse,
        arabicSource:data.arabicSource||'', arabicTrans:data.arabicTrans,
        lineText:data.lines[0], lineAlpha:1, lineIdx:0, totalLines:data.lines.length, progress:0,
      };
      setPhase('preview');
      setLog('✦ Script ready! Canvas is live → click Create Video to render.');
      if (auto) { setLog('⚡ Auto Pilot — starting video in 1.5 seconds...'); setTimeout(() => record(data), 1500); }
    } catch (e) {
      setError(e.message); setPhase('idle');
    }
  }, [topic, theme, auto]);

  /* ── Record video ── */
  const record = useCallback(async (sc) => {
    const script2 = sc || script;
    if (!script2) return;
    clearInterval(cycleRef.current);
    setPhase('recording'); setVideoUrl(null); setPct(0);
    setLog('⏳ Initializing recorder...');

    const canvas = canvasRef.current;
    // Scale canvas to quality setting
    const scale = quality === '720p' ? 720/1080 : 1;
    const W2 = Math.round(VW*scale), H2 = Math.round(VH*scale);
    let renderCanvas = canvas;
    if (scale < 1) {
      renderCanvas = document.createElement('canvas');
      renderCanvas.width = W2; renderCanvas.height = H2;
    }

    let micStream = null;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio:true, video:false });
      setLog('🎙 Mic captured — AI voice will be recorded!');
    } catch { setLog('⚠ No mic — visual-only video (add voiceover later).'); }

    // Start ambient audio
    audioRef.current = startAmbientAudio();

    const cs = (scale<1 ? renderCanvas : canvas).captureStream(30);
    const allTracks = [...cs.getTracks(), ...(micStream ? micStream.getAudioTracks() : [])];

    // Try to capture ambient audio into stream
    if (audioRef.current?.ac) {
      try {
        const dest = audioRef.current.ac.createMediaStreamDestination();
        audioRef.current.master.connect(dest);
        dest.stream.getAudioTracks().forEach(t => allTracks.push(t));
      } catch {}
    }

    const combined = new MediaStream(allTracks);
    const mimeTypes = ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/mp4','video/webm'];
    const mime = mimeTypes.find(m => MediaRecorder.isTypeSupported(m)) || 'video/webm';
    recRef.current = new MediaRecorder(combined, { mimeType:mime, videoBitsPerSecond: quality==='720p'?4000000:8000000 });
    chunksRef.current = [];
    recRef.current.ondataavailable = e => { if (e.data.size>0) chunksRef.current.push(e.data); };
    recRef.current.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mime });
      setVideoUrl(URL.createObjectURL(blob));
      micStream?.getTracks().forEach(t=>t.stop());
      audioRef.current?.stop();
      setPhase('done'); setPct(1);
      setLog('🎉 Video ready! Download and upload directly to YouTube Shorts!');
    };

    recRef.current.start(200);

    // Render loop for scaled canvas
    let scaledAf;
    if (scale < 1) {
      const ctx2 = renderCanvas.getContext('2d');
      const scaleLoop = t => {
        ctx2.drawImage(canvas, 0,0,canvas.width,canvas.height, 0,0,W2,H2);
        scaledAf = requestAnimationFrame(scaleLoop);
      };
      scaledAf = requestAnimationFrame(scaleLoop);
    }

    // ── Intro hold ──
    sRef.current = { ...sRef.current, lineText:'', lineAlpha:0, progress:0, lineIdx:0, totalLines:script2.lines.length };
    await sleep(1400);

    // ── Narrate lines ──
    const voices = await loadVoices();
    const voice  = bestVoice(voices);

    for (let i=0; i<script2.lines.length; i++) {
      sRef.current = { ...sRef.current, lineText:script2.lines[i], lineAlpha:0, lineIdx:i, totalLines:script2.lines.length };
      setLineIdx(i);
      setLog(`🔊 Narrating line ${i+1} / ${script2.lines.length}...`);
      setPct(i/script2.lines.length);

      await fadeAlpha(sRef, 0, 1, 550);
      await speak(script2.lines[i], voice, 0.83, 1.04);
      sRef.current.progress = (i+1)/script2.lines.length;
      setPct((i+1)/script2.lines.length);
      await sleep(650);
      if (i < script2.lines.length-1) await fadeAlpha(sRef, 1, 0, 280);
    }

    await sleep(2200);
    cancelAnimationFrame(scaledAf);
    if (recRef.current?.state === 'recording') recRef.current.stop();
  }, [script, quality]);

  /* ── Reset ── */
  const reset = useCallback(() => {
    clearInterval(cycleRef.current);
    window.speechSynthesis.cancel();
    audioRef.current?.stop();
    if (recRef.current?.state==='recording') recRef.current.stop();
    setPhase('idle'); setScript(null); setVideoUrl(null);
    setTopic(''); setLineIdx(0); setPct(0); setError(''); setLog('');
    sRef.current = { title:'',subtitle:'',arabicVerse:'',arabicSource:'',arabicTrans:'',lineText:'',lineAlpha:1,lineIdx:0,totalLines:1,progress:0 };
  }, []);

  const busy = phase==='generating'||phase==='recording';

  return (
    <>
      <Head>
        <title>Islamic AI Studio — Free YouTube Shorts Generator</title>
        <meta name="description" content="Free AI-powered Islamic YouTube Shorts creator using Google Gemini. One click: script, voice, visuals, hashtags — ready to upload." />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>☪</text></svg>" />
      </Head>

      <div style={{ minHeight:'100vh', background:'#020C1E', display:'flex', flexWrap:'wrap' }}>

        {/* ════════════ LEFT PANEL ════════════ */}
        <div style={{ flex:'1 1 380px', padding:'22px 20px', display:'flex', flexDirection:'column', gap:13, borderRight:`1px solid ${g(0.1)}`, overflowY:'auto', maxHeight:'100vh' }}>

          {/* ─ Header ─ */}
          <div style={{ textAlign:'center' }}>
            <div style={{ display:'inline-flex', alignItems:'center', gap:10, marginBottom:6 }}>
              <span style={{ fontSize:26, filter:`drop-shadow(0 0 10px ${g(0.7)})` }}>☪</span>
              <div>
                <div style={{ fontSize:16, color:GOLD, fontFamily:"'Cinzel Decorative',serif", fontWeight:700, letterSpacing:2, textShadow:`0 0 22px ${g(0.5)}` }}>ISLAMIC AI STUDIO</div>
                <div style={{ fontSize:8.5, color:g(0.38), letterSpacing:3, marginTop:1 }}>FREE YOUTUBE SHORTS GENERATOR</div>
              </div>
              <span style={{ fontSize:26, filter:`drop-shadow(0 0 10px ${g(0.7)})` }}>☪</span>
            </div>
            <div style={{ fontSize:11, color:g(0.42), fontFamily:"'Amiri',serif", letterSpacing:2 }}>بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيم</div>
            {/* Free badge */}
            <div style={{ display:'inline-block', background:'rgba(0,180,80,0.12)', border:'1px solid rgba(0,200,80,0.3)', borderRadius:20, padding:'3px 14px', fontSize:9, color:'rgba(100,255,150,0.8)', letterSpacing:1.5, marginTop:6 }}>
              ✓ 100% FREE — Powered by Google Gemini
            </div>
            <div style={{ height:1, background:`linear-gradient(90deg,transparent,${g(0.22)},transparent)`, margin:'10px 0 0' }} />
          </div>

          {/* ─ Stage tracker ─ */}
          <div style={{ display:'flex', background:'rgba(4,14,28,0.9)', border:`1px solid ${g(0.1)}`, borderRadius:10, overflow:'hidden' }}>
            {[['✦','SCRIPT',['generating','preview']],['🎬','VIDEO',['recording']],['⬇','DOWNLOAD',['done']]].map(([icon,label,activePhases],i)=>{
              const active = activePhases.includes(phase);
              const done   = (i===0&&['preview','recording','done'].includes(phase)) || (i===1&&phase==='done');
              return (
                <div key={i} style={{ flex:1, padding:'9px 4px', textAlign:'center', background:active?g(0.1):done?g(0.04):'transparent', borderRight:i<2?`1px solid ${g(0.1)}`:'none', transition:'all 0.3s' }}>
                  <div style={{ fontSize:15, opacity:active||done?1:0.25 }}>{icon}</div>
                  <div style={{ fontSize:7.5, color:active?GOLD:done?g(0.55):g(0.25), letterSpacing:1, marginTop:2 }}>{label}</div>
                  {active && <div style={{ height:1.5, background:GOLD, marginTop:4, borderRadius:1, opacity:0.8 }} />}
                </div>
              );
            })}
          </div>

          {/* ─ Auto Pilot ─ */}
          <Row label="⚡ AUTO PILOT" sublabel="Generate → Record → Done automatically" right={
            <Toggle on={auto} onChange={setAuto} disabled={busy} accent={GOLD} />
          } />

          {/* ─ Topic ─ */}
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            <label style={{ fontSize:8.5, letterSpacing:3, color:g(0.48) }}>TOPIC — LEAVE BLANK FOR RANDOM</label>
            <input value={topic} onChange={e=>setTopic(e.target.value)} disabled={busy}
              onKeyDown={e=>e.key==='Enter'&&!busy&&generate()}
              placeholder="e.g. Power of Du'a, Tawakkul, Signs of Qiyamah..."
              style={{ background:'rgba(4,14,28,0.9)', border:`1px solid ${g(topic?0.45:0.22)}`, borderRadius:8, padding:'11px 13px', color:'#F0E6C0', fontSize:13, outline:'none', width:'100%', opacity:busy?0.45:1, transition:'all 0.25s' }} />
            <div style={{ display:'flex', flexWrap:'wrap', gap:5 }}>
              {TOPIC_CHIPS.map(t=>(
                <button key={t} onClick={()=>!busy&&setTopic(t)} disabled={busy}
                  style={{ background:topic===t?g(0.18):g(0.05), border:`1px solid ${topic===t?g(0.5):g(0.15)}`, borderRadius:14, padding:'3px 11px', color:topic===t?GOLD:g(0.62), fontSize:9, cursor:'pointer', transition:'all 0.2s' }}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* ─ Theme ─ */}
          <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
            <label style={{ fontSize:8.5, letterSpacing:3, color:g(0.48) }}>VISUAL THEME</label>
            <div style={{ display:'flex', gap:5 }}>
              {THEME_LIST.map(th=>(
                <button key={th.id} onClick={()=>!busy&&setTheme(th.id)} disabled={busy}
                  style={{ flex:1, padding:'8px 3px', borderRadius:8, border:`1.5px solid ${theme===th.id?GOLD:g(0.13)}`, background:theme===th.id?`${th.dot}30`:`${th.dot}0F`, color:theme===th.id?GOLD:g(0.45), fontSize:7.5, cursor:'pointer', transition:'all 0.22s', letterSpacing:0.4 }}>
                  <div style={{ width:9,height:9,borderRadius:'50%',background:th.dot,margin:'0 auto 4px',boxShadow:theme===th.id?`0 0 9px ${th.dot}`:'none' }} />
                  {th.label}
                </button>
              ))}
            </div>
          </div>

          {/* ─ Quality ─ */}
          <Row label="VIDEO QUALITY" sublabel="Higher = larger file size" right={
            <div style={{ display:'flex', gap:5 }}>
              {['720p','1080p'].map(q=>(
                <button key={q} onClick={()=>!busy&&setQuality(q)} disabled={busy}
                  style={{ padding:'4px 12px', borderRadius:7, border:`1px solid ${quality===q?g(0.5):g(0.15)}`, background:quality===q?g(0.15):g(0.04), color:quality===q?GOLD:g(0.5), fontSize:9.5, cursor:'pointer', transition:'all 0.2s' }}>
                  {q}
                </button>
              ))}
            </div>
          } />

          {/* ─ Main CTA ─ */}
          {!busy && phase !== 'done' && (
            <button onClick={generate}
              style={{ background:`linear-gradient(135deg,#7A5810,${GOLD},#8B6A14)`, backgroundSize:'200%', border:'none', borderRadius:11, padding:'15px 0', color:'#020B18', fontFamily:"'Cinzel Decorative',serif", fontSize:11.5, fontWeight:700, cursor:'pointer', letterSpacing:2, boxShadow:`0 4px 26px ${g(0.32)}`, transition:'all 0.25s' }}>
              ✦ GENERATE + CREATE VIDEO ✦
            </button>
          )}

          {/* ─ Error ─ */}
          {error && <Alert type="error">{error}</Alert>}

          {/* ─ Script preview ─ */}
          {script && (
            <div style={{ display:'flex', flexDirection:'column', gap:9, animation:'fadeUp 0.4s ease' }}>
              <Card label="TITLE">
                <div style={{ fontSize:13, color:'#F0E6C0', fontFamily:"'Cinzel',serif", lineHeight:1.5 }}>{script.title}</div>
                {script.subtitle && <div style={{ fontSize:10, color:g(0.5), fontStyle:'italic', marginTop:3 }}>{script.subtitle}</div>}
              </Card>
              <Card label="ARABIC VERSE / HADITH">
                <div style={{ fontSize:19, color:GOLD, textAlign:'right', direction:'rtl', fontFamily:"'Amiri',serif", lineHeight:1.65, marginBottom:3 }}>{script.arabicVerse}</div>
                <div style={{ fontSize:9, color:g(0.48), fontStyle:'italic', marginBottom:2 }}>{script.arabicSource}</div>
                <div style={{ fontSize:10, color:g(0.44), fontStyle:'italic' }}>{script.arabicTrans}</div>
              </Card>
              <Card label="NARRATION SCRIPT">
                {script.lines.map((l,i)=>(
                  <div key={i} style={{ display:'flex', gap:8, alignItems:'flex-start', marginBottom:7, opacity:i===lineIdx?1:i<lineIdx?0.33:0.24, transition:'all 0.45s' }}>
                    <Dot active={i===lineIdx}>{i+1}</Dot>
                    <span style={{ fontSize:11, color:'rgba(240,230,192,0.82)', lineHeight:1.65 }}>{l}</span>
                  </div>
                ))}
              </Card>
              <Card label="HASHTAGS + DESCRIPTION">
                <div style={{ fontSize:9, color:g(0.42), lineHeight:1.9, wordBreak:'break-word', marginBottom:8 }}>{script.hashtags}</div>
                {script.description && <div style={{ fontSize:9.5, color:g(0.35), lineHeight:1.7, fontStyle:'italic', borderTop:`1px solid ${g(0.1)}`, paddingTop:7 }}>{script.description}</div>}
                <button onClick={()=>navigator.clipboard?.writeText(`${script.hashtags}\n\n${script.description||''}`)}
                  style={{ marginTop:7, background:g(0.07), border:`1px solid ${g(0.18)}`, borderRadius:6, padding:'3px 11px', color:g(0.58), fontSize:8.5, cursor:'pointer' }}>
                  📋 Copy All
                </button>
              </Card>
            </div>
          )}

          {/* ─ Recording indicator ─ */}
          {phase==='recording' && (
            <div style={{ background:'rgba(180,40,40,0.08)', border:'1px solid rgba(200,50,50,0.28)', borderRadius:10, padding:12, textAlign:'center' }}>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:7, marginBottom:7 }}>
                <span style={{ width:9,height:9,background:'#e74c3c',borderRadius:'50%',display:'inline-block',animation:'blink 1s infinite' }}/>
                <span style={{ fontSize:11, color:'#e74c3c', letterSpacing:1.5 }}>RECORDING IN PROGRESS</span>
              </div>
              <ProgressBar pct={pct} />
              <div style={{ fontSize:9, color:'rgba(240,230,192,0.35)', marginTop:6 }}>🎙 Keep volume ON — TTS is being captured</div>
            </div>
          )}

          {/* ─ Done ─ */}
          {phase==='done' && videoUrl && (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              <Alert type="success">Video is ready — download and upload to YouTube Shorts!</Alert>
              <a href={videoUrl} download={`islamic-short-${Date.now()}.webm`}
                style={{ background:`linear-gradient(135deg,#0d4a1d,#27ae60,#0d4a1d)`, backgroundSize:'200%', borderRadius:11, padding:'15px 0', color:'white', fontFamily:"'Cinzel Decorative',serif", fontSize:11, fontWeight:700, letterSpacing:2, textDecoration:'none', textAlign:'center', display:'block', boxShadow:'0 4px 24px rgba(39,174,96,0.3)' }}>
                ⬇ DOWNLOAD VIDEO
              </a>
              <div style={{ display:'flex', gap:8 }}>
                <button onClick={()=>setPhase('preview')} style={{ flex:1, background:g(0.07), border:`1px solid ${g(0.18)}`, borderRadius:9, padding:'9px 0', color:g(0.55), fontSize:9.5, cursor:'pointer', letterSpacing:1 }}>
                  🔁 Re-record
                </button>
                <button onClick={reset} style={{ flex:1, background:g(0.07), border:`1px solid ${g(0.18)}`, borderRadius:9, padding:'9px 0', color:g(0.55), fontSize:9.5, cursor:'pointer', letterSpacing:1 }}>
                  ↺ New Video
                </button>
              </div>
            </div>
          )}

          {/* ─ Log ─ */}
          {log && <Alert type="info">{log}</Alert>}

          {/* ─ How it works (idle) ─ */}
          {phase==='idle' && (
            <div style={{ background:'rgba(4,14,28,0.6)', border:`1px solid ${g(0.08)}`, borderRadius:10, padding:13 }}>
              <div style={{ fontSize:8.5, color:GOLD, letterSpacing:3, marginBottom:10 }}>HOW IT WORKS · 100% FREE</div>
              {[
                ['☪','Google Gemini 1.5 Flash — free, no credit card'],
                ['✦','AI writes Islamic script with authentic Arabic verse'],
                ['🎙','AI voice narrates + ambient audio synthesized'],
                ['📱','Full HD 1080×1920 canvas — proper Shorts format'],
                ['⬇','Download WebM → upload straight to YouTube'],
              ].map(([ic,tx],i)=>(
                <div key={i} style={{ display:'flex', gap:9, marginBottom:7, alignItems:'flex-start' }}>
                  <span style={{ color:GOLD, fontSize:11, flexShrink:0 }}>{ic}</span>
                  <span style={{ fontSize:9.5, color:g(0.4), lineHeight:1.65 }}>{tx}</span>
                </div>
              ))}
              <div style={{ marginTop:10, borderTop:`1px solid ${g(0.1)}`, paddingTop:10, fontSize:9, color:g(0.3) }}>
                🔑 Get free API key at <span style={{ color:g(0.6) }}>aistudio.google.com</span> — no card needed
              </div>
            </div>
          )}
        </div>

        {/* ════════════ RIGHT — CANVAS ════════════ */}
        <div style={{ flex:'0 0 auto', display:'flex', flexDirection:'column', alignItems:'center', padding:'22px 18px', gap:11, background:'rgba(0,0,0,0.3)' }}>

          <div style={{ fontSize:8, color:g(0.28), letterSpacing:3 }}>LIVE CANVAS PREVIEW</div>

          <div style={{ position:'relative', borderRadius:18, overflow:'hidden', boxShadow:`0 0 60px ${g(0.14)},0 0 120px rgba(0,0,0,0.8),0 0 0 1.5px ${g(0.28)}`, animation:'pulse 4s ease-in-out infinite' }}>
            <canvas ref={canvasRef} width={VW} height={VH} style={{ display:'block', width:252, height:448 }} />
            {phase==='recording' && (
              <div style={{ position:'absolute', top:9,right:9, background:'rgba(192,50,43,0.96)', borderRadius:14, padding:'2px 9px', fontSize:8, color:'white', fontWeight:700, letterSpacing:1.5, display:'flex', alignItems:'center', gap:4 }}>
                <span style={{ width:6,height:6,background:'white',borderRadius:'50%',animation:'blink 1s infinite',display:'inline-block' }}/>REC
              </div>
            )}
            {phase==='done' && (
              <div style={{ position:'absolute', top:9,right:9, background:'rgba(39,174,96,0.96)', borderRadius:14, padding:'2px 9px', fontSize:8, color:'white', fontWeight:700 }}>✓ DONE</div>
            )}
          </div>

          <div style={{ fontSize:7.5, color:g(0.2), letterSpacing:2 }}>1080 × 1920 · 9:16 · 30fps</div>

          {/* Progress bar */}
          {(phase==='recording'||phase==='done') && (
            <div style={{ width:252 }}>
              <ProgressBar pct={pct} />
              <div style={{ textAlign:'center', fontSize:8.5, color:g(0.32), marginTop:3 }}>{Math.round(pct*100)}%</div>
            </div>
          )}

          {/* Video player */}
          {phase==='done' && videoUrl && (
            <div style={{ width:252 }}>
              <video src={videoUrl} controls playsInline style={{ width:'100%', borderRadius:12, border:`1px solid ${g(0.2)}` }} />
              <div style={{ textAlign:'center', fontSize:8.5, color:g(0.35), marginTop:5 }}>▲ Preview · Upload to YouTube Shorts ▲</div>
            </div>
          )}

          {/* Upload tips */}
          <div style={{ width:252, background:'rgba(4,14,28,0.75)', border:`1px solid ${g(0.09)}`, borderRadius:10, padding:11 }}>
            <div style={{ fontSize:8, color:GOLD, letterSpacing:2, marginBottom:7 }}>📤 YOUTUBE UPLOAD TIPS</div>
            {['Upload .webm directly — YouTube accepts it','Title: paste the generated title','Description: paste hashtags + description','Schedule for 6–9am or 8–10pm local time','Enable auto-chapters in YT Studio','Pin a comment with more hashtags'].map((t,i)=>(
              <div key={i} style={{ fontSize:8.5, color:g(0.34), marginBottom:4, lineHeight:1.6 }}>✓ {t}</div>
            ))}
          </div>

          {/* Free API info */}
          <div style={{ width:252, background:'rgba(0,40,10,0.5)', border:'1px solid rgba(0,180,80,0.2)', borderRadius:10, padding:11 }}>
            <div style={{ fontSize:8, color:'rgba(80,220,120,0.8)', letterSpacing:2, marginBottom:6 }}>🔑 FREE GEMINI API LIMITS</div>
            {['15 requests / minute','1,000,000 tokens / day','No credit card required','aistudio.google.com'].map((t,i)=>(
              <div key={i} style={{ fontSize:8.5, color:'rgba(80,200,100,0.45)', marginBottom:3 }}>• {t}</div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes blink{0%,100%{opacity:1}50%{opacity:0.08}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes pulse{0%,100%{box-shadow:0 0 35px rgba(212,175,55,0.1)}50%{box-shadow:0 0 75px rgba(212,175,55,0.26)}}
        button:disabled{opacity:0.4;cursor:default!important}
        input::placeholder{color:rgba(240,230,192,0.18)}
        *{box-sizing:border-box}
        ::-webkit-scrollbar{width:3px}
        ::-webkit-scrollbar-thumb{background:rgba(212,175,55,0.18);border-radius:2px}
      `}</style>
    </>
  );
}

/* ── Mini components ─────────────────────────────────────────── */
function Row({ label, sublabel, right }) {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', background:'rgba(4,14,28,0.85)', border:`1px solid rgba(212,175,55,0.12)`, borderRadius:8, padding:'10px 13px' }}>
      <div>
        <div style={{ fontSize:10, color:'#D4AF37', letterSpacing:1, fontWeight:600 }}>{label}</div>
        {sublabel && <div style={{ fontSize:8, color:'rgba(212,175,55,0.38)', marginTop:1.5 }}>{sublabel}</div>}
      </div>
      {right}
    </div>
  );
}
function Toggle({ on, onChange, disabled }) {
  return (
    <div onClick={()=>!disabled&&onChange(!on)} style={{ width:44,height:24,borderRadius:12,background:on?'rgba(212,175,55,0.22)':'rgba(255,255,255,0.04)',border:`1px solid ${on?'rgba(212,175,55,0.5)':'rgba(212,175,55,0.13)'}`,cursor:disabled?'default':'pointer',position:'relative',transition:'all 0.28s',flexShrink:0 }}>
      <div style={{ width:18,height:18,borderRadius:'50%',background:on?'#D4AF37':'rgba(212,175,55,0.3)',position:'absolute',top:2,left:on?22:3,transition:'all 0.28s',boxShadow:on?'0 0 10px rgba(212,175,55,0.7)':'none' }} />
    </div>
  );
}
function Card({ label, children }) {
  return (
    <div style={{ background:'rgba(4,14,28,0.88)', border:'1px solid rgba(212,175,55,0.15)', borderRadius:9, padding:'11px 12px' }}>
      <div style={{ fontSize:7.5, color:'#D4AF37', letterSpacing:3, marginBottom:7 }}>{label}</div>
      {children}
    </div>
  );
}
function Alert({ type, children }) {
  const colors = { error:['rgba(180,30,30,0.1)','rgba(200,50,50,0.27)','rgba(255,140,140,0.88)'], success:['rgba(20,80,30,0.12)','rgba(39,174,96,0.28)','rgba(100,230,140,0.88)'], info:['rgba(4,14,28,0.72)','rgba(212,175,55,0.1)','rgba(240,230,192,0.6)'] };
  const [bg,border,color] = colors[type]||colors.info;
  return <div style={{ background:bg, border:`1px solid ${border}`, borderRadius:7, padding:'8px 12px', fontSize:10, color, lineHeight:1.65 }}>{children}</div>;
}
function Dot({ active, children }) {
  return (
    <span style={{ background:active?'#D4AF37':'rgba(212,175,55,0.1)', color:active?'#020B18':'#D4AF37', borderRadius:'50%', width:18,height:18, display:'flex', alignItems:'center', justifyContent:'center', fontSize:8, flexShrink:0, fontWeight:700, transition:'all 0.45s', boxShadow:active?'0 0 10px rgba(212,175,55,0.7)':'none' }}>
      {children}
    </span>
  );
}
function ProgressBar({ pct }) {
  return (
    <div style={{ background:'rgba(212,175,55,0.1)', borderRadius:3, height:4, overflow:'hidden' }}>
      <div style={{ width:`${(pct||0)*100}%`, height:'100%', background:`linear-gradient(90deg,rgba(212,175,55,0.4),#D4AF37)`, transition:'width 0.5s', borderRadius:3 }} />
    </div>
  );
}
