# Sales Operations AI Agent

## Overview and project structure

This local web app lets a sales manager view live opportunities, ask questions about sales records, and review evidence-backed answers from an AI assistant.

- `server/` — Express API, sales-data calculation tools, playbook lookup, and follow-up date approval flow.
- `client/` — React + Vite web interface with an Opportunities table and AI Assistant chat.
- `assignment/` — Supplied reference files (`sales_records.csv`, `data_dictionary.txt`, and `sales_playbook.txt`). At startup, the server loads its bundled copies from `server/src/sales-data/`.

## Prerequisites

- **Node.js 24.11 or later** and **npm**
- A **Google Gemini API key**

## Environment and model setup

1. Create the server environment file from the example template:

   ```sh
   cp server/.env.example server/.env
   ```

2. Open `server/.env` and set `GEMINI_API_KEY` to your own Gemini API key.

3. The frontend connects to `http://localhost:8080` by default. If you need to use a different backend URL, copy `client/.env.example` to `client/.env` and update `VITE_API_BASE_URL`.

The AI model is configured as `gemini-3.5-flash-lite` in [`server/src/constants.ts`](server/src/constants.ts). There is no simulated demo mode: a valid Gemini API key is required for assistant responses.

## How to run

Start the backend server in your first terminal:

```sh
cd server
npm install
npm run build
npm start
```

Start the frontend interface in a second terminal:

```sh
cd client
npm install
npm run build
npm start
```

Once both are running, open **`http://localhost:5173`** in your browser (the backend API runs on port `8080`).

## Automated checks

Run the build and lint verification checks from the repository root:

```sh
npm --prefix server run build
npm --prefix client run build
npm --prefix client run lint
```

## Sample questions

Once the app is open, switch to **AI assistant** and try any of these questions:

- `Which open follow-ups are overdue as of 11 December 2026?`
- `What should we do next for D-1006, and why?`
- `Move the next follow-up date for D-1002 to 2026-12-20.`
- `How is each salesperson performing against their December target?`
- `What should we do next for D-1006, and why?`
- `Move the next follow-up date for D-1002 to 2026-12-20.`
