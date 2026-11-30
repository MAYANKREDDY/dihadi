# Dihadi

> **Speak your day’s work. Get a record both sides agree on.**

Dihadi is a voice-first daily work record prototype built for daily-wage workers in India (Team CodeTrio · Scaler × Flow Build for Bharat, Round 2).

## Quick start (Docker Compose)

No `.env` file or secret keys are required.

```bash
docker compose up --build
```

Open **http://localhost:3000** in Chrome or Edge.

To reset the SQLite database and restore the three seeded demo entries:

```bash
docker compose down -v
docker compose up --build
```

Optional environment variables are listed in `.env.example` (`PORT`, `DB_PATH`).

## Running locally without Docker

```bash
pip install -r requirements.txt
python app.py
```

Run the parser and API test suite:

```bash
pytest -v
```

## Features in this prototype

- **First-launch consent & ownership**: Plain-English consent modal before saving entries; reopen anytime from **Permission**, or erase all server entries with **Delete my data**.
- **Language picker**: Searchable list of 75 languages (excluding Bhojpuri, which is not supported by browser speech recognition). Spoken prompts are translated for English, Hindi, Telugu, Tamil, Bengali, and Marathi; other languages hear English prompts while speech input uses the chosen language.
- **Voice-first logging with tap & type fallbacks**: Large **Speak** orb using the Web Speech API, plus a collapsible type box and three clickable English examples.
- **Multilingual rule-based parser**: Extracts employer, hours (including `"half day"` = 4 hours), amount (including Devanagari digits, Hindi/English number words, and compound amounts), and skill while preserving employer names that contain number words.
- **Editable entry sheet & fair-wage hint**: Highlights missing required fields in soft saffron, checks for duplicates and unusual values, and shows an illustrative pay range.
- **Worker ledger & Employer confirmation**: Workers see status stamps (`pending`, `confirmed`, `disputed`, `paid`), unpaid totals read aloud, and their Dihadi score. Employers can confirm (`Yes`), dispute (`No`), **Answer by voice**, or **Mark paid**.

## Honest limits & disclosures

- **Where speech audio goes**: In Chrome and Edge, browser speech recognition (`Web Speech API`) normally sends audio to the browser vendor’s speech service unless on-device recognition (`processLocally`) is active on the user's device. Firefox is not supported for voice input and automatically uses the type fallback.
- **Translated spoken prompts**: Prompts for Hindi, English, Telugu, Tamil, Bengali, and Marathi were written by the team and need native-speaker review.
- **Illustrative sample fair-wage rates**: The per-8-hour ranges used in the fair-wage hint (painter ₹700–900, mason ₹800–1000, labourer ₹500–700, driver ₹600–900, cleaner ₹400–600) are **illustrative sample data only** and are **not official minimum-wage data**.
- **Language support**: Which languages work for speech input depends on the user’s browser and device.
