import type { VercelRequest, VercelResponse } from "@vercel/node";

const IMAGE_EXT = new Set(["jpg","jpeg","png","gif","webp","bmp","svg","ico","tiff","avif","heic"]);
const isImage = (name: string) => IMAGE_EXT.has(name.split(".").pop()?.toLowerCase() ?? "");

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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const token = await getToken();
    const folderPath = (req.query.path as string) ?? "";
    const typeFilter = (req.query.type as string) ?? "all";

    const r = await fetch("https://api.dropboxapi.com/2/files/list_folder", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ path: folderPath, recursive: false, include_media_info: true, include_deleted: false, limit: 200 }),
    });
    if (!r.ok) throw new Error(`Dropbox list failed: ${await r.text()}`);

    const result = await r.json() as { entries: any[]; has_more: boolean; cursor: string };

    let files = result.entries.map((e: any) => ({
      id: e.id,
      name: e.name,
      path_lower: e.path_lower,
      path_display: e.path_display,
      size: e.size ?? null,
      client_modified: e.client_modified ?? null,
      server_modified: e.server_modified ?? null,
      type: e[".tag"] === "folder" ? "folder" : "file",
      media_type: e[".tag"] === "file" ? (isImage(e.name) ? "image" : "document") : null,
    }));

    if (typeFilter === "images") files = files.filter((f) => f.media_type === "image");
    else if (typeFilter === "documents") files = files.filter((f) => f.type === "folder" || f.media_type === "document");

    res.json({ files, has_more: result.has_more, cursor: result.cursor });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Unknown error" });
  }
}
