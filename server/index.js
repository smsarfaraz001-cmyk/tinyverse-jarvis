import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 18 * 1024 * 1024 } });
app.use(cors());
app.use(express.json({ limit: '2mb' }));
const API = 'https://api.x.ai/v1';
const key = () => process.env.XAI_API_KEY;
const systemPrompt = `You are JARVIS, the personal assistant inside TinyVerse AI. Be calm, intelligent, concise and respectful. Understand Hindi, Hinglish and English. Reply in the same language style as the user, naturally switching when they do. Explain clearly, never invent actions or system access, and ask a short clarification when needed. You are a helpful assistant, not an autonomous device controller.`;

app.get('/api/health', (_req,res) => res.json({ ok:true, configured:Boolean(key()), model:process.env.XAI_TEXT_MODEL || 'grok-4.7', voice:process.env.XAI_VOICE_ID || 'eve' }));

app.post('/api/chat', async (req,res) => {
  if (!key()) return res.status(503).json({ error:'Add XAI_API_KEY to the server .env file to enable Grok.' });
  const { messages=[] } = req.body || {};
  if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error:'A message is required.' });
  try {
    const input = [{ role:'system', content:systemPrompt }, ...messages.slice(-24).map(m => ({ role:m.role === 'assistant' ? 'assistant' : 'user', content:String(m.content || '').slice(0,12000) }))];
    const upstream = await fetch(`${API}/responses`, { method:'POST', headers:{ Authorization:`Bearer ${key()}`, 'Content-Type':'application/json' }, body:JSON.stringify({ model:process.env.XAI_TEXT_MODEL || 'grok-4.7', input }) });
    const data = await upstream.json();
    if (!upstream.ok) {
  console.log('GROK ERROR:', upstream.status, JSON.stringify(data));
  return res.status(upstream.status).json({
    error: data?.error?.message || data?.message || 'Grok request failed.',
    status: upstream.status
  });
    }
    const answer = (data.output || []).flatMap(item => item.content || []).filter(part => part.type === 'output_text' || part.type === 'text').map(part => part.text).join('\n').trim();
    res.json({ text:answer || 'I could not produce a text response. Please try again.' });
  } catch (e) { res.status(500).json({ error:e.message || 'Server error.' }); }
});

app.post('/api/transcribe', upload.single('audio'), async (req,res) => {
  if (!key()) return res.status(503).json({ error:'Add XAI_API_KEY to the server .env file to enable voice transcription.' });
  if (!req.file) return res.status(400).json({ error:'No audio recording received.' });
  try {
    const form = new FormData();
    form.append('model','grok-voice-transcribe-2.0');
    form.append('file', new Blob([req.file.buffer], { type:req.file.mimetype || 'audio/webm' }), req.file.originalname || 'voice.webm');
    const upstream = await fetch(`${API}/stt`, { method:'POST', headers:{ Authorization:`Bearer ${key()}` }, body:form });
    const data = await upstream.json();
    if (!upstream.ok) return res.status(upstream.status).json({ error:data?.error?.message || 'Transcription failed.' });
    res.json({ text:data.text || '' });
  } catch (e) { res.status(500).json({ error:e.message || 'Transcription error.' }); }
});

app.post('/api/speak', async (req,res) => {
  if (!key()) return res.status(503).json({ error:'Add XAI_API_KEY to the server .env file to enable speech.' });
  const text = String(req.body?.text || '').slice(0,5000);
  if (!text) return res.status(400).json({ error:'Text is required.' });
  try {
    const upstream = await fetch(`${API}/tts`, { method:'POST', headers:{ Authorization:`Bearer ${key()}`, 'Content-Type':'application/json' }, body:JSON.stringify({ text, voice_id:process.env.XAI_VOICE_ID || 'eve', language:'auto' }) });
    if (!upstream.ok) { const err = await upstream.text(); return res.status(upstream.status).json({ error:err.slice(0,500) || 'Speech generation failed.' }); }
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/mpeg');
    res.setHeader('Cache-Control','no-store');
    const buf = Buffer.from(await upstream.arrayBuffer()); res.send(buf);
  } catch (e) { res.status(500).json({ error:e.message || 'Speech generation error.' }); }
});

// In production, serve the built frontend from the same Express service.
if (process.env.NODE_ENV === 'production') {
  const distPath = path.resolve(__dirname, '../dist');
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(Number(process.env.PORT || 8787), '0.0.0.0', () => console.log(`TinyVerse JARVIS server running on ${process.env.PORT || 8787}`));
