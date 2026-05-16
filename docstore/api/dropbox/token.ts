import type { VercelRequest, VercelResponse } from "@vercel/node";

async function getAccessToken(): Promise<{ access_token: string; token_type: string }> {
  const key = process.env.DROPBOX_APP_KEY;
  const secret = process.env.DROPBOX_APP_SECRET;
  const refresh = process.env.DROPBOX_REFRESH_TOKEN;

  if (!key || !secret || !refresh) {
    throw new Error("Dropbox credentials not configured.");
  }

  const credentials = Buffer.from(`${key}:${secret}`).toString("base64");
  const res = await fetch("https://api.dropboxapi.com/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }),
  });

  if (!res.ok) throw new Error(`Token refresh failed: ${await res.text()}`);
  return res.json() as Promise<{ access_token: string; token_type: string }>;
}

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const { access_token, token_type } = await getAccessToken();
    res.json({ access_token, token_type, expires_in: 14400 });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Unknown error" });
  }
}
