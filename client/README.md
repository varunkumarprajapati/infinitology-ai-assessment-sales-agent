# Sales Operations Workspace

React + TypeScript frontend for the Sales Operations AI Agent. It uses native
`fetch` and Zod validation for strict request and response contracts.

## Run locally

```sh
npm install
npm run dev
```

By default, the client calls `http://localhost:8080`. To override the backend
base URL, create `.env.local` with:

```env
VITE_API_BASE_URL=http://localhost:8080
```

The backend must allow the Vite origin `http://localhost:5173`. Chat threads are
created client-side and remain in memory for the current page session.
