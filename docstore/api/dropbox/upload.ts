import type { VercelRequest, VercelResponse } from "@vercel/node";

async function getToken(): Promise<string> {
  const key = process.env.DROPBOX_APP_KEY;
  const secret = process.env.DROPBOX_APP_SECRET;
  const refresh = process.env.DROPBOX_REFRESH_TOKEN;
  if (!key || !secret || !refresh) throw new Error("Dropbox credentials not configured.");
  const creds = Buffer.from(`${key}:${secret}`).toString("base64");
  const res = await fetch("https://api.dropboxapi.com/oauth2/token", {
    method: "POST",
    headers: { Authorization: `Basic ${creds}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }),
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${await res.text()}`);
  const data = await res.json() as { access_token: string };
  return data.access_token;
}

const IMAGE_EXT = new Set(["jpg","jpeg","png","gif","webp","bmp","svg","ico","tiff","avif","heic"]);
const isImage = (name: string) => IMAGE_EXT.has(name.split(".").pop()?.toLowerCase() ?? "");

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const { path, content_base64, custom_name } = req.body as { path: string; content_base64: string; custom_name?: string };
    const token = await getToken();

    let uploadPath = path;
    if (custom_name) {
      const dir = path.substring(0, path.lastIndexOf("/"));
      uploadPath = `${dir}/${custom_name}`;
    }

    const fileBuffer = Buffer.from(content_base64, "base64");
    const r = await fetch("https://content.dropboxapi.com/2/files/upload", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/octet-stream",
        "Dropbox-API-Arg": JSON.stringify({ path: uploadPath, mode: "add", autorename: true, mute: false }),
      },
      body: fileBuffer,
    });
    if (!r.ok) throw new Error(`Upload failed: ${await r.text()}`);
    const entry = await r.json() as any;
    res.json({
      id: entry.id, name: entry.name, path_lower: entry.path_lower, path_display: entry.path_display,
      size: entry.size, client_modified: entry.client_modified, server_modified: entry.server_modified,
      type: "file", media_type: isImage(entry.name) ? "image" : "document",
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Unknown error" });
  }
}
