import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { AiServiceError, generateLeadOutreach } from './server/ai';
import { getPlacesStatus, PlacesApiError, searchPlaces } from './server/places';
import {
  bulkImportLeads,
  createLead,
  deleteLead,
  mergeLeads,
  readLeads,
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
      const { leadId, outreachGoal, senderName, tone } = req.body as {
        leadId?: string;
        outreachGoal?: string;
        senderName?: string;
        tone?: 'Professional' | 'Consultative' | 'Direct';
      };

      if (!leadId) {
        res.status(400).json({ error: 'leadId is required.' });
        return;
      }

      const leads = await readLeads();
      const lead = leads.find((l) => l.id === leadId);
      if (!lead) {
        res.status(404).json({ error: 'Prospect not found.' });
        return;
      }

      const selectedTone =
        tone === 'Consultative' || tone === 'Direct' ? tone : 'Professional';

      const draft = await generateLeadOutreach({
        lead,
        outreachGoal: outreachGoal ?? '',
        senderName: senderName ?? '',
        tone: selectedTone,
      });

      const savedLead = await updateLead(lead.id, { aiOutreach: draft });
      res.json({ draft, lead: savedLead });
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
