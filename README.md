@Flexmon Intellectual Property © FLEXMON LLC. All rights reserved. Proprietary work. Do not copy without prior written permission or signed contract.

# Axton LeadGen

**Live application:** https://axton-lead-gen.ai.studio

**Portfolio division:** Sales Intelligence & Lead Generation

**Repository:** iDrinkSalesLead (repository slug retained for continuity).

A lean lead-generation workspace for discovering, importing, qualifying and managing prospects across nightlife, hospitality and live entertainment.

## Core capabilities

- Manage prospects through a six-stage pipeline: New, Qualified, Contacted, Interested, Converted and Not Interested.
- Add prospects manually or import them from CSV with column mapping and duplicate handling.
- Filter, review and export prospect lists.
- Track data sources and field verification status.
- Optionally discover businesses using Google Places API (New).
- Optionally draft tailored B2B outreach using Gemini, on demand.

## Operating modes and integrations

### Manual and CSV mode

The core lead-management workflow does not require external API keys. Leads are stored by the server in a local JSON data file.

### Google Places discovery

Configure a server-side `GOOGLE_PLACES_API_KEY` to enable Places search. The key must never be placed in browser code.

### Gemini outreach

Configure a server-side `GEMINI_API_KEY` to enable optional AI-generated outreach drafts.

## Technology

- React and TypeScript
- Vite and Express
- Google Places API (optional)
- Google Gemini API (optional)
- AI Agents: Search, Lead, Email, Market Watch, Communications.

## Local development

Requirements: Node.js and npm.

```bash
npm install
cp .env.example .env
npm run dev
```

The development server defaults to port 3000.

Production build:

```bash
npm run build
npm start
```

## Data, security and deployment

- The current storage implementation writes lead records to a local JSON file. Confirm that the deployment platform provides persistent storage before relying on it for operational data.
- The inspected API routes do not show user authentication or tenant isolation. Do not deploy this as a multi-user production service containing customer or prospect data without appropriate access controls.
- Google Places and Gemini features are optional and require valid server-side credentials.
- Verify Google Maps Platform billing, API restrictions and quotas before enabling live search.
- Keep real credentials in local environment variables or your hosting provider's secret manager. Never commit populated `.env` files.

## Project status

**Application source / MVP.** Production readiness, hosting persistence, authentication, monitoring and privacy controls should be assessed for the intended deployment before handling live business data.
