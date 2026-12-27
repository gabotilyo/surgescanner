// Cloudflare Worker: checks your price alerts every minute and messages Telegram.
// Needs: secrets TG_TOKEN, TG_CHAT, KEY; KV binding ALERTS; cron "* * * * *"
const MEXC = 'https://api.mexc.com/api/v1/contract';
const CORS = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'x-key,content-type','Access-Control-Allow-Methods':'GET,PATCH,POST,OPTIONS'};
const reply = (data, status = 200) => Response.json(data, {status, headers: CORS});
const load = async env => (await env.ALERTS.get('list', 'json')) || [];

async function getData(path) {
  const r = await fetch(MEXC + path);
  const j = await r.json();
  if (!j.success) throw new Error('MEXC ' + r.status);
  return j.data;
}
async function send(env, text) {
  const r = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
    method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({chat_id: env.TG_CHAT, text})
  });
  return r.ok;
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, {headers: CORS});
    if (!env.KEY || req.headers.get('x-key') !== env.KEY) return reply({error: 'Wrong secret key'}, 401);
    try {
      if (req.method === 'POST') {
        const body = await req.json().catch(() => null);
        if (body && body.id) { // the open app saw the price cross: send now
          const list = await load(env), a = list.find(x => x.id === body.id);
          if (!a || a.hit || a.paused) return reply({ok: true});
          if (!await send(env, `🔔 ${a.name ? a.name + ': ' : ''}${a.s} ${a.up ? 'rose' : 'fell'} to your target ${a.target}. Price: ${+body.price}`))
            return reply({error: 'Telegram refused'}, 502);
          a.hit = true;
          await env.ALERTS.put('list', JSON.stringify(list));
          return reply({ok: true});
        }
        // no id: test the price feed + Telegram
        const t = await getData('/ticker?symbol=BTC_USDT');
        const ok = await send(env, `Test OK. BTC is ${t.lastPrice} on MEXC.`);
        return ok ? reply({ok}) : reply({error: 'Telegram refused: check TG_TOKEN and TG_CHAT'}, 502);
      }
      if (req.method === 'PATCH') { // apply one device's changes, return the shared list
        const {add = [], remove = []} = await req.json();
        let list = await load(env), changed = false;
        const now = Math.floor(Date.now() / 1000);
        const kept = list.filter(a => !remove.includes(a.id));
        if (kept.length !== list.length) { list = kept; changed = true; }
        for (const a of add) {
          if (!/^[^\/?#&]+_USDT$/.test(a.s) || !(a.target > 0) || remove.includes(a.id)) continue;
          const old = list.find(x => x.id === a.id);
          if (old && old.ex === a.ex) continue;
          if (old) old.ex = a.ex;
          else list.push({id: a.id, name: String(a.name || '').slice(0, 30), s: a.s, ex: a.ex, target: +a.target, up: !!a.up, since: now, hit: !!a.hit, paused: !!a.paused});
          changed = true;
        }
        if (list.length > 40) return reply({error: 'Limit of 40 alerts reached. Remove some first.'}, 400);
        if (changed) await env.ALERTS.put('list', JSON.stringify(list));
        return reply(list);
      }
      const q = new URL(req.url).searchParams; // candle history for the golden cross tab
      if (q.get('kline')) {
        const t = k => encodeURIComponent(q.get(k));
        return reply(await getData(`/kline/${t('kline')}?interval=${t('interval')}&start=${t('start')}&end=${t('end')}`));
      }
      return reply(await load(env));
    } catch (e) {
      return reply({error: e.message}, 500);
    }
  },

  // cron runs once a minute; check repeatedly inside that minute
  async scheduled(event, env) {
    const active = (await load(env)).filter(a => !a.hit && !a.paused);
    const symbols = new Set(active.map(a => a.s)).size;
    if (!symbols) return;
    // free plan allows 50 outside requests per run: fewer coins means more frequent checks
    const rounds = Math.max(1, Math.min(6, Math.floor(40 / symbols)));
    const done = new Set(), started = Date.now();
    for (let n = 0; n < rounds; n++) {
      const wait = started + n * (60000 / rounds) - Date.now();
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      await check(env, active.filter(a => !done.has(a.id)), done);
    }
  }
};

async function check(env, active, done) {
  const now = Math.floor(Date.now() / 1000), fired = new Set(), cache = {};
  for (const a of active) {
    try {
      const d = cache[a.s] ||= await getData(`/kline/${encodeURIComponent(a.s)}?interval=Min1&start=${now - 240}&end=${now}`);
      const last = d.close.length - 1;
      // candle highs/lows catch quick wicks; skip candles that began before the alert
      const crossed = d.time.some((t, i) => (t >= a.since || i === last) &&
        (a.up ? +(t >= a.since ? d.high[i] : d.close[i]) >= a.target
              : +(t >= a.since ? d.low[i] : d.close[i]) <= a.target));
      if (crossed && !(await load(env)).find(x => x.id === a.id)?.hit && await send(env, `🔔 ${a.name ? a.name + ': ' : ''}${a.s} ${a.up ? 'rose' : 'fell'} to your target ${a.target}. Latest price: ${d.close[last]} (MEXC)`))
        fired.add(a.id);
    } catch (e) { console.log(a.s, e.message); }
  }
  if (!fired.size) return;
  fired.forEach(id => done.add(id));
  const fresh = await load(env); // re-read so recent edits are kept
  fresh.forEach(a => { if (fired.has(a.id)) a.hit = true; });
  await env.ALERTS.put('list', JSON.stringify(fresh));
}
