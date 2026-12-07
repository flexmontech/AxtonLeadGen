import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { AiServiceError, chatWithAssistant, generateLeadOutreach } from './server/ai';
import { getPlacesStatus, PlacesApiError, searchPlaces } from './server/places';
import {
  bulkImportLeads,
  createLead,
  deleteLead,
  mergeLeads,
  readLeads,
  restoreLeadsIfEmpty,
  updateLead,
} from './server/storage';
import type { BusinessCategory, LeadInput } from './src/types/lead';

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Lead CRUD & persistence
  app.get('/api/leads', async (_req, res) => {
    try {
      const leads = await readLeads();
      res.json({ leads });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load leads.' });
    }
  });

  app.post('/api/leads', async (req, res) => {
    try {
      const body = req.body as LeadInput;
      if (!body || typeof body.name !== 'string' || !body.name.trim()) {
        res.status(400).json({ error: 'Business name is required.' });
        return;
      }
      const lead = await createLead(body);
      res.status(201).json({ lead });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save lead.' });
    }
  });

  app.post('/api/leads/bulk', async (req, res) => {
    try {
      const { leads, strategy } = req.body as {
        leads?: LeadInput[];
        strategy?: 'skip' | 'update' | 'import_all';
      };
      if (!Array.isArray(leads) || leads.length === 0) {
        res.status(400).json({ error: 'At least one lead is required for bulk import.' });
        return;
      }
      const mode =
        strategy === 'update' || strategy === 'import_all' ? strategy : 'skip';
      const result = await bulkImportLeads(leads, mode);
      res.status(201).json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to import leads.' });
    }
  });

  app.post('/api/leads/restore', async (req, res) => {
    try {
      const { leads } = req.body as { leads?: unknown[] };
      if (!Array.isArray(leads)) {
        res.status(400).json({ error: 'leads array is required.' });
        return;
      }
      const restored = await restoreLeadsIfEmpty(leads as Parameters<typeof restoreLeadsIfEmpty>[0]);
      res.json({ leads: restored });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to restore leads.' });
    }
  });

  app.patch('/api/leads/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const updated = await updateLead(id, req.body ?? {});
      if (!updated) {
        res.status(404).json({ error: 'Lead not found.' });
        return;
      }
      res.json({ lead: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update lead.' });
    }
  });

  app.delete('/api/leads/:id', async (req, res) => {
    try {
      const deleted = await deleteLead(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Lead not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete lead.' });
    }
  });

  app.post('/api/leads/merge', async (req, res) => {
    try {
      const { primaryId, duplicateIds } = req.body as {
        primaryId?: string;
        duplicateIds?: string[];
      };
      if (!primaryId || !Array.isArray(duplicateIds) || duplicateIds.length === 0) {
        res.status(400).json({ error: 'primaryId and duplicateIds are required.' });
        return;
      }
      const merged = await mergeLeads(primaryId, duplicateIds);
      if (!merged) {
        res.status(404).json({ error: 'Primary lead not found.' });
        return;
      }
      const leads = await readLeads();
      res.json({ lead: merged, leads });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to merge leads.' });
    }
  });

  // Mode 2 — Modular Google Places API (Optional)
  app.get('/api/places/status', (_req, res) => {
    res.json(getPlacesStatus());
  });

  app.post('/api/places/search', async (req, res) => {
    try {
      const { city, location, category, keyword, pageToken } = req.body as {
        city?: string;
        location?: string;
        category?: BusinessCategory;
        keyword?: string;
        pageToken?: string;
      };
      const result = await searchPlaces({
        city: city ?? '',
        location: location ?? '',
        category: category ?? 'Nightclub & Bar',
        keyword: keyword ?? '',
        pageToken,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof PlacesApiError) {
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      res.status(500).json({
        code: 'PLACES_INTERNAL_ERROR',
        error: err instanceof Error ? err.message : 'Unexpected Places API error.',
      });
    }
  });

  // On-demand AI Lead Assistant
  app.post('/api/ai/outreach', async (req, res) => {
    try {
      const { leadId, lead: clientLead, outreachGoal, senderName, tone, followUpMode } = req.body as {
        leadId?: string;
        lead?: Record<string, unknown>;
        outreachGoal?: string;
        senderName?: string;
        tone?: 'Professional' | 'Consultative' | 'Direct';
        followUpMode?: 'initial' | 'follow_up';
      };

      let targetLead = null;
      if (clientLead && typeof clientLead.name === 'string' && clientLead.name.trim()) {
        targetLead = {
          id: typeof clientLead.id === 'string' ? clientLead.id : leadId ?? 'lead',
          name: String(clientLead.name).slice(0, 160),
          category: (typeof clientLead.category === 'string'
            ? clientLead.category
            : 'Nightclub & Bar') as BusinessCategory,
          address: typeof clientLead.address === 'string' ? clientLead.address.slice(0, 260) : '',
          city: typeof clientLead.city === 'string' ? clientLead.city.slice(0, 120) : '',
          country: typeof clientLead.country === 'string' ? clientLead.country.slice(0, 120) : '',
          website: typeof clientLead.website === 'string' ? clientLead.website.slice(0, 500) : '',
          phone: typeof clientLead.phone === 'string' ? clientLead.phone.slice(0, 60) : '',
          email: typeof clientLead.email === 'string' ? clientLead.email.slice(0, 160) : '',
          contactName: typeof clientLead.contactName === 'string' ? clientLead.contactName.slice(0, 120) : '',
          contactRole: typeof clientLead.contactRole === 'string' ? clientLead.contactRole.slice(0, 120) : '',
          source: (typeof clientLead.source === 'string' ? clientLead.source : 'Manual Entry') as LeadInput['source'] & string,
          sourceRef: typeof clientLead.sourceRef === 'string' ? clientLead.sourceRef.slice(0, 200) : '',
          verificationStatus:
            clientLead.verificationStatus === 'verified' ||
            clientLead.verificationStatus === 'partial'
              ? clientLead.verificationStatus
              : ('unverified' as const),
          verifiedFields: Array.isArray(clientLead.verifiedFields) ? clientLead.verifiedFields : [],
          stage: (typeof clientLead.stage === 'string' ? clientLead.stage : 'New') as LeadInput['stage'] & string,
          notes: typeof clientLead.notes === 'string' ? clientLead.notes.slice(0, 4000) : '',
          rating: typeof clientLead.rating === 'number' ? clientLead.rating : null,
          userRatingCount:
            typeof clientLead.userRatingCount === 'number' ? clientLead.userRatingCount : null,
          emailsSentCount:
            typeof clientLead.emailsSentCount === 'number' ? clientLead.emailsSentCount : 0,
          lastEmailSubject:
            typeof clientLead.lastEmailSubject === 'string'
              ? clientLead.lastEmailSubject.slice(0, 300)
              : '',
          createdAt: '',
          updatedAt: '',
        };
      } else if (leadId) {
        const leads = await readLeads();
        targetLead = leads.find((l) => l.id === leadId) ?? null;
      }

      if (!targetLead) {
        res.status(400).json({ error: 'Prospect details or leadId are required.' });
        return;
      }

      const selectedTone =
        tone === 'Consultative' || tone === 'Direct' ? tone : 'Professional';
      const selectedMode = followUpMode === 'follow_up' ? 'follow_up' : 'initial';

      const draft = await generateLeadOutreach({
        lead: targetLead as Parameters<typeof generateLeadOutreach>[0]['lead'],
        outreachGoal: outreachGoal ?? '',
        senderName: senderName ?? '',
        tone: selectedTone,
        followUpMode: selectedMode,
      });

      if (!clientLead && leadId) {
        const savedLead = await updateLead(targetLead.id, { aiOutreach: draft });
        res.json({ draft, lead: savedLead });
        return;
      }

      res.json({ draft });
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      res.status(500).json({
        code: 'AI_ERROR',
        error: err instanceof Error ? err.message : 'Failed to generate outreach.',
      });
    }
  });

  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { message, history, leadsContext } = req.body as {
        message?: string;
        history?: { role: 'user' | 'model'; text: string }[];
        leadsContext?: { total: number; categories: string[]; highFitCount: number };
      };
      if (!message || !message.trim()) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }
      const reply = await chatWithAssistant({
        message: message.trim(),
        history,
        leadsContext,
      });
      res.json({ reply });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Chat assistant failed.',
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*splat', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Nightlife & Entertainment Leads running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
