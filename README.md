# Sales Operations AI Agent

## Overview and project structure

This local web app lets a sales manager ask questions about opportunities and review evidence-backed answers from a sales assistant. `server/` contains the Express API, sales-data tools, and approval flow; `client/` contains the React + Vite interface. `assignment/` contains the supplied `sales_records.csv`, `data_dictionary.txt`, and `sales_playbook.txt`; at startup the server parses its bundled CSV and playbook copies in `server/src/sales-data/`.

## Prerequisites

- Node.js 24.11 or later and npm.
- A Google Gemini API key for real assistant answers.

## Environment and model setup

For local development, create the server environment file and add your key:

```sh
cp server/.env.example server/.env
```

Set `GEMINI_API_KEY` to your own key in `server/.env`. The server loads `.env.<NODE_ENV>` first and then `.env`; `NODE_ENV` defaults to `development`. For production, create `server/.env.production` from the example, set `NODE_ENV=production` when starting the server, and add your key there.

The client defaults to `http://localhost:8080`. To override it, copy `client/.env.example` to `client/.env.local` and set `VITE_API_BASE_URL`.

The model is configured as `gemini-3.5-flash-lite` in [`server/src/constants.ts`](server/src/constants.ts). There is no demo mode: a valid Gemini API key is required for assistant responses.

## Run in development

Run the server in one terminal:

```sh
cd server
npm install
cp .env.example .env
npm run dev
```

Run the client in a second terminal:

```sh
cd client
npm install
cp .env.example .env.local
npm run dev
```

The client is available at `http://localhost:5173`; the server listens on port `8080` by default.

## Build and run in production

Build and start the server:

```sh
cd server
npm install
npm run build
NODE_ENV=production npm start
```

Build and serve the client preview in a second terminal:

```sh
cd client
npm install
npm run build
npm start
```

The server uses Node.js native TypeScript support; its build script runs the strict TypeScript check without emitting JavaScript. The client preview listens on port `5173`.

## Automated checks

Run the available build and lint checks from the repository root:

```sh
npm --prefix server run build
npm --prefix client run build
npm --prefix client run lint
```

There is currently no standalone assessment evaluation script in the repository.

## Sample questions

- Which open follow-ups are overdue as of 11 December 2026?
- How is each salesperson performing against their December target?
- What should we do next for a selected customer, and why?