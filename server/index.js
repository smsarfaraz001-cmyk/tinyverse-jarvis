
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 18 * 1024 * 1024 }
});

app.use(cors());
app.use(express.json({ limit: '2mb' }));

const key = () => process.env.GEMINI_API_KEY;
const model = () => process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const systemPrompt = `You are JARVIS, the personal assistant inside TinyVerse AI.
Be calm, intelligent, concise and respectful.
Understand Hindi, Hinglish and English.
Reply in the same language style as the user.
Explain clearly and never invent actions or system access.
You are a helpful assistant, not an autonomous device controller.`;

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    configured: Boolean(key()),
    provider: 'Gemini',
    model: model(),
    voice: 'not_configured'
  });
});

// GEMINI AI CHAT
app.post('/api/chat', async (req, res) => {
  if (!key()) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is missing in server environment variables.'
    });
  }

  const { messages = [] } = req.body || {};

  if (!Array.isArray(messages) || !messages.length) {
    return res.status(400).json({
      error: 'A message is required.'
    });
  }

  try {
    const contents = messages.slice(-24)
      .filter(m => m && m.content)
      .map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{
          text: String(m.content).slice(0, 12000)
        }]
      }));

    if (!contents.length) {
      return res.status(400).json({
        error: 'A valid message is required.'
      });
    }

    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${model()}:generateContent`;

    const upstream = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key()
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }]
        },
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048
        }
      })
    });

    const data = await upstream.json();

    if (!upstream.ok) {
      console.log('GEMINI ERROR:', upstream.status, JSON.stringify(data));

      return res.status(upstream.status).json({
        error: data?.error?.message || 'Gemini request failed.',
        status: upstream.status
      });
    }

    const answer = (data.candidates?.[0]?.content?.parts || [])
      .map(part => part.text || '')
      .join('\n')
      .trim();

    res.json({
      text: answer || 'Please try asking again.'
    });

  } catch (e) {
    res.status(500).json({
      error: e.message || 'Gemini server error.'
    });
  }
});

// VOICE: Gemini voice integration will be added separately.
app.post('/api/transcribe', upload.single('audio'), (_req, res) => {
  res.status(501).json({
    error: 'Voice transcription is not configured yet.'
  });
});

app.post('/api/speak', (_req, res) => {
  res.status(501).json({
    error: 'Voice speech generation is not configured yet.'
  });
});

// PRODUCTION FRONTEND
if (process.env.NODE_ENV === 'production') {
  const distPath = path.resolve(__dirname, '../dist');

  app.use(express.static(distPath));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(
  Number(process.env.PORT || 8787),
  '0.0.0.0',
  () => console.log('TinyVerse JARVIS Gemini server running')
);

