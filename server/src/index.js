const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function response(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
function validCode(code) { return /^\d{6}$/.test(code || ""); }
function encodeBase64Utf8(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function decodeBase64Utf8(text) {
  const binary = atob(text.replace(/\n/g, ""));
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
function repoPath(code) { return `saves/${code}.json`; }
function githubHeaders(env) {
  return {
    "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "Hogwarts-Grand-Prix-Save-API",
  };
}
function contentsUrl(env, path) {
  return `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}`;
}
async function readSave(env, code) {
  const r = await fetch(`${contentsUrl(env, repoPath(code))}?ref=${encodeURIComponent(env.GITHUB_BRANCH || "main")}`, { headers: githubHeaders(env) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub read failed (${r.status})`);
  const file = await r.json();
  return JSON.parse(decodeBase64Utf8(file.content));
}
async function writeSave(env, code, payload, createOnly = false) {
  const url = contentsUrl(env, repoPath(code));
  let sha;
  const current = await fetch(`${url}?ref=${encodeURIComponent(env.GITHUB_BRANCH || "main")}`, { headers: githubHeaders(env) });
  if (current.ok) {
    if (createOnly) return false;
    sha = (await current.json()).sha;
  } else if (current.status !== 404) {
    throw new Error(`GitHub lookup failed (${current.status})`);
  }
  const body = {
    message: `Save game ${code}`,
    content: encodeBase64Utf8(JSON.stringify(payload, null, 2)),
    branch: env.GITHUB_BRANCH || "main",
    ...(sha ? { sha } : {}),
  };
  const r = await fetch(url, { method: "PUT", headers: { ...githubHeaders(env), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`GitHub write failed (${r.status})`);
  return true;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (!env.GITHUB_TOKEN || !env.GITHUB_OWNER || !env.GITHUB_REPO) return response({ error: "Server is not configured." }, 503);
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/health" && request.method === "GET") return response({ ok: true, service: "hogwarts-grand-prix-save-api" });

      if (url.pathname === "/api/create" && request.method === "POST") {
        const body = await request.json();
        if (!body.save || body.save.v !== 1) return response({ error: "Invalid save data." }, 400);
        for (let i = 0; i < 30; i++) {
          const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
          if (await writeSave(env, code, { format: "hogwarts-grand-prix-save", version: 1, updatedAt: Date.now(), save: body.save }, true)) {
            return response({ ok: true, code });
          }
        }
        return response({ error: "Could not allocate a code. Try again." }, 503);
      }

      const match = url.pathname.match(/^\/api\/save\/(\d{6})$/);
      if (match && request.method === "GET") {
        const code = match[1];
        const payload = await readSave(env, code);
        if (!payload?.save || payload.save.v !== 1) return response({ error: "Save not found." }, 404);
        return response({ ok: true, save: payload.save, updatedAt: payload.updatedAt || null });
      }
      if (match && request.method === "PUT") {
        const code = match[1];
        const body = await request.json();
        if (!body.save || body.save.v !== 1) return response({ error: "Invalid save data." }, 400);
        const exists = await readSave(env, code);
        if (!exists) return response({ error: "Save not found." }, 404);
        await writeSave(env, code, { format: "hogwarts-grand-prix-save", version: 1, updatedAt: Date.now(), save: body.save });
        return response({ ok: true, updatedAt: Date.now() });
      }
      return response({ error: "Not found." }, 404);
    } catch (error) {
      return response({ error: error.message || "Unexpected server error." }, 500);
    }
  },
};
