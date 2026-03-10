# ☪ Islamic AI Studio v3 — 100% FREE

> One-click Islamic YouTube Shorts — AI script, voice, visuals, hashtags.
> **Zero cost. No credit card. Powered by Google Gemini 1.5 Flash (free tier).**

---

## ✨ Features
| Feature | Details |
|---------|---------|
| 🤖 AI Model | Google Gemini 1.5 Flash (FREE) |
| 📖 Script | 6-line narration + Arabic verse + Hadith source |
| 🎨 Themes | Night Sky / Golden / Emerald / Royal / Dawn |
| 🕌 Visuals | Mosque silhouette, geometric stars, crescent, particles |
| 🎙 Voice | Web Speech API TTS (best available system voice) |
| 🎵 Audio | Synthesized ambient Islamic-style pads |
| 📱 Quality | 1080×1920 Full HD or 720p (you choose) |
| ⚡ Auto Pilot | One click → full automated pipeline |
| 📋 Hashtags | 20 hashtags + YouTube description auto-generated |
| 🔒 Security | API key server-side only, rate limited |

---

## 🆓 Free Tier Limits (Google Gemini)
- **15 requests per minute**
- **1,000,000 tokens per day**
- **No credit card required**
- Perfect for creating 10–50 videos/day

---

## 🚀 Deploy in 5 Minutes

### Step 1 — Get Your FREE API Key
1. Go to **https://aistudio.google.com/app/apikey**
2. Sign in with any Google account
3. Click **"Create API Key"**
4. Copy the key (starts with `AIzaSy...`)

### Step 2 — Push to GitHub
```bash
unzip islamic-free-studio.zip
cd islamic-free-studio
git init
git add .
git commit -m "Islamic AI Studio v3 - Free"
```
Create a repo on **github.com**, then:
```bash
git remote add origin https://github.com/YOUR_USERNAME/islamic-ai-studio.git
git push -u origin main
```

### Step 3 — Deploy on Vercel (FREE)
1. Go to **vercel.com** → sign in with GitHub
2. Click **"Add New Project"** → import your repo
3. Framework auto-detected as **Next.js** → click **Deploy**

### Step 4 — Add Your API Key
1. Vercel → your project → **Settings → Environment Variables**
2. Click **Add New**:
   - **Name:** `GEMINI_API_KEY`
   - **Value:** `AIzaSy-your-key-here`
   - Environments: ✓ Production ✓ Preview ✓ Development
3. **Save** → Deployments → ••• → **Redeploy**

✅ **LIVE at:** `https://your-project.vercel.app`

---

## 💻 Run Locally

```bash
npm install
cp .env.example .env.local
# Edit .env.local → paste your API key
npm run dev
# Open http://localhost:3000
```

---

## 📱 Uploading to YouTube Shorts

1. **Download** the `.webm` video from the site
2. Open **YouTube Studio** → Create → Upload Video
3. Select the `.webm` — YouTube accepts it natively
4. **Title:** paste the generated title
5. **Description:** paste the hashtags + AI description
6. YouTube auto-detects 9:16 under 60s as a Short
7. Schedule or publish → done!

**Best posting times:** 6–9am or 8–10pm local time

---

## Tech Stack
- **Next.js 14** — framework + secure API routes
- **Google Gemini 1.5 Flash** — AI script generation (FREE)
- **Canvas API** — animated 1080×1920 video frames
- **Web Speech API** — text-to-speech narration
- **Web Audio API** — ambient background synthesis
- **MediaRecorder API** — video capture as WebM
- **Vercel** — hosting (free tier)

**Total cost: $0.00** 🎉

---

*May Allah accept this work and make it a source of benefit for the Ummah.*
*اللَّهُمَّ اجْعَلْهُ صَدَقَةً جَارِيَةً*
