import { Router, type IRouter } from "express";
import {
  GetDropboxTokenResponse,
  ListDropboxFilesQueryParams,
  ListDropboxFilesResponse,
  UploadFileBody,
  UploadFileResponse,
  DeleteFileBody,
  DeleteFileResponse,
  GetFileLinkBody,
  GetFileLinkResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const DROPBOX_APP_KEY = process.env["DROPBOX_APP_KEY"] ?? "";
const DROPBOX_APP_SECRET = process.env["DROPBOX_APP_SECRET"] ?? "";
const DROPBOX_REFRESH_TOKEN = process.env["DROPBOX_REFRESH_TOKEN"] ?? "";

const IMAGE_EXTENSIONS = new Set([
  "jpg", "jpeg", "png", "gif", "webp", "bmp", "svg", "ico", "tiff", "avif", "heic",
]);

function isImage(name: string): boolean {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return IMAGE_EXTENSIONS.has(ext);
}

async function getAccessToken(): Promise<string> {
  if (!DROPBOX_APP_KEY || !DROPBOX_APP_SECRET || !DROPBOX_REFRESH_TOKEN) {
    throw new Error("Dropbox credentials not configured. Set DROPBOX_APP_KEY, DROPBOX_APP_SECRET, and DROPBOX_REFRESH_TOKEN environment variables.");
  }

  const credentials = Buffer.from(`${DROPBOX_APP_KEY}:${DROPBOX_APP_SECRET}`).toString("base64");
  const res = await fetch("https://api.dropboxapi.com/oauth2/token", {
    method: "POST",
    headers: {
      "Authorization": `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: DROPBOX_REFRESH_TOKEN,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Token refresh failed: ${text}`);
  }

  const data = await res.json() as { access_token: string; expires_in: number; token_type: string };
  return data.access_token;
}

router.get("/dropbox/token", async (req, res) => {
  try {
    const token = await getAccessToken();
    const data = GetDropboxTokenResponse.parse({
      access_token: token,
      expires_in: 14400,
      token_type: "bearer",
    });
    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    req.log.error({ err }, "Failed to get Dropbox token");
    res.status(500).json({ error: message });
  }
});

router.get("/dropbox/files", async (req, res) => {
  try {
    const params = ListDropboxFilesQueryParams.parse(req.query);
    const token = await getAccessToken();

    const dropboxPath = params.path ?? "";

    const listRes = await fetch("https://api.dropboxapi.com/2/files/list_folder", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        path: dropboxPath,
        recursive: false,
        include_media_info: true,
        include_deleted: false,
        include_has_explicit_shared_members: false,
        include_mounted_folders: true,
        limit: 200,
      }),
    });

    if (!listRes.ok) {
      const text = await listRes.text();
      throw new Error(`Dropbox list failed: ${text}`);
    }

    const result = await listRes.json() as {
      entries: Array<{
        ".tag": string;
        id: string;
        name: string;
        path_lower: string;
        path_display: string;
        size?: number;
        client_modified?: string;
        server_modified?: string;
      }>;
      has_more: boolean;
      cursor: string;
    };

    let files = result.entries.map((entry) => ({
      id: entry.id,
      name: entry.name,
      path_lower: entry.path_lower,
      path_display: entry.path_display,
      size: entry.size ?? null,
      client_modified: entry.client_modified ?? null,
      server_modified: entry.server_modified ?? null,
      type: entry[".tag"] === "folder" ? "folder" : "file",
      media_type: entry[".tag"] === "file"
        ? (isImage(entry.name) ? "image" : "document")
        : null,
    }));

    if (params.type === "images") {
      files = files.filter((f) => f.media_type === "image");
    } else if (params.type === "documents") {
      files = files.filter((f) => f.type === "folder" || f.media_type === "document");
    }

    const data = ListDropboxFilesResponse.parse({
      files,
      has_more: result.has_more,
      cursor: result.cursor,
    });

    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    req.log.error({ err }, "Failed to list Dropbox files");
    res.status(500).json({ error: message });
  }
});

router.post("/dropbox/upload", async (req, res) => {
  try {
    const body = UploadFileBody.parse(req.body);
    const token = await getAccessToken();

    let uploadPath = body.path;
    if (body.custom_name) {
      const dir = uploadPath.substring(0, uploadPath.lastIndexOf("/"));
      uploadPath = `${dir}/${body.custom_name}`;
    }

    const fileBuffer = Buffer.from(body.content_base64, "base64");

    const uploadRes = await fetch("https://content.dropboxapi.com/2/files/upload", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/octet-stream",
        "Dropbox-API-Arg": JSON.stringify({
          path: uploadPath,
          mode: "add",
          autorename: true,
          mute: false,
          strict_conflict: false,
        }),
      },
      body: fileBuffer,
    });

    if (!uploadRes.ok) {
      const text = await uploadRes.text();
      throw new Error(`Dropbox upload failed: ${text}`);
    }

    const entry = await uploadRes.json() as {
      id: string;
      name: string;
      path_lower: string;
      path_display: string;
      size: number;
      client_modified: string;
      server_modified: string;
    };

    const data = UploadFileResponse.parse({
      id: entry.id,
      name: entry.name,
      path_lower: entry.path_lower,
      path_display: entry.path_display,
      size: entry.size,
      client_modified: entry.client_modified,
      server_modified: entry.server_modified,
      type: "file",
      media_type: isImage(entry.name) ? "image" : "document",
    });

    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    req.log.error({ err }, "Failed to upload to Dropbox");
    res.status(500).json({ error: message });
  }
});

router.post("/dropbox/delete", async (req, res) => {
  try {
    const body = DeleteFileBody.parse(req.body);
    const token = await getAccessToken();

    const deleteRes = await fetch("https://api.dropboxapi.com/2/files/delete_v2", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ path: body.path }),
    });

    if (!deleteRes.ok) {
      const text = await deleteRes.text();
      throw new Error(`Dropbox delete failed: ${text}`);
    }

    const data = DeleteFileResponse.parse({ success: true, message: "File deleted" });
    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    req.log.error({ err }, "Failed to delete from Dropbox");
    res.status(500).json({ error: message });
  }
});

router.post("/dropbox/link", async (req, res) => {
  try {
    const body = GetFileLinkBody.parse(req.body);
    const token = await getAccessToken();

    const linkRes = await fetch("https://api.dropboxapi.com/2/files/get_temporary_link", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ path: body.path }),
    });

    if (!linkRes.ok) {
      const text = await linkRes.text();
      throw new Error(`Dropbox link failed: ${text}`);
    }

    const result = await linkRes.json() as { link: string };
    const data = GetFileLinkResponse.parse({ link: result.link });
    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    req.log.error({ err }, "Failed to get Dropbox link");
    res.status(500).json({ error: message });
  }
});

export default router;
