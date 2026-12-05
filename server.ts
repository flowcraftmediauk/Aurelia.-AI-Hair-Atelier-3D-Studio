import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ConsultationPayload {
  faceShape: string;
  hairTexture: string;
  hairLength: string;
  currentTone: string;
  vibeGoal: string;
  maintenanceLevel: string;
  notes?: string;
  imageBase64?: string;
  imageMimeType?: string;
}

interface BookingPayload {
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  branchId: string;
  serviceId: string;
  treatmentName?: string;
  stylistId: string;
  date: string;
  timeSlot: string;
  aiFormula?: string;
  notes?: string;
}

interface GiftCardPayload {
  amount: number;
  branchId: string;
  recipientName: string;
  recipientEmail: string;
  senderName: string;
  message?: string;
}

const recentBookings: Array<BookingPayload & { confirmationCode: string; createdAt: string }> = [];
const recentGiftCards: Array<GiftCardPayload & { cardCode: string; createdAt: string }> = [];

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, studio: 'Aurelia AI Hair Atelier' });
  });

  app.post('/api/consult', async (req, res) => {
    try {
      const body = req.body as ConsultationPayload;
      if (!body || !body.faceShape || !body.hairTexture || !body.vibeGoal) {
        return res.status(400).json({
          error: 'Please complete face shape, hair texture, and desired look direction.',
        });
      }

      const ai = getGeminiClient();

      const promptText = [
        'Create a bespoke, luxury editorial hair consultation for a guest at Aurelia AI Hair Atelier.',
        `Face shape: ${body.faceShape}`,
        `Natural hair texture: ${body.hairTexture}`,
        `Current length: ${body.hairLength || 'Medium'}`,
        `Current tone / history: ${body.currentTone || 'Natural brunette'}`,
        `Desired aesthetic & vibe: ${body.vibeGoal}`,
        `Maintenance cadence: ${body.maintenanceLevel || 'Every 8–10 weeks'}`,
        body.notes ? `Additional guest notes: ${body.notes}` : '',
        body.imageBase64
          ? 'A portrait photo is attached: examine facial proportions, undertone, and current hair texture carefully to refine your cut and color formula.'
          : '',
        'Return precise, grounded salon artistry recommendations and physically calibrated 3D preview shader parameters.',
        'For recommendedServiceId, pick strictly one of: "hairdressing", "color-artistry", "scalp-ritual", "editorial-styling".',
        'For silhouetteStyle, pick strictly one of: "bob", "lob", "waves", "updo".',
        'For recommendedStylist, pick strictly one of: "Camille Laurent", "Soren Lindqvist", "Elena Vance".',
        'For baseHex and highlightHex, output valid 6-digit hex colors (e.g. "#8A5332") matching realistic luxury hair tones.',
        'Format estimatedPrice strictly in British Pounds GBP (£), e.g. "£215".',
      ]
        .filter(Boolean)
        .join('\n');

      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
      if (body.imageBase64 && body.imageMimeType) {
        const cleanBase64 = body.imageBase64.replace(/^data:[^;]+;base64,/, '');
        parts.push({
          inlineData: {
            mimeType: body.imageMimeType,
            data: cleanBase64,
          },
        });
      }
      parts.push({ text: promptText });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction:
            'You are the Master Creative Director and Color Chemist at Aurelia, an ultra-luxury bespoke hair atelier. Speak with understated Parisian editorial precision—refined, warm, concrete, and technically accurate. Never use hype buzzwords.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              lookTitle: {
                type: Type.STRING,
                description: 'Editorial name for the recommended hairstyle and silhouette.',
              },
              silhouetteStyle: {
                type: Type.STRING,
                description: 'Strictly one of: bob, lob, waves, updo.',
              },
              cutArchitecture: {
                type: Type.STRING,
                description: 'Specific haircut geometry, layering, and face-framing details.',
              },
              colorFormula: {
                type: Type.STRING,
                description: 'Custom pigment and gloss formula title.',
              },
              baseHex: {
                type: Type.STRING,
                description: '6-character hex code for primary hair base tone, e.g. #5A3A28.',
              },
              highlightHex: {
                type: Type.STRING,
                description: '6-character hex code for dimensional ribbon highlights, e.g. #C79A6B.',
              },
              sheenLevel: {
                type: Type.NUMBER,
                description: 'Silk sheen intensity between 0.35 and 0.95.',
              },
              waveFrequency: {
                type: Type.NUMBER,
                description: 'Curl/wave frequency between 1.0 (sleek) and 3.8 (sculpted waves).',
              },
              waveAmplitude: {
                type: Type.NUMBER,
                description: 'Wave depth between 0.08 (straight) and 0.42 (lush waves).',
              },
              recommendedServiceId: {
                type: Type.STRING,
                description:
                  'One of: hairdressing, color-artistry, scalp-ritual, editorial-styling.',
              },
              recommendedStylist: {
                type: Type.STRING,
                description: 'One of: Camille Laurent, Soren Lindqvist, Elena Vance.',
              },
              stylistRationale: {
                type: Type.STRING,
                description:
                  '2-3 sentences explaining why this silhouette and pigment balance suits the guest.',
              },
              ritualSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Exactly 3 concrete atelier & home-care ritual steps.',
              },
              estimatedDuration: {
                type: Type.STRING,
                description: 'Estimated appointment duration, e.g. "120 mins".',
              },
              estimatedPrice: {
                type: Type.STRING,
                description: 'Estimated investment in GBP (£), e.g. "£215".',
              },
            },
            required: [
              'lookTitle',
              'silhouetteStyle',
              'cutArchitecture',
              'colorFormula',
              'baseHex',
              'highlightHex',
              'sheenLevel',
              'waveFrequency',
              'waveAmplitude',
              'recommendedServiceId',
              'recommendedStylist',
              'stylistRationale',
              'ritualSteps',
              'estimatedDuration',
              'estimatedPrice',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const normalizeHex = (val: unknown, fallback: string) => {
        if (typeof val !== 'string') return fallback;
        const clean = val.trim().replace(/^#/, '');
        return /^[0-9a-fA-F]{6}$/.test(clean) ? `#${clean}` : fallback;
      };
      parsed.baseHex = normalizeHex(parsed.baseHex, '#5E3824');
      parsed.highlightHex = normalizeHex(parsed.highlightHex, '#C28A5B');
      return res.json({ recommendation: parsed });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to generate AI hair consultation.';
      console.error('Consultation error:', error);
      return res.status(500).json({ error: message });
    }
  });

  app.get('/api/bookings', (_req, res) => {
    res.json({ bookings: recentBookings });
  });

  app.post('/api/bookings', (req, res) => {
    const body = req.body as BookingPayload;
    if (
      !body.clientName?.trim() ||
      !body.clientEmail?.trim() ||
      !body.clientPhone?.trim() ||
      !body.branchId ||
      !body.serviceId ||
      !body.date ||
      !body.timeSlot
    ) {
      return res.status(400).json({
        error: 'Please fill in your name, contact details, branch, service, date, and time.',
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.clientEmail.trim())) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const code = `AUR-${Math.floor(1000 + Math.random() * 9000)}`;
    const record = {
      ...body,
      confirmationCode: code,
      createdAt: new Date().toISOString(),
    };
    recentBookings.unshift(record);
    return res.status(201).json({ booking: record });
  });

  app.post('/api/gift-cards', (req, res) => {
    const body = req.body as GiftCardPayload;
    if (
      !body.amount ||
      body.amount < 50 ||
      !body.recipientName?.trim() ||
      !body.recipientEmail?.trim() ||
      !body.senderName?.trim()
    ) {
      return res.status(400).json({
        error: 'Please enter a valid amount, recipient details, and sender name.',
      });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.recipientEmail.trim())) {
      return res.status(400).json({ error: 'Please provide a valid recipient email address.' });
    }

    const cardCode = `GIFT-${Math.floor(100000 + Math.random() * 900000)}`;
    const record = {
      ...body,
      cardCode,
      createdAt: new Date().toISOString(),
    };
    recentGiftCards.unshift(record);
    return res.status(201).json({ giftCard: record });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aurelia AI Hair Atelier running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
