// 스마트도시 경진대회 심사 API (Netlify Functions + Netlify Blobs)
// 저장 위치: Netlify Blobs 저장소 "smartcity-judging"
//   config          대회 설정(팀 이름, 심사위원, 마감 여부)
//   claims/j{n}     n번 심사위원 이름을 쓰는 휴대폰(device)
//   scores/j{n}     n번 심사위원의 점수 { 팀번호: { 항목: 점수 } }
import { getStore } from "@netlify/blobs";

const N = 12;
const ITEMS = { p1: 20, p2: 20, p3: 15, p4: 10, p5: 5, q1: 10, q2: 10, q3: 10 };
const store = () => getStore({ name: "smartcity-judging", consistency: "strong" });
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const okJudge = (n) => Number.isInteger(n) && n >= 1 && n <= N;

function cleanScores(input) {
  const out = {};
  if (!input || typeof input !== "object") return out;
  for (const [t, s] of Object.entries(input)) {
    const team = Number(t);
    if (!okJudge(team) || !s || typeof s !== "object") continue;
    const row = {};
    for (const [k, max] of Object.entries(ITEMS)) {
      const v = Number(s[k]);
      if ([1, 0.8, 0.6, 0.4, 0.2].some((f) => Math.round(max * f) === v)) row[k] = v;
    }
    if (Object.keys(row).length) out[team] = row;
  }
  return out;
}

async function readClaims(st) {
  const { blobs } = await st.list({ prefix: "claims/" });
  const all = await Promise.all(blobs.map((b) => st.get(b.key, { type: "json" })));
  const out = {};
  for (const c of all) if (c && okJudge(c.judge)) out[c.judge] = c;
  return out;
}

export default async (req) => {
  const st = store();
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/?/, "");
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const pin = Netlify.env.get("ADMIN_PIN") || "";
  const isAdmin = pin && req.headers.get("x-admin-pin") === pin;

  try {
    // 심사위원 화면: 설정, 이름 사용 여부, 내 점수
    if (path === "state" && req.method === "GET") {
      const device = url.searchParams.get("device") || "";
      const judge = Number(url.searchParams.get("judge"));
      const [cfg, claims] = await Promise.all([st.get("config", { type: "json" }), readClaims(st)]);
      const view = {};
      for (const [n, c] of Object.entries(claims)) view[n] = { mine: c.device === device };
      let mine = null;
      if (okJudge(judge) && claims[judge]?.device === device) mine = (await st.get(`scores/j${judge}`, { type: "json" })) || {};
      return json({ cfg, claims: view, mine });
    }

    // 이름 선택: 비어 있거나 같은 휴대폰이면 내 것으로
    if (path === "claim" && req.method === "POST") {
      const judge = Number(body.judge), device = String(body.device || "");
      if (!okJudge(judge) || device.length < 8) return json({ error: "bad request" }, 400);
      const cur = await st.get(`claims/j${judge}`, { type: "json" });
      if (cur && cur.device !== device) return json({ error: "taken" }, 409);
      await st.setJSON(`claims/j${judge}`, { judge, device, at: Date.now() });
      return json({ ok: true });
    }

    // 점수 저장: 그 이름을 가진 휴대폰만, 마감 전에만
    if (path === "scores" && req.method === "POST") {
      const judge = Number(body.judge), device = String(body.device || "");
      if (!okJudge(judge)) return json({ error: "bad request" }, 400);
      const [cur, cfg] = await Promise.all([st.get(`claims/j${judge}`, { type: "json" }), st.get("config", { type: "json" })]);
      if (!cur || cur.device !== device) return json({ error: "not your seat" }, 409);
      if (cfg?.locked) return json({ error: "locked" }, 423);
      await st.setJSON(`scores/j${judge}`, cleanScores(body.scores));
      return json({ ok: true });
    }

    // ---- 관리자 (x-admin-pin 필요) ----
    if (path.startsWith("admin")) {
      if (!pin) return json({ error: "ADMIN_PIN 환경 변수가 없어요" }, 500);
      if (!isAdmin) return json({ error: "wrong pin" }, 401);

      if (path === "admin" && req.method === "GET") {
        const [cfg, claims] = await Promise.all([st.get("config", { type: "json" }), readClaims(st)]);
        const scores = {};
        await Promise.all(Array.from({ length: N }, async (_, i) => {
          const s = await st.get(`scores/j${i + 1}`, { type: "json" });
          if (s) scores[i + 1] = s;
        }));
        return json({ cfg, claims, scores });
      }
      if (path === "admin/config" && req.method === "POST") {
        const c = body || {};
        const cfg = {
          locked: !!c.locked,
          teams: Array.from({ length: N }, (_, i) => ({ name: String(c.teams?.[i]?.name || `${i + 1}팀`).slice(0, 30) })),
          judges: Array.from({ length: N }, (_, i) => ({
            name: String(c.judges?.[i]?.name || `선생님 ${i + 1}`).slice(0, 20),
            org: String(c.judges?.[i]?.org || "").slice(0, 30),
            team: Math.min(N, Math.max(1, parseInt(c.judges?.[i]?.team) || i + 1)),
          })),
        };
        await st.setJSON("config", cfg);
        return json({ ok: true });
      }
      if (path === "admin/free" && req.method === "POST") {
        const judge = Number(body.judge);
        if (!okJudge(judge)) return json({ error: "bad request" }, 400);
        await st.delete(`claims/j${judge}`);
        return json({ ok: true });
      }
      if (path === "admin/reset" && req.method === "POST" && body.confirm === "RESET") {
        const { blobs } = await st.list();
        await Promise.all(blobs.filter((b) => b.key !== "config").map((b) => st.delete(b.key)));
        return json({ ok: true });
      }
    }
    return json({ error: "not found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "server error" }, 500);
  }
};

export const config = { path: "/api/*" };
