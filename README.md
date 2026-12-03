# Nightlife & Entertainment Leads

A lean, modular web application for discovering, organizing, and qualifying business leads across hospitality, nightlife, and live entertainment.

## Target Business Categories

- Nightclub & Bar
- Lounge & Cocktail Bar
- Restaurant & Hospitality
- Event Venue & Promoter
- Live Music & Entertainment
- Hotel & Nightlife

## Operating Modes

### Mode 1 — Manual / Import (Enabled by Default)
Works out of the box without any external API keys:
- Enter business prospects manually with source tracking and field verification.
- Import leads from CSV files with column mapping and duplicate detection.
- Export filtered or full prospect lists to CSV.
- Manage leads through a 6-stage pipeline (`New`, `Qualified`, `Contacted`, `Interested`, `Converted`, `Not Interested`).

### Mode 2 — Google Places API (Optional)
When `GOOGLE_PLACES_API_KEY` (or `GOOGLE_MAPS_API_KEY`) is configured on the server:
- Search real businesses by city/location and category via the Places API (New) Text Search endpoint.
- Automatically records `Google Places API` as the data source and distinguishes verified fields from missing data.
- Gracefully handles unconfigured keys, API errors, and quota limits without fabricating results.

### On-Demand AI Lead Assistant
When `GEMINI_API_KEY` is configured on the server:
- Generates business-specific suitability reasons and tailored introductory outreach drafts only when explicitly requested by the user.

## Setup & Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add optional API keys as needed:
   ```bash
   cp .env.example .env
   ```
3. Start the development server on port 3000:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```
