# DocStore

A personal document and image storage app powered by Dropbox. Upload, browse, search, download, and delete your files from a clean mobile-first interface — installable as a PWA.

## Features

- Browse **Documents** and **Images** in separate sections
- Upload files with a custom filename
- Download or delete any file
- Search files by name in real time
- Installable as a **PWA** (Progressive Web App) on mobile and desktop
- Secure refresh-token flow (app secret never exposed to the browser)

---

## Prerequisites

- [Node.js](https://nodejs.org/) 18 or later
- [pnpm](https://pnpm.io/) — install with `npm install -g pnpm`
- A [Dropbox app](https://www.dropbox.com/developers/apps) with a refresh token

---

## Getting Dropbox Credentials

1. Go to [dropbox.com/developers/apps](https://www.dropbox.com/developers/apps)
2. Click **Create app**
3. Choose **Scoped access** → **Full Dropbox** (or App folder)
4. Name your app and click **Create app**
5. Note your **App key** and **App secret** from the Settings tab
6. To get a refresh token:
   - In your app's **OAuth 2** tab, under **Generated access token**, click **Generate**
   - For a long-lived refresh token use the [PKCE flow](https://dropbox.tech/developers/pkce--what-and-why-) or use the Dropbox API explorer:
     ```
     POST https://api.dropboxapi.com/oauth2/token
     grant_type=refresh_token&refresh_token=<your_offline_token>
     ```

---

## Running Locally

### 1. Clone and install

```bash
git clone <your-repo-url>
cd <repo-folder>
pnpm install
```

### 2. Create the API server env file

Create `artifacts/api-server/.env`:

```env
DROPBOX_APP_KEY=your_app_key_here
DROPBOX_APP_SECRET=your_app_secret_here
DROPBOX_REFRESH_TOKEN=your_refresh_token_here
PORT=5000
```

### 3. Create the frontend env file

Create `artifacts/docstore/.env`:

```env
PORT=3000
BASE_PATH=/
```

### 4. Start both servers

In terminal 1 — API server:

```bash
pnpm --filter @workspace/api-server run dev
```

In terminal 2 — Frontend:

```bash
pnpm --filter @workspace/docstore run dev
```

Open [http://localhost:3000](http://localhost:3000)

> Note: The frontend calls `/api/*` endpoints. In dev mode these are served by the API server on port 5000. For local cross-origin requests to work, you may need to run both servers or configure a proxy (see below).

### Local proxy (optional, for seamless dev)

Add this to `artifacts/docstore/vite.config.ts` inside `server: { ... }`:

```ts
proxy: {
  '/api': 'http://localhost:5000'
}
```

---

## Building for Production (local)

```bash
# Build the API server
pnpm --filter @workspace/api-server run build

# Build the frontend
cd artifacts/docstore
PORT=3000 BASE_PATH=/ pnpm run build
# Output is in artifacts/docstore/dist/public
```

---

## Deploying to Vercel

The `artifacts/docstore` directory is a self-contained Vercel project. It includes:
- The React + Vite frontend
- Vercel serverless functions in `api/dropbox/` that proxy Dropbox API calls securely

### Steps

1. Push your repository to GitHub / GitLab / Bitbucket
2. Go to [vercel.com/new](https://vercel.com/new) and import your repo
3. Set the **Root Directory** to `artifacts/docstore`
4. Vercel will auto-detect the settings from `vercel.json`
5. Add the following **Environment Variables** in the Vercel dashboard:

| Variable | Value |
|---|---|
| `DROPBOX_APP_KEY` | Your Dropbox app key |
| `DROPBOX_APP_SECRET` | Your Dropbox app secret |
| `DROPBOX_REFRESH_TOKEN` | Your Dropbox refresh token |

6. Click **Deploy**

Your app will be live at `https://your-project.vercel.app`.

---

## PWA Installation

The app is a fully configured Progressive Web App.

- **On mobile (iOS/Android):** Open the site in your browser → tap the Share button → "Add to Home Screen"
- **On desktop (Chrome/Edge):** Click the install icon in the address bar

> PWA features (service worker, offline caching, install prompt) are only active in **production builds** — not in dev mode.

### PWA Icons

Replace the placeholder icons in `artifacts/docstore/public/icons/` with real PNG files:

- `icon-192.png` — 192×192 pixels
- `icon-512.png` — 512×512 pixels

Use a tool like [favicon.io](https://favicon.io/) or [realfavicongenerator.net](https://realfavicongenerator.net/) to generate them.

---

## Project Structure

```
artifacts/
  api-server/          # Express API server (for Replit / local)
    src/routes/
      dropbox.ts       # Dropbox proxy routes
  docstore/            # React + Vite frontend
    api/dropbox/       # Vercel serverless functions (for Vercel deploy)
      token.ts
      files.ts
      upload.ts
      delete.ts
      link.ts
    src/
      pages/           # Documents and Images pages
      components/      # Layout, UploadFab, ImageLightbox, etc.
    public/icons/      # PWA icons (replace with real ones)
    vercel.json        # Vercel deployment config
    .env.example       # Example env file
lib/
  api-spec/            # OpenAPI spec (source of truth)
  api-client-react/    # Generated React Query hooks
  api-zod/             # Generated Zod schemas
```

---

## Environment Variables Reference

| Variable | Used by | Description |
|---|---|---|
| `DROPBOX_APP_KEY` | API server, Vercel functions | Dropbox app key |
| `DROPBOX_APP_SECRET` | API server, Vercel functions | Dropbox app secret |
| `DROPBOX_REFRESH_TOKEN` | API server, Vercel functions | Long-lived refresh token |
| `PORT` | API server, Vite dev | Port to listen on |
| `BASE_PATH` | Vite | URL base path (default `/`) |
