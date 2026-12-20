// Cloudflare Worker: يستقبل الطلب من الموقع ويبعته لتيليجرام.
// المتغيرات (Settings > Variables and Secrets): BOT_TOKEN (Secret), CHAT_ID (يقبل أكثر من رقم مفصولين بفاصلة), ALLOWED_ORIGIN
export default {
  async fetch(req, env) {
    const allowed = (env.ALLOWED_ORIGIN || "").split(",").map(s => s.trim()).filter(Boolean);
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : (allowed[0] || ""),
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };
    const out = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });

    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "POST") return out({ ok: false }, 405);
    if (!allowed.includes(origin)) return out({ ok: false, error: "forbidden" }, 403);

    let d;
    try { d = await req.json(); } catch { return out({ ok: false, error: "bad json" }, 400); }

    const clip = (v, n) => String(v ?? "").slice(0, n);
    const items = Array.isArray(d.items) ? d.items.slice(0, 30).map(i => "- " + clip(i, 200)) : [];
    if (!items.length || !d.name || !d.place) return out({ ok: false, error: "missing" }, 400);

    const text = [
      "طلب جديد من موقع ECHO",
      ...items,
      "المجموع: " + clip(d.total, 40),
      "الدفع: " + clip(d.pay, 40),
      "الاسم: " + clip(d.name, 80),
      "موقع التوصيل: " + clip(d.place, 200)
    ].join("\n");

    const ids = String(env.CHAT_ID || "").split(",").map(x => x.trim()).filter(Boolean);
    const rs = await Promise.all(ids.map(id => fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: id, text })
    })));
    const r = { ok: rs.some(x => x.ok) };
    return out({ ok: r.ok }, r.ok ? 200 : 502);
  }
};
