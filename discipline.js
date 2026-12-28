// 交易紀律（會員專用）：選股一鍵記錄、追蹤成績、交易日誌（R 倍數）、進場檢查
// 資料存在 Cloudflare D1（/api/disc），每人只看得到自己的；換裝置登入一樣在

const LOCK = (icon, title, text) =>
  `<div class="lock-card pf-lock"><div class="lock-ic big">${icon}</div><h3>${title}</h3><p>${text}</p><div class="gsi-lock"></div></div>`;

function renderPicksPage() {
  return LOCK('🎯', '登入 Google 才能使用追蹤成績', '在選股名單按「＋記錄」，系統自動追蹤 5、10、20 日後的表現，看出哪一種訊號最準。資料只有你自己看得到。') +
    '<div class="dc dc-picks"><p class="empty">載入中…</p></div>';
}
function renderTradesPage() {
  return LOCK('🧭', '登入 Google 才能使用交易日誌', '記錄每一筆進出場、停損和 R 倍數，進場前做 7 題檢查，練出交易紀律。資料只有你自己看得到。') +
    '<div class="dc dc-trades"><p class="empty">載入中…</p></div>';
}

const DISC_CSS = `.dc-tot{font-size:20px}.dc .dc-link{border:0;background:none;padding:0;font:inherit;color:var(--accent);cursor:pointer;text-decoration:underline}.dc .dc-sell{font:inherit;font-size:13px;font-weight:700;padding:4px 12px;margin-right:4px;border-radius:999px;border:0;background:var(--fg);color:var(--bg);cursor:pointer}.dc tr.dc-leg td{font-size:13px;border-top:0}.dc tr.dc-leg td.nm{color:var(--mute);font-weight:400}html.anon .page[data-p="picks"]>:not(.lock-card),html.anon .page[data-p="trades"]>:not(.lock-card){display:none}
.tag.dc-rec{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--mute);font-size:11px;font-weight:700;cursor:pointer;vertical-align:1px;white-space:nowrap}.tag.dc-rec:hover{color:var(--fg);border-color:var(--fg)}.tag.dc-rec.done{color:#16a34a;border-color:#16a34a;background:none;cursor:default}
#dc-modal{position:fixed;inset:0;z-index:1150;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}#dc-modal[hidden]{display:none}@media (min-width:641px){#dc-modal{align-items:center}}
.dc-warn{color:#d0312d;font-weight:700;font-size:13.5px;margin:4px 0}.dc-ok{color:#16a34a;font-size:13.5px}.dc-calc{background:var(--card);border-radius:12px;padding:10px 12px;margin:10px 0;font-size:14px;line-height:1.8}
.dc-ck{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line);font-size:14px;line-height:1.6}.dc-ck input[type=checkbox]{width:20px;height:20px;margin:2px 0 0;flex:none}.dc-ck select,.dc-ck input[type=number]{margin-top:6px}
.dc-set{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;background:var(--card);border-radius:14px;padding:12px 14px;margin:8px 0 12px}.dc-set label{font-size:12.5px;color:var(--mute);display:block}.dc-set input{width:130px;font:inherit;padding:7px 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}.dc-set .dc-lim{font-size:13.5px;line-height:1.7}
.dc input.dc-man{width:72px;font:inherit;font-size:13px;padding:3px 6px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}.dc .dc-yn{font:inherit;font-size:12.5px;padding:3px 10px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--fg);cursor:pointer}.dc .dc-yn.on{background:#16a34a;border-color:#16a34a;color:#fff}`;

