#!/usr/bin/env node
// Tier 2 — full authenticated MCP handshake (operator-only).
//
// THE spec that would have caught the 2026-06-22 outage. The public
// MCP's docker healthcheck accepts a bare 401 on GET /mcp as "healthy",
// so it was blind to the real failure: a healthy 200 `initialize`
// followed by a 401 `tools/list` after the per-request token verifier
// flapped on its upstream GET /api/v1/me/ call. Only walking the full
// handshake surfaces that.
//
// Sequence (MCP streamable-HTTP, FastMCP, stateful):
//   1. POST initialize            -> 200 + result.serverInfo, read mcp-session-id
//   2. POST notifications/initialized (session header)  -> 202/200
//   3. POST tools/list (session header)                 -> 200 + tools[] non-empty
//
// A 200-initialize-then-401-tools/list is reported explicitly as the
// known verify-flap pattern. Each leg hard-times-out; one full retry
// rides out a single transient (the verifier itself caches /me/ for
// 5 min, so a brief flap should self-heal).
//
// Credential-free safe: no CC_API_TOKEN -> print a skip notice, exit 0.
// Self-hosters never go red on a check they can't run.

// Apex same-origin /mcp (the mcp.careercaddy.online subdomain was retired
// at the GCP cutover). Override MCP_URL to smoke an alternate host.
const MCP_URL = process.env.MCP_URL || 'https://careercaddy.online/mcp';
const TOKEN = process.env.CC_API_TOKEN;
const PROTOCOL_VERSION = '2025-06-18';
const LEG_TIMEOUT_MS = 15000;

if (!TOKEN) {
  console.log('mcp-smoke: CC_API_TOKEN not set — skipping Tier 2 MCP handshake.');
  process.exit(0);
}

async function rpc(method, { id, params, sessionId } = {}) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    Authorization: `Bearer ${TOKEN}`,
    'MCP-Protocol-Version': PROTOCOL_VERSION,
  };
  if (sessionId) headers['Mcp-Session-Id'] = sessionId;

  const body = { jsonrpc: '2.0', method };
  if (id !== undefined) body.id = id;
  if (params !== undefined) body.params = params;

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), LEG_TIMEOUT_MS);
  try {
    const res = await fetch(MCP_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: ac.signal,
    });
    const text = await res.text();
    return { status: res.status, sessionId: res.headers.get('mcp-session-id'), json: parseJsonRpc(res, text) };
  } finally {
    clearTimeout(timer);
  }
}

// initialize/tools/list may come back as a single JSON object OR as an
// SSE frame (`event: message\ndata: {...}`). Handle both.
function parseJsonRpc(res, text) {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/event-stream')) {
    const dataLines = text
      .split(/\r?\n/)
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trim());
    for (const d of dataLines) {
      try {
        const obj = JSON.parse(d);
        if (obj && (obj.result !== undefined || obj.error !== undefined || obj.id !== undefined)) {
          return obj;
        }
      } catch {
        /* keep scanning */
      }
    }
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function handshake() {
  // 1. initialize
  const init = await rpc('initialize', {
    id: 1,
    params: {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'cc-smoke', version: '1' },
    },
  });
  if (init.status !== 200) {
    throw new Error(`initialize returned ${init.status} (expected 200) — MCP auth/handshake is down`);
  }
  const serverInfo = init.json?.result?.serverInfo;
  if (!serverInfo) {
    throw new Error('initialize 200 but no result.serverInfo in body');
  }
  const sessionId = init.sessionId;
  if (!sessionId) {
    throw new Error('initialize 200 but no mcp-session-id response header');
  }
  console.log(`  initialize: 200, server=${serverInfo.name || '?'} session=${sessionId.slice(0, 8)}…`);

  // 2. notifications/initialized
  const ack = await rpc('notifications/initialized', { sessionId });
  if (![200, 202].includes(ack.status)) {
    throw new Error(`notifications/initialized returned ${ack.status} (expected 202/200)`);
  }

  // 3. tools/list — the leg the outage broke
  const list = await rpc('tools/list', { id: 2, params: {}, sessionId });
  if (list.status === 401) {
    throw new Error(
      'tools/list returned 401 AFTER a 200 initialize — this is the known ' +
        'verify-flap outage pattern (per-request /me/ check dropped the session)',
    );
  }
  if (list.status !== 200) {
    throw new Error(`tools/list returned ${list.status} (expected 200)`);
  }
  const tools = list.json?.result?.tools;
  if (!Array.isArray(tools) || tools.length === 0) {
    throw new Error('tools/list 200 but returned no tools');
  }
  console.log(`  tools/list: 200, ${tools.length} tools served`);
}

async function main() {
  console.log(`mcp-smoke: ${MCP_URL}`);
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await handshake();
      console.log('mcp-smoke: OK');
      process.exit(0);
    } catch (err) {
      const msg = err && err.name === 'AbortError' ? `leg timed out after ${LEG_TIMEOUT_MS}ms` : err.message;
      if (attempt === 1) {
        console.warn(`  attempt 1 failed (${msg}) — retrying once…`);
        continue;
      }
      console.error(`mcp-smoke: FAILED — ${msg}`);
      process.exit(1);
    }
  }
}

main();
