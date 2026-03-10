// pages/api/generate.js
// Uses Google Gemini 1.5 Flash — 100% FREE
// Get key at: https://aistudio.google.com/app/apikey (no credit card!)

import { GoogleGenerativeAI } from '@google/generative-ai';

// ── Rate limiting (15 req/min free tier safe) ──────────────────
const rateMap = new Map();
function checkRate(ip) {
  const now = Date.now(), window = 60000, max = 8;
  const e = rateMap.get(ip) || { n: 0, t: now };
  if (now - e.t > window) { rateMap.set(ip, { n: 1, t: now }); return true; }
  if (e.n >= max) return false;
  e.n++; rateMap.set(ip, e); return true;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'anon';
  if (!checkRate(ip)) {
    return res.status(429).json({ error: 'Rate limit: 8 videos/min. Please wait a moment.' });
  }

  const { topic, theme } = req.body || {};
  if (!topic || typeof topic !== 'string' || topic.length > 300) {
    return res.status(400).json({ error: 'Invalid topic provided.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY not set. Check environment variables.' });
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',   // FREE — 15 req/min, 1M tokens/day
      generationConfig: {
        temperature: 0.85,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 1024,
        responseMimeType: 'application/json',
      },
      systemInstruction: `You are an expert Islamic YouTube Shorts content creator. 
You write authentic, spiritually uplifting content based on Quran and authentic Hadith.
Always return valid JSON only. Never include markdown fences or extra text.`,
    });

    const prompt = `Create a compelling Islamic YouTube Short script about: "${topic}".
Theme: ${theme || 'night'}.

Return EXACTLY this JSON structure (nothing else):
{
  "title": "Eye-catching English title under 55 characters",
  "subtitle": "Short inspiring subtitle under 35 chars",
  "arabicVerse": "A short authentic Quran verse or Hadith in Arabic script (15-25 words max)",
  "arabicSource": "Reference like Quran 2:153 or Sahih Bukhari 6463",
  "arabicTrans": "Accurate English translation under 20 words",
  "lines": [
    "Powerful opening hook that stops scrolling (8-11 words)",
    "Second line with deep Islamic wisdom or reflection",
    "Third line referencing the Quran verse or Prophet ﷺ",
    "Fourth line with an emotional reminder about Allah",
    "Fifth line with practical advice for a Muslim today",
    "Sixth line strong closing du'a or call to action"
  ],
  "hashtags": "#Islamic #Quran #Islam #Muslim #Allah #ProphetMuhammad #Hadith #Faith #SubhanAllah #Alhamdulillah #Shorts #IslamicReminder #Deen #Taqwa #Iman #IslamicQuotes #QuranVerses #MuslimLife #DailyReminder #IslamicKnowledge",
  "description": "YouTube description paragraph under 120 words about this topic from Islamic perspective"
}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    // Clean any accidental markdown
    const cleaned = text.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
    const data = JSON.parse(cleaned);

    // Validate required fields
    if (!data.title || !data.arabicVerse || !Array.isArray(data.lines) || data.lines.length < 4) {
      throw new Error('Incomplete response from AI. Retrying...');
    }

    // Ensure exactly 6 lines
    while (data.lines.length < 6) data.lines.push('May Allah guide us and keep us on the straight path. Ameen.');
    data.lines = data.lines.slice(0, 6);

    return res.status(200).json(data);

  } catch (err) {
    console.error('Gemini error:', err.message);
    if (err.message?.includes('API_KEY_INVALID')) {
      return res.status(401).json({ error: 'Invalid Gemini API key. Get yours free at aistudio.google.com' });
    }
    if (err.message?.includes('quota')) {
      return res.status(429).json({ error: 'Daily quota reached. Free tier allows 1 million tokens/day. Try again tomorrow.' });
    }
    return res.status(500).json({ error: 'Generation failed: ' + err.message });
  }
}