function discClient(API) {
  var TYPE_OF = { three: '三率三升', locked: '籌碼', flow: '籌碼', holders: '籌碼', aetf: '籌碼', industry: '族群趨勢', main: '其他', latent: '其他', cup: '其他', vcp: '其他' };
  var SRC_OF = { three: '三率三升', locked: '主力鎖碼', flow: '三大法人', holders: '千張大戶', aetf: '主動ETF', industry: '產業趨勢', main: '一K站三線', latent: '潛伏股', cup: '杯柄型態', vcp: 'VCP收斂' };
  var TTYPES = ['核心', '交易', '試單', '題材短打'], SOURCES = ['飆股情報局', '自己研究', '新聞題材', '別人推薦'], SIGS = ['三率三升', '籌碼', '族群趨勢', '其他'];
  var items = [], loaded = false, SJ = null, HIST = {};
  var DEF = { assets: 267790, riskPct: 0.5 };
  function token() { try { return localStorage.getItem('shoupan_token'); } catch (e) { return null; } }
  function api(path, body) {
    var h = { 'Content-Type': 'application/json' }; if (token()) h.Authorization = 'Bearer ' + token();
    return fetch(API + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined }).then(function (r) { return r.json(); });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(v, d) { return v == null || !isFinite(v) ? '-' : Number(v).toLocaleString('zh-TW', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function pct(v) { return v == null || !isFinite(v) ? '-' : '<span class="' + (v >= 0 ? 'up' : 'dn') + '">' + (v >= 0 ? '+' : '') + v.toFixed(2) + '%</span>'; }
  function rr(v) { return v == null || !isFinite(v) ? '-' : '<span class="' + (v >= 0 ? 'up' : 'dn') + '">' + (v >= 0 ? '+' : '') + v.toFixed(2) + 'R</span>'; }
  function pn(v) { return v == null || !isFinite(v) ? '-' : '<span class="' + (v >= 0 ? 'up' : 'dn') + '">' + (v >= 0 ? '+' : '') + fmt(v) + '</span>'; }
  function md(d) { return d ? +d.slice(4, 6) + '/' + +d.slice(6) : '-'; }
  function iso(d) { return d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6); }
  function today() { return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10); }
  function picks() { return items.filter(function (x) { return x.kind === 'pick'; }); }
  function trades() { return items.filter(function (x) { return x.kind === 'trade'; }); }
  function settings() { var s = items.filter(function (x) { return x.kind === 'settings'; })[0], d = s ? s.data : DEF, live = window.__jnTotal; // 預設跟「我的日誌」的總資產連動；選了自己填（manual）或還沒記帳，才用填的數字
    return { assets: live && !d.manual ? live.total : d.assets, riskPct: d.riskPct, manual: !!d.manual, auto: !!(live && !d.manual), own: d.assets }; }
  function stocks() { if (SJ) return Promise.resolve(SJ); return fetch('/TW-STOCK-/stocks.json?_=' + Date.now()).then(function (r) { return r.json(); }).then(function (j) { SJ = j; return j; }); }
  function load() {
    if (!token()) return Promise.resolve();
    return api('/api/disc').then(function (j) { if (j.items) { items = j.items; loaded = true; } markAll(); render(); });
  }
  var modal = document.createElement('div'); modal.id = 'dc-modal'; modal.hidden = true; document.body.appendChild(modal);
  modal.addEventListener('click', function (e) { if (e.target === modal) modal.hidden = true; });
  function open(html) { modal.innerHTML = '<form class="jn-form" onsubmit="return false">' + html + '</form>'; modal.hidden = false; return modal.querySelector('form'); }

  // ---- 功能1：選股名單每一檔旁邊加「＋記錄」 ----
  function recorded(date, code) { return picks().some(function (x) { return x.data.date === date && x.data.code === code; }); }
  function markAll() {
    var date = SJ && SJ.date;
    Object.keys(TYPE_OF).forEach(function (pg) {
      var page = document.querySelector('.page[data-p="' + pg + '"]'); if (!page) return;
      page.querySelectorAll('table tbody tr').forEach(function (tr) {
        var a = tr.querySelector('a[href*="tw.stock.yahoo.com/quote/"]'); if (!a) return;
        var m = a.getAttribute('href').match(/quote[/]([0-9A-Z]+)(?:[.]TWO?)?(?:[/?#]|$)/); // 主動ETF 的連結沒有 .TW
        if (!m) return;
        var b = tr.querySelector('.dc-rec');
        if (!b) { b = document.createElement('span'); b.className = 'tag dc-rec'; b.dataset.code = m[1]; b.dataset.pg = pg; (a.closest('td') || a.parentNode).appendChild(b); }
        var done = !!(date && recorded(date, m[1])), txt = done ? '✓ 已記錄' : '＋記錄';
        if (b.classList.contains('done') !== done) b.classList.toggle('done', done);
        if (b.textContent !== txt) b.textContent = txt; // 沒變就不動，避免觸發 MutationObserver 一直重跑
      });
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.dc-rec'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.classList.contains('done')) return;
    if (!token()) { alert('登入 Google 才能記錄選股（到「個人檔案」登入）'); return; }
    stocks().then(function (sj) {
      var c = b.dataset.code, s = sj.list[c];
      if (!s || s.c == null) return alert('找不到這檔的收盤價');
      b.textContent = '記錄中…';
      var data = { date: sj.date, code: c, name: s.n, m: s.m ? 1 : 0, type: TYPE_OF[b.dataset.pg], src: SRC_OF[b.dataset.pg], close: s.c, entered: false };
      api('/api/disc/save', { kind: 'pick', data: data }).then(function (j) {
        if (j.error && !j.id) { b.textContent = '＋記錄'; return alert(j.error); }
        if (j.ok) items.push({ id: j.id, kind: 'pick', data: data });
        markAll(); render();
      });
    });
  }, true);

  // ---- 功能2：追蹤成績 ----
  function hist(p) {
    var key = p.code; if (HIST[key]) return HIST[key];
    var from = iso(p.date), s1 = p.code + (p.m ? '.TWO' : '.TW'), s2 = p.code + (p.m ? '.TW' : '.TWO');
    var get = function (s) { return fetch(API + '/api/history?s=' + encodeURIComponent(s) + '&from=' + from).then(function (r) { return r.json(); }).then(function (j) { return j.data || []; }).catch(function () { return []; }); };
    HIST[key] = get(s1).then(function (d) { return d.length ? d : get(s2); });
    return HIST[key];
  }
  var AUTO = {}; // id → {p5,p10,p20}
  function fillAuto() {
    var ps = picks(), need = ps.filter(function (x) { return !AUTO[x.id]; });
    if (!need.length) return;
    // 同一檔用最早的日期抓一次就夠
    var earliest = {}; need.forEach(function (x) { if (!earliest[x.data.code] || x.data.date < earliest[x.data.code].date) earliest[x.data.code] = x.data; });
    Promise.all(Object.keys(earliest).map(function (c) { return hist(earliest[c]).then(function (h) { return [c, h]; }); })).then(function (res) {
      var H = {}; res.forEach(function (r) { H[r[0]] = r[1]; });
      need.forEach(function (x) {
        var h = H[x.data.code] || [], d = iso(x.data.date), i = 0;
        while (i < h.length && h[i].date < d) i++;
        var at = function (n) { return h[i + n] ? +(+h[i + n].close).toFixed(2) : null; };
        AUTO[x.id] = i < h.length ? { p5: at(5), p10: at(10), p20: at(20) } : {};
      });
      render();
    });
  }
  function priceOf(x, n) { var a = AUTO[x.id] || {}; return a['p' + n] != null ? { v: a['p' + n], auto: true } : x.data['p' + n] != null ? { v: x.data['p' + n], auto: false } : { v: null }; }
  function ret(x, n) { var p = priceOf(x, n).v; return p == null ? null : (p / x.data.close - 1) * 100; }
  function statBlock(list) {
    var r10 = list.map(function (x) { return ret(x, 10); }).filter(function (v) { return v != null; });
    var r20 = list.map(function (x) { return ret(x, 20); }).filter(function (v) { return v != null; });
    var avg = function (a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : null; };
    return { n: list.length, n10: r10.length, up10: r10.length ? r10.filter(function (v) { return v > 0; }).length / r10.length * 100 : null, avg10: avg(r10), avg20: avg(r20), n20: r20.length };
  }
  function renderPicks() {
    var box = document.querySelector('.dc-picks'); if (!box) return;
    if (!loaded) { box.innerHTML = '<p class="empty">載入中…</p>'; return; }
    var ps = picks().slice().sort(function (a, b) { return a.data.date > b.data.date ? -1 : a.data.date < b.data.date ? 1 : b.id - a.id; });
    var st = statBlock(ps);
    var h = '<h2>🎯 追蹤成績 <span class="count">在選股名單按「＋記錄」就會出現在這裡</span></h2>' +
      '<div class="jn-cards"><div><b>' + st.n + ' 檔</b><span>已記錄</span></div><div><b>' + (st.up10 == null ? '-' : st.up10.toFixed(0) + '%') + '</b><span>10 日後上漲比例</span><small>' + st.n10 + ' 檔已滿 10 日</small></div><div><b>' + pct(st.avg10) + '</b><span>10 日平均報酬</span></div><div><b>' + pct(st.avg20) + '</b><span>20 日平均報酬</span><small>' + st.n20 + ' 檔已滿 20 日</small></div></div>';
    var groups = SIGS.map(function (t) { return [t, statBlock(ps.filter(function (x) { return x.data.type === t; }))]; }).filter(function (g) { return g[1].n; });
    var srcs = {}; ps.forEach(function (x) { (srcs[x.data.src] = srcs[x.data.src] || []).push(x); });
    if (groups.length) {
      h += '<h3>依訊號類型 <span class="count">看哪一種訊號最準</span></h3><div class="scroll"><table class="compact"><thead><tr><th>訊號類型</th><th>檔數</th><th>10 日上漲比例</th><th>10 日平均</th><th>20 日平均</th></tr></thead><tbody>' +
        groups.map(function (g) { var s = g[1]; return '<tr><td>' + g[0] + '</td><td>' + s.n + '</td><td>' + (s.up10 == null ? '-' : s.up10.toFixed(0) + '%（' + s.n10 + '）') + '</td><td>' + pct(s.avg10) + '</td><td>' + pct(s.avg20) + '</td></tr>'; }).join('') +
        '</tbody></table></div><details><summary>依名單細分（一K站三線、杯柄…）</summary><div class="scroll"><table class="compact"><thead><tr><th>名單</th><th>檔數</th><th>10 日上漲比例</th><th>10 日平均</th><th>20 日平均</th></tr></thead><tbody>' +
        Object.keys(srcs).map(function (k) { var s = statBlock(srcs[k]); return '<tr><td>' + esc(k) + '</td><td>' + s.n + '</td><td>' + (s.up10 == null ? '-' : s.up10.toFixed(0) + '%') + '</td><td>' + pct(s.avg10) + '</td><td>' + pct(s.avg20) + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
    }
    h += '<div class="jn-acts"><button type="button" data-dc="csv-picks">⬇️ 匯出 CSV</button></div>';
    var cell = function (x, n) {
      var p = priceOf(x, n);
      if (p.auto) return '<td>' + fmt(p.v, 2) + '</td>';
      return '<td><input class="dc-man" data-id="' + x.id + '" data-n="' + n + '" inputmode="decimal" placeholder="' + (AUTO[x.id] ? '未到' : '…') + '" value="' + (p.v == null ? '' : p.v) + '"></td>';
    };
    h += ps.length ? '<div class="scroll"><table class="compact"><thead><tr><th></th><th>選出日期</th><th>股票</th><th>訊號類型</th><th>選出日收盤</th><th>5日後</th><th>10日後</th><th>20日後</th><th>5日</th><th>10日</th><th>20日</th><th>有進場</th></tr></thead><tbody>' +
      ps.map(function (x) { var d = x.data; return '<tr><td><button class="jn-del" data-dc-del="' + x.id + '">刪除</button></td><td>' + md(d.date) + '</td><td class="nm">' + esc(d.code) + ' ' + esc(d.name) + '</td><td>' + esc(d.type) + '<div class="sub">' + esc(d.src || '') + '</div></td><td>' + fmt(d.close, 2) + '</td>' + cell(x, 5) + cell(x, 10) + cell(x, 20) + '<td>' + pct(ret(x, 5)) + '</td><td>' + pct(ret(x, 10)) + '</td><td>' + pct(ret(x, 20)) + '</td><td><button type="button" class="dc-yn' + (d.entered ? ' on' : '') + '" data-dc-yn="' + x.id + '">' + (d.entered ? '是' : '否') + '</button></td></tr>'; }).join('') +
      '</tbody></table></div><p class="jn-hint">5、10、20 日後收盤會自動帶入（從選出日算第 N 個交易日）；抓不到的可以自己輸入，輸入完會自動儲存。「有進場」點一下切換。</p>' : '<p class="empty">還沒有記錄。到「選股」各名單，在股票名稱旁按「＋記錄」。</p>';
    box.innerHTML = h;
    fillAuto();
  }

  // ---- 功能3、4：交易日誌、設定、進場檢查 ----
  // 一筆買進可以分好幾次賣，每次賣出存在 d.exits；舊格式（exit、exitDate…）讀的時候轉成一次賣出
  function legs(d) {
    if (d.exits) return d.exits;
    if (d.exit == null || d.exit === '' || !isFinite(d.exit)) return [];
    return [{ date: d.exitDate || '', price: d.exit, qty: d.qty, followed: d.followed || '', review: d.review || '' }];
  }
  function calcT(d) {
    var risk = d.entry != null && d.stop != null ? d.entry - d.stop : null, L = legs(d);
    var oneR = risk != null && d.qty ? risk * d.qty : null;
    var target = risk != null ? d.entry + 3 * risk : null;
    var sold = L.reduce(function (t, l) { return t + l.qty; }, 0), left = Math.max(0, +((d.qty || 0) - sold).toFixed(6));
    var pnl = L.length ? L.reduce(function (t, l) { return t + (l.price - d.entry) * l.qty; }, 0) : null;
    return { oneR: oneR, target: target, sold: sold, left: left, pnl: pnl, R: L.length && risk ? pnl / (risk * sold) : null, done: L.length > 0 && left <= 0, stopPct: risk != null && d.entry ? risk / d.entry * 100 : null, pos: d.entry && d.qty ? d.entry * d.qty : null };
  }
  function legR(d, l) { return d.entry != null && d.stop != null && d.entry > d.stop ? (l.price - d.entry) / (d.entry - d.stop) : null; }
  function sd(v) { return v ? v.slice(5).replace('-', '/') : '-'; }
  function warns(d) {
    var s = settings(), c = calcT(d), w = [], cap = s.assets * s.riskPct / 100;
    if (d.ttype === '核心') { if (d.stop != null && c.oneR != null && c.oneR <= 0) w.push('停損價要低於進場價'); return w; }
    if (d.stop == null && d.entry != null) w.push('沒有設停損價');
    if (c.oneR != null && c.oneR > cap) w.push('1R 金額 $' + fmt(c.oneR) + ' 超過 1R 上限 $' + fmt(cap));
    if (c.stopPct != null && c.stopPct > 8) w.push('停損距離 ' + c.stopPct.toFixed(1) + '%，超過 8%');
    if (c.pos != null && c.pos > s.assets * 0.1) w.push('部位金額 $' + fmt(c.pos) + ' 超過單一新倉上限 $' + fmt(s.assets * 0.1));
    if (c.oneR != null && c.oneR <= 0) w.push('停損價要低於進場價');
    return w;
  }
  function renderTrades() {
    var box = document.querySelector('.dc-trades'); if (!box) return;
    if (!loaded) { box.innerHTML = '<p class="empty">載入中…</p>'; return; }
    var s = settings(), ts = trades().slice().sort(function (a, b) { return (a.data.entryDate || '') > (b.data.entryDate || '') ? -1 : 1; });
    var ex = []; // 每賣出一次算一筆
    ts.forEach(function (x) { legs(x.data).forEach(function (l) { ex.push({ d: { source: x.data.source, followed: l.followed }, c: { pnl: (l.price - x.data.entry) * l.qty, R: legR(x.data, l) } }); }); });
    var Rs = ex.map(function (x) { return x.c.R; }).filter(function (v) { return v != null; });
    var avg = function (a) { return a.length ? a.reduce(function (t, v) { return t + v; }, 0) / a.length : null; };
    var wins = Rs.filter(function (v) { return v > 0; }), loss = Rs.filter(function (v) { return v <= 0; }), winN = ex.filter(function (x) { return x.c.pnl > 0; }).length;
    var aw = avg(wins), al = avg(loss), fol = ex.filter(function (x) { return x.d.followed === '是' || x.d.followed === '否'; });
    var bySrc = function (src) { return avg(ex.filter(function (x) { return x.d.source === src && x.c.R != null; }).map(function (x) { return x.c.R; })); };
    var h = '<h2>🧭 交易日誌 <span class="count">每一筆都算 R 倍數，看出自己的期望值</span></h2>' +
      '<div class="dc-set">' + (s.auto
        ? '<div><label>總資產（跟我的日誌連動）</label><b class="dc-tot">$' + fmt(s.assets) + '</b><div class="sub">現金 $' + fmt(window.__jnTotal.cash) + ' ＋ 股票 $' + fmt(window.__jnTotal.mv) + '　<button type="button" class="dc-link" data-dc="as-manual">改成自己填</button></div></div>'
        : '<div><label>總資產</label><input data-set="assets" inputmode="decimal" value="' + s.assets + '">' + (window.__jnTotal ? '<div class="sub"><button type="button" class="dc-link" data-dc="as-auto">跟我的日誌連動</button></div>' : '') + '</div>') +
      '<div><label>每筆風險 %</label><input data-set="riskPct" inputmode="decimal" value="' + s.riskPct + '"></div>' +
      '<div class="dc-lim">1R 上限：<b>$' + fmt(s.assets * s.riskPct / 100) + '</b><br>單一新倉上限：<b>$' + fmt(s.assets * 0.1) + '</b></div><button type="button" class="push-enable push-small" data-dc="save-set">儲存設定</button></div>' +
      '<div class="jn-acts"><button type="button" class="main" data-dc="new-trade">＋ 新增交易</button><button type="button" data-dc="csv-trades">⬇️ 匯出 CSV</button></div>' +
      '<div class="jn-cards"><div><b>' + ex.length + ' 筆</b><span>已出場</span></div><div><b>' + (ex.length ? Math.round(winN / ex.length * 100) + '%' : '-') + '</b><span>勝率</span></div><div><b>' + rr(aw) + '</b><span>平均獲利</span></div><div><b>' + rr(al) + '</b><span>平均虧損</span></div>' +
      '<div><b>' + (aw != null && al ? (aw / Math.abs(al)).toFixed(2) : '-') + '</b><span>盈虧比</span></div><div><b>' + rr(avg(Rs)) + '</b><span>期望值（平均 R）</span></div><div><b>' + pn(ex.reduce(function (t, x) { return t + (x.c.pnl || 0); }, 0)) + '</b><span>已實現損益合計</span></div>' +
      '<div><b>' + (fol.length ? Math.round(fol.filter(function (x) { return x.d.followed === '是'; }).length / fol.length * 100) + '%' : '-') + '</b><span>照規則執行比例</span></div>' +
      '<div><b>' + rr(bySrc('飆股情報局')) + '</b><span>飆股情報局訊號 平均 R</span></div><div><b>' + rr(bySrc('自己研究')) + '</b><span>自己研究 平均 R</span></div></div>';
    h += ts.length ? '<div class="scroll"><table class="compact"><thead><tr><th></th><th>日期</th><th>股票</th><th>類型</th><th>價格</th><th>股數</th><th>損益</th><th>R倍數</th><th>停損</th><th>1R</th><th>3R目標</th><th>訊號來源</th><th>照規則</th></tr></thead><tbody>' +
      ts.map(function (x) {
        var d = x.data, c = calcT(d), w = c.done ? [] : warns(d), L = legs(d);
        var st = c.done ? '已全部賣出' : L.length ? '剩 <b>' + fmt(c.left) + '</b> 股' : '持有中';
        return '<tr><td class="jn-ops">' + (c.left > 0 ? '<button class="dc-sell" data-dc-sell="' + x.id + '">賣出</button>' : '') + '<button class="jn-edit" data-dc-edit="' + x.id + '">✏️</button><button class="jn-del" data-dc-del="' + x.id + '">刪除</button></td><td>' + esc(sd(d.entryDate)) + '</td><td class="nm">' + esc(d.code) + ' ' + esc(d.name || '') + '<div class="sub">' + st + '</div>' + (w.length ? '<div class="dc-warn" title="' + esc(w.join('；')) + '">⚠️ ' + w.length + ' 項警告</div>' : '') + '</td><td>' + esc(d.ttype) + '</td><td>' + fmt(d.entry, 2) + '</td><td>' + fmt(d.qty) + '</td><td>' + pn(c.pnl) + '</td><td>' + rr(c.R) + '</td><td>' + fmt(d.stop, 2) + '</td><td>' + fmt(c.oneR) + '</td><td>' + fmt(c.target, 2) + '</td><td>' + esc(d.source || '') + (d.sigType ? '<div class="sub">' + esc(d.sigType) + '</div>' : '') + '</td><td></td></tr>' +
          L.map(function (l, i) {
            return '<tr class="dc-leg"><td class="jn-ops"><button class="jn-edit" data-dc-leg="' + x.id + ':' + i + '">✏️</button><button class="jn-del" data-dc-legdel="' + x.id + ':' + i + '">刪除</button></td><td>' + esc(sd(l.date)) + '</td><td class="nm">└ 第 ' + (i + 1) + ' 次賣出</td><td></td><td>' + fmt(l.price, 2) + '</td><td>−' + fmt(l.qty) + '</td><td>' + pn((l.price - d.entry) * l.qty) + '</td><td>' + rr(legR(d, l)) + '</td><td colspan="4" class="jn-note">' + (l.review ? '📝 ' + esc(l.review) : '') + '</td><td>' + esc(l.followed || '-') + '</td></tr>';
          }).join('');
      }).join('') +
      '</tbody></table></div>' : '<p class="empty">還沒有交易，按「＋ 新增交易」。</p>';
    h += '<p class="jn-hint">要分批賣就每次按「賣出」，每次各記各的，統計也是每賣一次算一筆。沒設停損的（例如核心部位）不算 R 倍數，損益照算。1R ＝（進場價 − 停損價）× 股數；3R 目標價 ＝ 進場價 ＋ 3 ×（進場價 − 停損價）；R 倍數 ＝ 損益 ÷ 1R。未含手續費和稅。</p>';
    box.innerHTML = h;
  }
  function render() { renderPicks(); renderTrades(); }

  function tradeForm(x) {
    var d = x ? JSON.parse(JSON.stringify(x.data)) : { entryDate: today(), ttype: '交易', source: '飆股情報局', sigType: '' };
    var opt = function (list, v) { return list.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>'; }).join(''); };
    var f = open('<h3>' + (x ? '編輯交易' : '＋ 新增交易') + '</h3>' +
      '<h4>進場</h4><div class="jn-row"><div><label>日期</label><input type="date" name="entryDate" value="' + esc(d.entryDate || '') + '"></div><div><label>類型</label><select name="ttype">' + opt(TTYPES, d.ttype) + '</select></div></div>' +
      '<div class="jn-row"><div><label>股票代號</label><input name="code" value="' + esc(d.code || '') + '" placeholder="例如 6257"></div><div><label>名稱</label><input name="name" value="' + esc(d.name || '') + '"></div></div>' +
      '<div class="jn-row"><div><label>進場價</label><input name="entry" inputmode="decimal" value="' + (d.entry != null ? d.entry : '') + '"></div><div><label>股數</label><input name="qty" inputmode="decimal" value="' + (d.qty != null ? d.qty : '') + '"></div></div>' +
      '<div class="jn-row"><div><label>停損價（核心部位可不填）</label><input name="stop" inputmode="decimal" value="' + (d.stop != null ? d.stop : '') + '"></div><div><label>訊號來源</label><select name="source">' + opt(SOURCES, d.source) + '</select></div></div>' +
      '<label>情報局訊號類型（可不選）</label><select name="sigType"><option value="">—</option>' + opt(SIGS, d.sigType) + '</select>' +
      '<label>進場理由</label><textarea name="reason" maxlength="500">' + esc(d.reason || '') + '</textarea><div class="dc-calc"></div>' +
      '<div class="jn-btns"><button type="button" data-a="close">取消</button><button type="button" class="main" data-a="next">' + (x ? '儲存' : '下一步：進場檢查 →') + '</button></div><div class="jn-err"></div>');
    var num = function (k) { var v = parseFloat(f[k].value); return isFinite(v) ? v : null; };
    function read() {
      return { entryDate: f.entryDate.value, ttype: f.ttype.value, code: f.code.value.trim().toUpperCase(), name: f.name.value.trim(), entry: num('entry'), qty: num('qty'), stop: num('stop'), source: f.source.value, sigType: f.sigType.value, reason: f.reason.value, exits: legs(d), check: d.check || null };
    }
    function calc() {
      var v = read(), c = calcT(v), w = warns(v), s = settings();
      f.querySelector('.dc-calc').innerHTML = (c.oneR != null ? '1R 金額：<b>$' + fmt(c.oneR) + '</b>（上限 $' + fmt(s.assets * s.riskPct / 100) + '）<br>3R 目標價：<b>' + fmt(c.target, 2) + '</b>　停損距離 ' + (c.stopPct != null ? c.stopPct.toFixed(1) + '%' : '-') + '　部位 $' + fmt(c.pos) : (v.ttype === '核心' ? '核心部位：不設停損也可以，R 倍數不計算，損益照算' : '填停損價會自動算 1R 和 3R 目標價（可不填）')) +
        w.map(function (t) { return '<div class="dc-warn">⚠️ ' + esc(t) + '</div>'; }).join('');
    }
    f.addEventListener('input', calc);
    f.code.addEventListener('change', function () { stocks().then(function (sj) { var s = sj.list[f.code.value.trim().toUpperCase()]; if (s && !f.name.value) { f.name.value = s.n; } }); });
    f.addEventListener('click', function (ev) {
      var a = ev.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'close') { modal.hidden = true; return; }
      if (a.dataset.a === 'next') {
        var v = read(), err = f.querySelector('.jn-err');
        if (!v.code || v.entry == null || !v.qty) return (err.textContent = '請填股票、進場價、股數');
        if (v.stop != null && v.stop >= v.entry) return (err.textContent = '停損價要低於進場價（不設停損就空著）');
        if (v.qty < calcT(v).sold) return (err.textContent = '已經賣掉 ' + fmt(calcT(v).sold) + ' 股，買進股數不能比這個少');
        if (x || v.ttype === '核心') return saveTrade(x ? x.id : null, v);
        checklist(v);
      }
    });
    calc();
  }
  function checklist(v) {
    var s = settings(), c = calcT(v), cap = s.assets * s.riskPct / 100, open0 = trades().filter(function (x) { return !calcT(x.data).done; }).length;
    var f = open('<h3>✅ 進場前 7 題檢查</h3><p class="jn-hint">給自己的提醒，勾不勾都可以存檔。</p>' +
      '<label class="dc-ck"><input type="checkbox" data-k="1"><span>1. 這筆是<b>' + esc(v.ttype) + '</b>（核心還是交易）？確認類型沒選錯</span></label>' +
      '<div class="dc-ck"><span>2. 符合哪一條進場規則？<br><select data-k="2"><option value="">請選擇</option><option>拉回 5 日線</option><option>拉回 10 日線</option><option>量縮</option><option>突破樞紐點</option><option>破年線逢低加碼</option><option>其他</option></select></span></div>' +
      (v.stop == null ? '<label class="dc-ck"><input type="checkbox" data-k="3"><span>3. 這筆沒設停損，確定嗎？</span></label>' : '<label class="dc-ck"><input type="checkbox" data-k="3"><span>3. 停損價 <b>' + fmt(v.stop, 2) + '</b>，虧損金額 <b>$' + fmt(c.oneR) + '</b>，1R 上限 $' + fmt(cap) + '　' + (c.oneR <= cap ? '<span class="dc-ok">✔ 在上限內</span>' : '<span class="dc-warn">超過上限</span>') + '</span></label>') +
      '<label class="dc-ck"><input type="checkbox" data-k="4"><span>4. 盈虧比至少 1:3？' + (c.target != null ? '3R 目標價 <b>' + fmt(c.target, 2) + '</b>，確定有這個空間' : '') + '</span></label>' +
      '<div class="dc-ck"><span>5. 大盤現在是？<br><select data-k="5"><option value="">請選擇</option><option>修正中</option><option>追蹤日之後</option></select><span class="dc-m5"></span></span></div>' +
      '<div class="dc-ck"><span>6. 買完後持股會變成幾檔？（日誌裡持有中 ' + open0 + ' 筆）<br><input type="number" data-k="6" min="1" value="' + (open0 + 1) + '" style="width:90px"></span></div>' +
      '<label class="dc-ck"><input type="checkbox" data-k="7"><span>7. 停損條件單掛好了嗎？</span></label>' +
      warns(v).map(function (t) { return '<div class="dc-warn">⚠️ ' + esc(t) + '</div>'; }).join('') +
      '<div class="jn-btns"><button type="button" data-a="back">← 回去修改</button><button type="button" class="main" data-a="save">存檔</button></div><div class="jn-err"></div>');
    var q = function (k) { return f.querySelector('[data-k="' + k + '"]'); };
    function check() {
      var mkt = q(5).value, bad5 = mkt === '修正中' && v.ttype !== '試單';
      f.querySelector('.dc-m5').innerHTML = bad5 ? '<div class="dc-warn">提醒：大盤修正中，部位要不要小一點？</div>' : '';
    }
    f.addEventListener('input', check); f.addEventListener('change', check);
    f.addEventListener('click', function (ev) {
      var a = ev.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'back') { tradeForm({ data: v }); var ff = modal.querySelector('form'); ff.querySelector('[data-a="next"]').textContent = '下一步：進場檢查 →'; return; }
      if (a.dataset.a === 'save') { v.check = { type: v.ttype, rule: q(2).value, market: q(5).value, holdings: +q(6).value, at: today() }; saveTrade(null, v); }
    });
  }
  var saving = false;
  function saveTrade(id, v) {
    if (saving) return; saving = true;
    api('/api/disc/save', { id: id || undefined, kind: 'trade', data: v }).then(function (j) {
      if (j.error) throw new Error(j.error);
      if (id) items.forEach(function (x) { if (x.id === id) x.data = v; }); else items.push({ id: j.id, kind: 'trade', data: v });
      saving = false; modal.hidden = true; render();
    }).catch(function (err) {
      saving = false;
      var e = modal.querySelector('.jn-err'); if (!modal.hidden && e) e.textContent = err.message || '儲存失敗，請再試一次'; else alert(err.message || '儲存失敗，請再試一次');
    });
  }
  // 換掉這筆交易的賣出清單（順便把舊格式轉成新格式）
  function withLegs(d, L) {
    var v = JSON.parse(JSON.stringify(d));
    ['exit', 'exitDate', 'exitQty', 'followed', 'review'].forEach(function (k) { delete v[k]; });
    v.exits = L.slice().sort(function (a, b) { return (a.date || '') < (b.date || '') ? -1 : (a.date || '') > (b.date || '') ? 1 : 0; });
    return v;
  }
  // 記一次賣出；i 有給就是修改第 i 次
  function sellForm(x, i) {
    var d = x.data, L = legs(d), edit = i != null, l = edit ? L[i] : { date: today(), price: null, qty: null, followed: '', review: '' };
    var max = +(calcT(d).left + (edit ? l.qty : 0)).toFixed(6);
    var f = open('<h3>' + (edit ? '修改第 ' + (i + 1) + ' 次賣出' : '賣出') + ' ' + esc(d.code) + ' ' + esc(d.name || '') + '</h3><p class="jn-hint">' + sd(d.entryDate) + ' 買 ' + fmt(d.qty) + ' 股 @ ' + fmt(d.entry, 2) + '，' + (edit ? '這次最多可以填 ' : '現在還有 ') + '<b>' + fmt(max) + '</b> 股</p>' +
      '<label>這次賣幾股</label><input name="qty" inputmode="decimal" value="' + (l.qty != null ? l.qty : '') + '"><div class="jn-quick"><button type="button" data-f="3">1/3</button><button type="button" data-f="2">一半</button><button type="button" data-f="1">全部</button></div>' +
      '<div class="jn-row"><div><label>賣出價</label><input name="price" inputmode="decimal" value="' + (l.price != null ? l.price : '') + '"></div><div><label>日期</label><input type="date" name="date" value="' + esc(l.date || '') + '"></div></div>' +
      '<label>有沒有照規則</label><select name="followed">' + ['', '是', '否'].map(function (o) { return '<option value="' + o + '"' + (o === (l.followed || '') ? ' selected' : '') + '>' + (o || '—') + '</option>'; }).join('') + '</select>' +
      '<label>檢討（可不填）</label><textarea name="review" maxlength="500">' + esc(l.review || '') + '</textarea><div class="dc-calc"></div>' +
      '<div class="jn-btns"><button type="button" data-a="close">取消</button><button type="button" class="main" data-a="ok">儲存</button></div><div class="jn-err"></div>');
    function read() { return { date: f.date.value, price: parseFloat(f.price.value), qty: parseFloat(f.qty.value), followed: f.followed.value, review: f.review.value }; }
    function calc() {
      var v = read();
      f.querySelector('.dc-calc').innerHTML = v.price > 0 && v.qty > 0 ? '這次損益：<b>' + pn((v.price - d.entry) * v.qty) + '</b>（' + pct((v.price / d.entry - 1) * 100) + '）' + (legR(d, v) != null ? '　' + rr(legR(d, v)) : '') + '<br>' + (v.qty > max ? '<span class="dc-warn">超過剩下的 ' + fmt(max) + ' 股</span>' : v.qty === max ? '全部賣光' : '賣完還剩 <b>' + fmt(max - v.qty) + '</b> 股') : '填股數和賣出價，會自動算損益';
    }
    f.addEventListener('input', calc);
    f.addEventListener('click', function (ev) {
      var q = ev.target.closest('[data-f]'); if (q) { f.qty.value = q.dataset.f === '1' ? max : Math.max(1, Math.round(max / q.dataset.f)); calc(); return; }
      var a = ev.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'close') { modal.hidden = true; return; }
      var v = read(), err = f.querySelector('.jn-err');
      if (!(v.qty > 0) || !(v.price > 0)) return (err.textContent = '請填股數和賣出價');
      if (v.qty > max) return (err.textContent = '最多只能賣 ' + fmt(max) + ' 股');
      var N = L.slice(); if (edit) N[i] = v; else N.push(v);
      saveTrade(x.id, withLegs(d, N));
    });
    calc();
    // 新的賣出先帶入現價，可以自己改
    if (!edit) {
      var tw = /^[0-9]/.test(d.code);
      fetch(API + '/api/quote?s=' + encodeURIComponent(tw ? d.code + '.TW,' + d.code + '.TWO' : d.code)).then(function (r) { return r.json(); }).then(function (j) {
        var q = j.quotes || {}, p = tw ? q[d.code + '.TW'] || q[d.code + '.TWO'] : q[d.code];
        if (p && p.price && !f.price.value) { f.price.value = p.price; calc(); }
      }).catch(function () {});
    }
  }

  // ---- 功能5：匯出 CSV ----
  function csv(name, rows) {
    var t = '﻿' + rows.map(function (r) { return r.map(function (c) { c = c == null ? '' : String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = name + '_' + today() + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  }
  function csvPicks() {
    var r = [['選出日期', '代號', '名稱', '訊號類型', '名單', '選出日收盤', '5日後收盤', '10日後收盤', '20日後收盤', '5日報酬%', '10日報酬%', '20日報酬%', '有進場']];
    picks().forEach(function (x) { var d = x.data, f2 = function (v) { return v == null ? '' : v.toFixed(2); }; r.push([iso(d.date), d.code, d.name, d.type, d.src, d.close, priceOf(x, 5).v, priceOf(x, 10).v, priceOf(x, 20).v, f2(ret(x, 5)), f2(ret(x, 10)), f2(ret(x, 20)), d.entered ? '是' : '否']); });
    csv('追蹤成績', r);
  }
  function csvTrades() {
    var r = [['進場日期', '代號', '名稱', '類型', '進場價', '股數', '停損價', '1R金額', '3R目標價', '訊號來源', '情報局訊號類型', '進場理由', '出場日期', '出場價', '損益', 'R倍數', '照規則', '檢討']];
    trades().forEach(function (x) {
      var d = x.data, c = calcT(d), L = legs(d).map(function (l) { return l; });
      if (c.left > 0) L.push({ qty: c.left });
      L.forEach(function (l) {
        var out = l.price != null, R = out ? legR(d, l) : null;
        r.push([d.entryDate, d.code, d.name, d.ttype, d.entry, l.qty, d.stop, c.oneR == null ? '' : (c.oneR * l.qty / d.qty).toFixed(0), c.target == null ? '' : c.target.toFixed(2), d.source, d.sigType, d.reason, l.date, l.price, out ? ((l.price - d.entry) * l.qty).toFixed(0) : '', R == null ? '' : R.toFixed(2), l.followed, l.review]);
      });
    });
    csv('交易日誌', r);
  }

  // ---- 事件 ----
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-dc],[data-dc-del],[data-dc-edit],[data-dc-yn],[data-dc-sell],[data-dc-leg],[data-dc-legdel]'); if (!t || !t.closest('.dc')) return;
    if (t.dataset.dc === 'new-trade') tradeForm();
    if (t.dataset.dc === 'csv-picks') csvPicks();
    if (t.dataset.dc === 'csv-trades') csvTrades();
    if (t.dataset.dc === 'save-set' || t.dataset.dc === 'as-manual' || t.dataset.dc === 'as-auto') {
      var box = t.closest('.dc-set'), cur = settings(), ain = box.querySelector('[data-set="assets"]'), p = parseFloat(box.querySelector('[data-set="riskPct"]').value);
      var a = t.dataset.dc === 'as-manual' ? cur.assets : ain && t.dataset.dc === 'save-set' ? parseFloat(ain.value) : cur.own;
      if (!(a > 0) || !(p > 0 && p <= 100)) return alert('請輸入正確的總資產和風險 %');
      var data = { assets: a, riskPct: p, manual: t.dataset.dc === 'as-manual' ? true : t.dataset.dc === 'as-auto' ? false : cur.manual };
      api('/api/disc/save', { kind: 'settings', data: data }).then(function (j) { if (j.error) return alert(j.error); items = items.filter(function (x) { return x.kind !== 'settings'; }); items.push({ id: j.id, kind: 'settings', data: data }); render(); });
    }
    var byId = function (id) { return items.filter(function (i) { return i.id == id; })[0]; };
    if (t.dataset.dcSell) { var sx = byId(t.dataset.dcSell); if (sx) sellForm(sx); }
    if (t.dataset.dcLeg) { var lp = t.dataset.dcLeg.split(':'), lx = byId(lp[0]); if (lx) sellForm(lx, +lp[1]); }
    if (t.dataset.dcLegdel) { var dp = t.dataset.dcLegdel.split(':'), dx = byId(dp[0]); if (dx && confirm('確定刪除第 ' + (+dp[1] + 1) + ' 次賣出？股數會加回剩餘庫存')) saveTrade(dx.id, withLegs(dx.data, legs(dx.data).filter(function (_, k) { return k !== +dp[1]; }))); }
    if (t.dataset.dcEdit) { var x = items.filter(function (i) { return i.id == t.dataset.dcEdit; })[0]; if (x) tradeForm(x); }
    if (t.dataset.dcDel && confirm(t.closest('.dc-trades') ? '確定刪除這筆？底下的賣出紀錄也會一起刪掉' : '確定刪除這筆？')) api('/api/disc/delete', { id: +t.dataset.dcDel }).then(function () { items = items.filter(function (i) { return i.id != t.dataset.dcDel; }); markAll(); render(); });
    if (t.dataset.dcYn) { var y = items.filter(function (i) { return i.id == t.dataset.dcYn; })[0]; if (!y) return; y.data.entered = !y.data.entered; api('/api/disc/save', { id: y.id, kind: 'pick', data: y.data }); render(); }
  });
  // 手動輸入 N 日後收盤：離開輸入框就儲存
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t.classList || !t.classList.contains('dc-man')) return;
    var y = items.filter(function (i) { return i.id == t.dataset.id; })[0]; if (!y) return;
    var v = parseFloat(t.value); y.data['p' + t.dataset.n] = isFinite(v) && v > 0 ? v : null;
    api('/api/disc/save', { id: y.id, kind: 'pick', data: y.data }).then(render);
  });
  // 選股表格會動態產生（分頁切換、展開），持續補上「＋記錄」
  var tm = null;
  new MutationObserver(function () { clearTimeout(tm); tm = setTimeout(markAll, 400); }).observe(document.body, { childList: true, subtree: true });
  stocks().then(function () { markAll(); });
  // 我的日誌的總資產變了就跟著更新；正在輸入時先不重畫
  document.addEventListener('jn-total', function () { var b = document.querySelector('.dc-trades'), ae = document.activeElement; if (loaded && b && !(ae && ae.tagName === 'INPUT' && b.contains(ae))) renderTrades(); });
  window.__discReload = function () { loaded = false; load(); };
  if (token()) load(); else render();
}

function discScript(api) {
  return `<script>(${discClient.toString()})(${JSON.stringify(api)});</script>`;
}

module.exports = { renderPicksPage, renderTradesPage, DISC_CSS, discScript };
