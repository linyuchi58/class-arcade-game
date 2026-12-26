// 🎪 課堂遊樂場：主程式（首頁設定 → 就位 → 倒數 → 4 種玩法 → 頒獎）
(() => {
  const $ = (s) => document.querySelector(s);
  const COLORS = ['#ff4d5e', '#2f9bff', '#22c55e', '#ffb703'];
  const CNAMES = ['紅色', '藍色', '綠色', '黃色'];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MODES = {
    memory: { name: '🃏 翻牌配對', maxN: 4, qn: [6, 8, 10, 12], qnBig: [4, 6, 8], unit: '對', qlbl: '🃏 幾對', team: false },
    match: { name: '🔗 連連看', maxN: 2, qn: [3, 4, 5, 6], unit: '回合', qlbl: '🔁 回合', team: true },
    seq: { name: '🔢 排序挑戰', maxN: 2, qn: [4, 6, 8, 10], unit: '題', qlbl: '❓ 題數', team: true },
    fill: { name: '✏️ 填空挑戰', maxN: 2, qn: [5, 8, 10, 15], unit: '題', qlbl: '❓ 題數', team: true },
  };

  // ---------- 設定（記在這台電腦） ----------
  const CFG = Object.assign({ mode: 'memory', n: 2, bank: 'code', code: '00000', qn: { memory: 8, match: 4, seq: 6, fill: 8 }, tm: 120, early: true, tts: false,
    chars: ['bear', 'bunny', 'cat', 'frog'], names: ['', '', '', ''], paste: '', layout: 'auto', zy: false },
    (() => { try { return JSON.parse(localStorage.getItem('AR_CFG') || '{}'); } catch (e) { return {}; } })());
  if (!MODES[CFG.mode]) CFG.mode = 'memory';
  if (typeof CFG.qn !== 'object') CFG.qn = { memory: 8, match: 4, seq: 6, fill: 8 };
  const saveCfg = () => { try { localStorage.setItem('AR_CFG', JSON.stringify(CFG)); } catch (e) {} };
  const M = () => MODES[CFG.mode];
  // 🖥️ 大螢幕版（可以摸的卡片都在畫面 38% 以下）／📱 平板版（全畫面）
  const autoBig = () => window.innerWidth >= 1600;
  const isBig = () => CFG.layout === 'big' || (CFG.layout !== 'tab' && autoBig());
  const qnOpts = (mode) => (isBig() && MODES[mode].qnBig) || MODES[mode].qn;
  const qnOf = (mode) => { const o = qnOpts(mode); const v = CFG.qn[mode]; return o.includes(v) ? v : o.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a, o[0]); };
  const clampN = () => { CFG.n = Math.max(1, Math.min(M().maxN, CFG.n || 1)); };
  const nameOf = (i, team) => CFG.names[i] || (team ? `${CNAMES[i]}隊` : `${CNAMES[i]}選手`);

  function toast(msg, ms = 2800) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); }
  function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }
  function overlay(id, on) { $('#' + id).classList.toggle('show', on); }
  function speak(t) { if (!CFG.tts || !t) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(Banks.plain(t)); u.lang = 'zh-TW'; u.rate = 0.95; speechSynthesis.speak(u); } catch (e) {} }
  const ZT = (s) => Zhuyin.html(s);   // 加注音（body.zy-on 時才顯示）
  function cardHtml(raw) {
    const v = Platform.optView(raw);
    return (v.img ? `<img src="${esc(v.img)}" alt="" draggable="false">` : '') + (v.text ? `<span class="ct">${ZT(v.zt)}</span>` : '');
  }
  function applyZy() {
    document.body.classList.toggle('zy-on', !!CFG.zy);
    const b = document.getElementById('btn-zy'); if (b) { b.classList.toggle('off', !CFG.zy); b.title = CFG.zy ? '注音：開（點一下關閉）' : '注音：關（點一下開啟）'; }
    const t = document.getElementById('tog-zy'); if (t) { t.classList.toggle('on', !!CFG.zy); t.textContent = CFG.zy ? 'ㄅㄆㄇ 注音：開' : 'ㄅㄆㄇ 注音：關'; }
    setTimeout(() => { if (typeof relayout === 'function') relayout(); }, 30);
  }
  function toggleZy() { CFG.zy = !CFG.zy; saveCfg(); applyZy(); SFX.play.pop(); toast(CFG.zy ? 'ㄅㄆㄇ 已開啟注音' : '🔤 已切換為純國字'); }
  // 文字自動縮小到放得下
  function fit(el, max, min = 12) {
    if (!el || !el.clientWidth) return;
    let s = max; el.style.fontSize = s + 'px';
    while (s > min && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) { s -= 2; el.style.fontSize = s + 'px'; }
  }
  function fitAll() {
    document.querySelectorAll('[data-fit]').forEach(el => fit(el, +el.dataset.fit || 40, +el.dataset.fitmin || 12));
  }

  // ---------- 小角色畫布 ----------
  const minis = new Set();
  function paintMini(cv, type, color, mood, t) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), r = cv.getBoundingClientRect();
    if (!r.width) return;
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, r.width, r.height);
    const s = Math.min(r.height * 0.86, r.width * 0.9);
    Scene.drawChar(c, type, r.width / 2, r.height * 0.96, s, { t, mood, scarf: color, seed: (cv._seed || 0) });
  }
  (function miniLoop(t) { minis.forEach(m => { if (m.cv.isConnected && m.cv.offsetParent) paintMini(m.cv, m.type(), m.color, m.mood ? m.mood() : 'idle', t / 1000); }); requestAnimationFrame(miniLoop); })(0);
  function addMini(cv, type, color, mood) { cv._seed = Math.random() * 5; const m = { cv, type, color, mood }; minis.add(m); return m; }
  function clearMinis(container) { minis.forEach(m => { if (!m.cv.isConnected || (container && container.contains(m.cv))) minis.delete(m); }); }
  function setMood(p, mood, sec = 1.3) { p.mood = mood; clearTimeout(p._mt); p._mt = setTimeout(() => { p.mood = 'idle'; }, sec * 1000); }

  // ---------- 按住 N 毫秒才觸發 ----------
  function holdButton(el, ms, onDone) {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
      const t0 = performance.now(); let raf = 0, done = false;
      el.classList.add('holding');
      const stop = () => { cancelAnimationFrame(raf); el.classList.remove('holding'); el.style.setProperty('--p', 0); el.removeEventListener('pointerup', stop); el.removeEventListener('pointercancel', stop); el.removeEventListener('lostpointercapture', stop); };
      el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop); el.addEventListener('lostpointercapture', stop);
      const step = (t) => { const p = Math.min(1, (t - t0) / ms); el.style.setProperty('--p', p); if (p >= 1 && !done) { done = true; stop(); onDone(); return; } raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    });
  }

  // ---------- 拖曳（多人同時觸控也可以；移動很少就當成「點一下」） ----------
  function dragify(el, host, onDrop, onTap) {
    el.addEventListener('pointerdown', (e) => {
      if (el.classList.contains('locked') || !G || G.phase !== 'play') return;
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
      const x0 = e.clientX, y0 = e.clientY; let moved = false, hot = null;
      const findT = (x, y) => document.elementsFromPoint(x, y).filter(n => !el.contains(n)).map(n => n.closest && n.closest('[data-drop]')).find(t => t && t !== el && host.contains(t) && !t.classList.contains('locked')) || null;
      const mv = (ev) => {
        const dx = ev.clientX - x0, dy = ev.clientY - y0;
        if (!moved && Math.hypot(dx, dy) > 10) { moved = true; el.classList.add('dragging'); SFX.play.pop(); }
        if (!moved) return;
        el.style.transform = `translate(${dx}px, ${dy}px) scale(1.08) rotate(${Math.max(-8, Math.min(8, dx / 30))}deg)`;
        const t = findT(ev.clientX, ev.clientY);
        if (t !== hot) { if (hot) hot.classList.remove('hot'); hot = t; if (hot) hot.classList.add('hot'); }
      };
      const up = (ev) => {
        el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        if (hot) hot.classList.remove('hot');
        el.classList.remove('dragging'); el.style.transform = '';
        if (!G || G.phase !== 'play') return;
        if (moved) { const t = ev.type === 'pointercancel' ? null : findT(ev.clientX, ev.clientY); if (t) onDrop(el, t); }
        else if (onTap) onTap(el);
      };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }

  // ---------- 全螢幕 ----------
  function isFs() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function enterFs() { try { const el = document.documentElement, r = el.requestFullscreen || el.webkitRequestFullscreen; if (r && !isFs()) { const p = r.call(el); if (p && p.catch) p.catch(() => {}); } } catch (e) {} }
  function toggleFs() { if (isFs()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } else enterFs(); }
  function updFsLabels() { const on = isFs(); $('#btn-fs').textContent = on ? '✕' : '⛶'; $('#btn-fs').title = on ? '離開全螢幕' : '全螢幕'; $('#btn-fs-home').textContent = on ? '✕ 離開全螢幕' : '⛶ 全螢幕'; }
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => { updFsLabels(); setTimeout(relayout, 150); }));

  // ================= 首頁 =================
  function renderHome() {
    clampN();
    const m = M();
    document.querySelectorAll('#mode-chips .mode').forEach(b => b.classList.toggle('on', b.dataset.m === CFG.mode));
    const pcs = m.team ? [[1, '1 組・全班一起'], [2, '2 組・左右對抗']] : [[1, '1 人練習'], [2, '2 人'], [3, '3 人'], [4, '4 人']];
    $('#pc-lbl').textContent = m.team ? '👥 組數' : '👥 人數';
    $('#pc-chips').innerHTML = pcs.map(([v, t]) => `<button class="chip big ${v === CFG.n ? 'on' : ''}" data-n="${v}">${t}</button>`).join('');
    $('#pc-info').textContent = m.team ? (CFG.n === 2 ? '螢幕分成左右兩半，兩組同時搶快' : '大家一起在同一個畫面作答') : (CFG.n === 1 ? '自己挑戰，看幾次能全部配對' : '輪流翻牌，配對成功可以再翻一次');
    $('#qn-lbl').textContent = m.qlbl;
    const q = qnOf(CFG.mode);
    $('#qn-chips').innerHTML = qnOpts(CFG.mode).map(v => `<button class="chip ${v === q ? 'on' : ''}" data-v="${v}">${v} ${m.unit}</button>`).join('');
    document.querySelectorAll('#bank-chips .chip').forEach(b => b.classList.toggle('on', b.dataset.bank === CFG.bank));
    document.querySelectorAll('#tm-chips .chip').forEach(b => b.classList.toggle('on', +b.dataset.v === CFG.tm));
    $('#paste-box').classList.toggle('show', CFG.bank === 'paste');
    $('#code-box').classList.toggle('show', CFG.bank === 'code');
    if (document.activeElement !== $('#login-code')) $('#login-code').value = CFG.code || '00000';
    if (document.activeElement !== $('#paste-text')) $('#paste-text').value = CFG.paste || '';
    $('#tog-early').classList.toggle('on', CFG.early);
    $('#tog-early').style.display = m.team && CFG.n > 1 ? '' : 'none';
    $('#tog-sfx').classList.toggle('on', SFX.sfxOn);
    $('#tog-music').classList.toggle('on', SFX.musicOn);
    $('#tog-tts').classList.toggle('on', CFG.tts);
    $('#tog-lay').classList.add('on');
    $('#tog-lay').textContent = CFG.layout === 'auto' ? `${autoBig() ? '🖥️' : '📱'} 版面：自動（${autoBig() ? '大螢幕' : '平板'}）` : CFG.layout === 'big' ? '🖥️ 版面：大螢幕版' : '📱 版面：平板版';
    updBankInfo();
    const box = $('#players-setup');
    clearMinis(box);
    box.style.gridTemplateColumns = `repeat(${Math.max(CFG.n, 2)}, 1fr)`;
    box.innerHTML = '';
    for (let i = 0; i < CFG.n; i++) {
      const d = document.createElement('div'); d.className = 'pcard'; d.style.setProperty('--pc', COLORS[i]);
      d.innerHTML = `<button class="swap" type="button">🔄 換角色</button><canvas></canvas><div class="who">${m.team ? `${CNAMES[i]}隊` : `${i + 1} 號・${CNAMES[i]}`}</div><input maxlength="10" placeholder="${m.team ? `${CNAMES[i]}隊（可改隊名）` : `${CNAMES[i]}選手（可不填）`}" value="${esc(CFG.names[i] || '')}">`;
      const cv = d.querySelector('canvas');
      const cycle = () => { SFX.play.pop(); const k = Scene.CHAR_KEYS; CFG.chars[i] = k[(k.indexOf(CFG.chars[i]) + 1) % k.length]; saveCfg(); };
      cv.addEventListener('click', cycle); d.querySelector('.swap').addEventListener('click', cycle);
      d.querySelector('input').addEventListener('input', (e) => { CFG.names[i] = e.target.value.trim(); saveCfg(); });
      box.appendChild(d);
      addMini(cv, () => CFG.chars[i], COLORS[i]);
    }
  }
  function updBankInfo() {
    let info = '';
    if (CFG.bank === 'paste') { const b = Banks.parsePaste(CFG.paste); info = b.tasks.length ? `✅ 讀到 ${b.tasks.length} 題任務` : '⚠️ 還沒有題目'; }
    else if (CFG.bank === 'times') info = '2×2 到 9×9 隨機出題';
    else info = '00000＝預設質數題庫；輸入老師給的代碼就會用老師的題目';
    $('#bank-info').textContent = info;
  }
  function bindHome() {
    $('#mode-chips').addEventListener('click', e => { const b = e.target.closest('.mode'); if (!b) return; SFX.play.pop(); CFG.mode = b.dataset.m; saveCfg(); renderHome(); });
    $('#pc-chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; SFX.play.pop(); CFG.n = +b.dataset.n; saveCfg(); renderHome(); });
    $('#bank-chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; SFX.play.pop(); CFG.bank = b.dataset.bank; saveCfg(); renderHome(); });
    $('#qn-chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; SFX.play.pop(); CFG.qn[CFG.mode] = +b.dataset.v; saveCfg(); renderHome(); });
    $('#tm-chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; SFX.play.pop(); CFG.tm = +b.dataset.v; saveCfg(); renderHome(); });
    $('#paste-text').addEventListener('input', e => { CFG.paste = e.target.value; saveCfg(); updBankInfo(); });
    $('#tog-early').addEventListener('click', () => { CFG.early = !CFG.early; saveCfg(); renderHome(); });
    $('#tog-sfx').addEventListener('click', () => { SFX.setSfx(!SFX.sfxOn); SFX.play.pop(); renderHome(); updTopIcons(); });
    $('#tog-music').addEventListener('click', () => { SFX.setMusic(!SFX.musicOn); renderHome(); updTopIcons(); });
    $('#tog-tts').addEventListener('click', () => { CFG.tts = !CFG.tts; saveCfg(); renderHome(); });
    $('#tog-zy').addEventListener('click', toggleZy);
    $('#tog-lay').addEventListener('click', () => { SFX.play.pop(); CFG.layout = { auto: 'big', big: 'tab', tab: 'auto' }[CFG.layout] || 'auto'; saveCfg(); renderHome(); toast(isBig() ? '🖥️ 大螢幕版：可以點的卡片都放在下方 2/3，學生摸得到' : '📱 平板版：卡片排滿整個畫面，適合平板練習'); });
    $('#btn-fs-home').addEventListener('click', toggleFs);
    $('#btn-start').addEventListener('click', startSession);
    const ci = $('#login-code');
    ci.addEventListener('input', () => { ci.value = ci.value.replace(/\D/g, '').slice(0, 5); if (ci.value.length === 5) { CFG.code = ci.value; saveCfg(); checkCode(ci.value); } else setCodeStatus('', ''); });
    ci.addEventListener('focus', () => ci.select());
    $('#btn-board-home').addEventListener('click', () => Platform.openBoard(CFG.bank === 'code' ? CFG.code : '00000'));
    $('#btn-teacher').addEventListener('click', () => Platform.openTeacher());
    Platform.loadRecentCodes($('#recent-codes'), (c) => { CFG.bank = 'code'; CFG.code = c; saveCfg(); renderHome(); $('#login-code').value = c; checkCode(c); });
  }
  // ---------- 代碼題庫 ----------
  let roomCache = null;
  function setCodeStatus(cls, txt) { const el = $('#code-status'); el.className = 'code-status ' + cls; el.textContent = txt; }
  async function checkCode(code) {
    setCodeStatus('wait', '☁️ 讀取中…');
    const res = await Platform.loadRoom(code);
    if (($('#login-code').value || '') !== code) return res;
    roomCache = { code, res, at: Date.now() };
    if (res.ok) {
      setCodeStatus('ok', res.isDefault ? '✅ 公開代碼：預設質數題庫' : `✅ ${res.bank.title}（${res.bank.tasks.length} 種題目）`);
      if (res.ar && !res.isDefault) {   // 老師在後台設定的預設值
        if (MODES[res.ar.mode]) CFG.mode = res.ar.mode;
        if (+res.ar.n > 0) CFG.n = +res.ar.n;
        if (['auto', 'big', 'tab'].includes(res.ar.lay)) CFG.layout = res.ar.lay;
        CFG.zy = !!res.zy; applyZy();
        if (+res.ar.qn > 0) { CFG.qn[CFG.mode] = +res.ar.qn; CFG.qn[CFG.mode] = qnOf(CFG.mode); }
        if (+res.ar.tm > 0) CFG.tm = +res.ar.tm;
        saveCfg(); renderHome();
      }
    } else if (res.reason === 'bad-code') setCodeStatus('err', '❌ 挑戰代碼錯誤，請詢問老師');
    else if (res.reason === 'no-backend') setCodeStatus('err', '⚠️ 雲端後台還沒設定好，目前只能用 00000');
    else setCodeStatus('err', '⚠️ 連不到雲端題庫');
    return res;
  }

  // ================= 開始 =================
  let G = null, tick = null;
  async function getBank() {
    if (CFG.bank !== 'code') return { bank: Banks.bankFor(CFG.bank, CFG.paste), cloud: false };
    const code = (($('#login-code').value || '').replace(/\D/g, '') || '00000').padStart(5, '0').slice(0, 5);
    $('#login-code').value = code; CFG.code = code; saveCfg();
    let res = roomCache && roomCache.code === code && roomCache.res.ok && Date.now() - roomCache.at < 600000 ? roomCache.res : null;
    if (!res) { const btn = $('#btn-start'); btn.disabled = true; btn.textContent = '☁️ 載入題庫…'; res = await checkCode(code); btn.disabled = false; btn.textContent = '▶️ 開始挑戰'; }
    if (!res.ok) {
      if (res.reason === 'net') { Platform.showConnError('（無法連到雲端題庫，請依上面兩步驟排除）'); return null; }
      toast(res.reason === 'no-backend' ? '⚠️ 雲端後台還沒設定好，目前只能用 00000' : '❌ 挑戰代碼錯誤，請詢問老師');
      $('#login-code').focus(); $('#login-code').select(); return null;
    }
    return { bank: res.bank, cloud: !res.isDefault || Platform.ready(), code };
  }
  // 依玩法把題庫變成題目；不夠時回傳錯誤訊息
  function buildContent(mode, bank, qn) {
    if (mode === 'memory') {
      const pairs = Banks.pickPairs(bank, qn);
      if (pairs.length < 3) return { err: `⚠️ 這份題目只湊得出 ${pairs.length} 對（題目種類太少），請改玩「排序」或「填空」` };
      return { pairs, total: pairs.length, note: pairs.length < qn ? `💡 這份題目最多可以配 ${pairs.length} 對，就用 ${pairs.length} 對來玩` : '' };
    }
    if (mode === 'match') {
      const mp = Banks.maxPairs(bank);
      if (mp < 3) return { err: '⚠️ 這份題目的種類太少（至少要 3 種題目），請改玩「排序」或「填空」' };
      const per = Math.min(4, mp);
      return { mk: () => Banks.matchRounds(bank, qn, per), total: qn };
    }
    if (mode === 'seq') {
      const list = Banks.seqQuestions(bank, qn);
      if (!list.length) return { err: '⚠️ 這份題目沒有可以排序的題目（題目要有「順序、排列、由小到大」等字，或答案都是數字），請改玩其他玩法' };
      return { list, total: list.length };
    }
    const list = Banks.fillQuestions(bank, qn);
    if (!list.length) return { err: '⚠️ 題目讀不到，請檢查格式（任務／正確／錯誤）' };
    if (list.some(q => !q.wrong.length)) return { err: '⚠️ 填空挑戰需要「錯誤答案」當干擾卡片，請在題目加上錯誤答案' };
    return { list, total: list.length };
  }
  async function startSession() {
    SFX.init();
    clampN();
    const b = await getBank(); if (!b) return;
    if (!b.bank.tasks || !b.bank.tasks.length) { toast('⚠️ 題目讀不到，請檢查貼上的格式（任務／正確／錯誤）'); return; }
    const qn = qnOf(CFG.mode);
    const content = buildContent(CFG.mode, b.bank, qn);
    if (content.err) { toast(content.err, 4200); return; }
    if (content.note) toast(content.note, 3200);
    if (b.code) { Platform.markPlayed(b.code); Platform.rememberCode(b.code, b.bank.title); }
    enterFs();
    const team = M().team;
    G = {
      mode: CFG.mode, n: CFG.n, team, big: isBig(), bank: b.bank, title: b.bank.title, cloud: CFG.bank === 'code' && Platform.ready(), code: b.code || '', qn, content, phase: 'ready', done: 0, tm: CFG.tm,
      players: Array.from({ length: CFG.n }, (_, i) => ({ i, name: nameOf(i, team), type: CFG.chars[i], color: COLORS[i], score: 0, correct: 0, wrong: 0, streak: 0, maxStreak: 0, mood: 'idle', qi: 0, fin: false, finAt: 0, wrongQs: [] })),
    };
    buildStage();
    show('game');
    relayout();
    openReady();
  }

  // ---------- 就位畫面（和其他遊戲相同） ----------
  let readyState = [], readyAuto = true, readyStarting = false;
  function openReady() {
    G.phase = 'ready'; readyState = Array(G.n).fill(false); readyAuto = true; readyStarting = false;
    $('#ready-title').textContent = !G.replay ? (G.team ? '請各組同學站到自己的位置！' : '請挑戰的同學站到自己的位置！') : '下一場的同學請站到自己的位置！';
    const cols = $('#ready-cols'); clearMinis(cols); cols.innerHTML = '';
    cols.style.gridTemplateColumns = `repeat(${G.n}, 1fr)`;
    G.players.forEach((p, i) => {
      const d = document.createElement('div'); d.className = 'r-col'; d.style.setProperty('--pc', p.color);
      d.innerHTML = `<canvas></canvas><div class="rn">${G.team ? '' : `${i + 1} 號・`}${esc(p.name)}</div><button class="r-btn" type="button">✋ 我站好了</button>`;
      d.querySelector('.r-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); toggleReady(i); });
      cols.appendChild(d);
      addMini(d.querySelector('canvas'), () => p.type, p.color, () => readyState[i] ? 'happy' : 'idle');
    });
    updReadyUi();
    overlay('ready', true);
  }
  function toggleReady(i) {
    if (readyStarting) return;
    readyState[i] = !readyState[i];
    if (readyState[i]) SFX.play.ready(); else SFX.play.pop();
    updReadyUi();
    if (readyAuto && readyState.every(Boolean)) { readyStarting = true; setTimeout(() => { if ($('#ready').classList.contains('show')) beginCountdown(); }, 700); }
  }
  function updReadyUi() {
    document.querySelectorAll('#ready-cols .r-col').forEach((d, i) => { d.classList.toggle('ok', readyState[i]); d.querySelector('.r-btn').textContent = readyState[i] ? '✅ 準備好了！' : '✋ 我站好了'; });
    $('#ready-count').textContent = `已站好 ${readyState.filter(Boolean).length} / ${G.n} ${G.team ? '組' : '人'}`;
    const a = $('#ready-auto'); a.classList.toggle('off', !readyAuto); a.querySelector('.bx').textContent = readyAuto ? '✓' : '';
  }
  function beginCountdown() {
    overlay('ready', false);
    G.phase = 'countdown'; G.uploaded = false;
    SFX.musicStart(118);
    const el = $('#cd-num'); overlay('countdown', true);
    const seq = ['3', '2', '1', 'GO!'];
    seq.forEach((s, k) => setTimeout(() => {
      el.textContent = s; el.className = 'cd' + (s === 'GO!' ? ' go' : ''); void el.offsetWidth; el.classList.add('anim');
      if (s === 'GO!') SFX.play.go(); else SFX.play.drum();
    }, k * 850));
    setTimeout(() => { overlay('countdown', false); startPlay(); }, seq.length * 850 + 100);
  }
  function startPlay() {
    G.phase = 'play'; G.t0 = Date.now();
    clearInterval(tick);
    tick = setInterval(updTimer, 200); updTimer();
    if (G.mode === 'memory') { layoutMemory(); memTurnBanner(true); }
    else G.players.forEach(p => renderQ(p));
  }
  function updTimer() {
    if (!G || G.phase !== 'play') return;
    const left = Math.max(0, G.tm - (Date.now() - G.t0) / 1000);
    setTimer(left / G.tm, Math.ceil(left));
    if (left <= 10.05 && left > 0 && Math.ceil(left) !== G._lastTick) { G._lastTick = Math.ceil(left); SFX.play.tick(); }
    if (left <= 0) { SFX.play.timeup(); flashMsg('⏰ 時間到！'); finish(); }
  }
  function setTimer(frac, num) {
    $('#timer-fg').style.strokeDashoffset = 263.9 * (1 - Math.max(0, Math.min(1, frac)));
    $('#timer-num').textContent = num;
    $('#timer').classList.toggle('warn', num <= 10);
  }
  function flashMsg(t) { const m = $('#arena-msg'); m.textContent = t; m.classList.remove('show'); void m.offsetWidth; m.classList.add('show'); }

  // ================= 舞台 =================
  function buildStage() {
    const st = $('#stage'); clearMinis(st); st.innerHTML = ''; st.className = 'm-' + G.mode;
    document.body.classList.toggle('lay-big', !!G.big);
    $('#mode-pill').textContent = MODES[G.mode].name;
    setTimer(1, G.tm);
    if (G.mode === 'memory') return buildMemory(st);
    st.style.gridTemplateColumns = `repeat(${G.n}, 1fr)`;
    G.players.forEach(p => {
      const d = document.createElement('div'); d.className = 'tpanel'; d.style.setProperty('--pc', p.color);
      d.innerHTML = `<div class="th"><canvas class="mascot"></canvas><span class="nm">${esc(p.name)}</span><span class="dots"></span><span class="sc">0</span></div><div class="tbody"><div class="waiting">準備好了嗎？</div></div><div class="finband">🏁 完成！</div>`;
      st.appendChild(d); p.el = d; p.body = d.querySelector('.tbody');
      addMini(d.querySelector('.mascot'), () => p.type, p.color, () => p.mood);
      if (G.mode === 'match') p.rounds = G.content.mk();
      p.total = G.mode === 'match' ? p.rounds.length : G.content.total;
      updHud(p);
    });
    updProgress();
  }
  function updHud(p) {
    if (!p.el) return;
    const dots = p.el.querySelector('.dots');
    if (dots) dots.innerHTML = Array.from({ length: p.total }, (_, k) => `<i class="${k < p.qi ? 'on' : k === p.qi && !p.fin ? 'cur' : ''}"></i>`).join('');
    const sc = p.el.querySelector('.sc'); sc.textContent = p.score; sc.classList.remove('bump'); void sc.offsetWidth; sc.classList.add('bump');
  }
  function updProgress() {
    if (!G) return;
    if (G.mode === 'memory') { $('#q-progress').textContent = `配對 ${G.mem.found} / ${G.mem.pairs.length} 對`; return; }
    if (G.n === 1) { const p = G.players[0]; $('#q-progress').textContent = `第 ${Math.min(p.qi + 1, p.total)} / ${p.total} ${MODES[G.mode].unit}`; }
    else $('#q-progress').textContent = G.players.map(p => `${p.name.slice(0, 3)} ${p.qi}/${p.total}`).join('｜');
  }
  function award(p, el, pts, label) {
    p.score += pts; p.correct++; p.streak++; p.maxStreak = Math.max(p.maxStreak, p.streak);
    setMood(p, 'happy'); Scene.cheer(0.8);
    FX.at(el, (x, y) => { FX.burst(x, y, { n: 12 }); FX.text(x, y - 30, label || `+${pts}`, p.color, 42); });
    if (p.streak >= 3 && p.streak % 3 === 0) setTimeout(() => FX.at(p.el || el, (x, y, r) => FX.text(x, r.top + 60, `🔥 ${p.streak} 連擊！`, '#d6336c', 46)), 250);
    updHud(p);
  }
  function miss(p, el, qtext) {
    p.wrong++; p.streak = 0; setMood(p, 'hit', 1);
    SFX.play.wrong();
    if (qtext && p.wrongQs.length < 12 && !p.wrongQs.includes(qtext)) p.wrongQs.push(qtext);
    if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  }
  // 某一組完成這一題 → 下一題或完成
  function advance(p, delay = 900) {
    setTimeout(() => {
      if (!G || G.phase !== 'play') return;
      p.qi++; G.done = Math.max(G.done, p.qi);
      updHud(p); updProgress();
      if (p.qi >= p.total) {
        p.fin = true; p.finAt = Date.now();
        p.el.classList.add('fin'); SFX.play.fanfare(); setMood(p, 'happy', 5);
        if (G.n > 1 && !G.players.some(o => o.fin && o !== p)) { p.score += 200; updHud(p); FX.at(p.el, (x, y) => FX.text(x, y, '🥇 最先完成 +200', p.color, 50)); }
        p.body.innerHTML = `<div class="waiting">🎉 全部完成！<small>${G.n > 1 ? '等待另一組…' : ''}</small></div>`;
        if (G.players.every(o => o.fin) || (CFG.early && G.n > 1)) setTimeout(finish, 1200);
        return;
      }
      renderQ(p);
    }, delay);
  }
  function renderQ(p) {
    if (G.mode === 'match') renderMatch(p);
    else if (G.mode === 'seq') renderSeq(p);
    else renderFill(p);
    requestAnimationFrame(fitAll);
  }

  // ================= 🔗 連連看 =================
  function renderMatch(p) {
    const pairs = p.rounds[p.qi];
    p.left = pairs.length;
    const qs = pairs.map((pr, k) => ({ pr, k })), as = Banks.shuffle(qs);
    if (G.big) {   // 大螢幕：題目字在上方（只要看），放答案的格子和答案卡都在下方 2/3
      p.body.innerHTML = `<div class="mb-qrow">${qs.map(({ pr, k }) => `<div class="m-q" data-drop data-k="${k}"><div class="m-qt" data-fit="40" data-fitmin="14"><span class="ct">${ZT(pr.q)}</span></div><div class="m-slot"><span>⬇ 放這裡</span></div></div>`).join('')}</div>
        <div class="m-head">⬆ 把下面的答案拖到對的題目格子（也可以先點答案、再點格子）</div>
        <div class="mb-arow">${as.map(({ pr, k }) => `<div class="m-a" data-k="${k}"><div class="m-at" data-fit="56" data-fitmin="12">${cardHtml(pr.a)}</div></div>`).join('')}</div>`;
    } else p.body.innerHTML = `<div class="m-head">把右邊的答案拖到對的題目旁邊（也可以先點答案、再點題目）</div>
      <div class="m-grid"><div class="m-col">${qs.map(({ pr, k }) => `<div class="m-q" data-drop data-k="${k}"><div class="m-qt" data-fit="34"><span class="ct">${ZT(pr.q)}</span></div><div class="m-slot"></div></div>`).join('')}</div>
      <div class="m-col">${as.map(({ pr, k }) => `<div class="m-a" data-k="${k}"><div class="m-at" data-fit="34">${cardHtml(pr.a)}</div></div>`).join('')}</div></div>`;
    p.sel = null;
    const tryMatch = (a, q) => {
      if (a.classList.contains('locked') || q.classList.contains('locked')) return;
      const pr = pairs[+q.dataset.k];
      if (a.dataset.k === q.dataset.k) {
        a.classList.add('locked', 'ok'); q.classList.add('locked', 'ok'); a.classList.remove('sel'); p.sel = null;
        const sl = q.querySelector('.m-slot'); sl.innerHTML = ''; sl.appendChild(a);
        SFX.play.correct();
        award(p, q, 100 + Math.min(4, p.streak) * 10);
        if (--p.left <= 0) { SFX.play.star(); advance(p, 800); }
      } else {
        miss(p, a, `${pr.q}`);
        a.classList.remove('sel'); p.sel = null;
      }
    };
    p.body.querySelectorAll('.m-a').forEach(a => dragify(a, p.el, (el, t) => tryMatch(el, t), (el) => {
      SFX.play.pop(); p.body.querySelectorAll('.m-a.sel').forEach(x => x !== el && x.classList.remove('sel'));
      el.classList.toggle('sel'); p.sel = el.classList.contains('sel') ? el : null;
    }));
    p.body.querySelectorAll('.m-q').forEach(q => q.addEventListener('pointerup', () => { if (p.sel && G.phase === 'play') tryMatch(p.sel, q); }));
    if (G.n === 1) speak(qs.map(x => x.pr.q).join('、'));
  }

  // ================= 🔢 排序 =================
  function renderSeq(p) {
    const q = G.content.list[p.qi];
    let cards = Banks.shuffle(q.order.map((t, k) => ({ t, k })));
    if (cards.every((c, i) => c.k === i)) cards = cards.slice(1).concat(cards[0]);   // 不要一開始就排好
    p.tries = 0;
    p.body.innerHTML = `<div class="q-card"><span class="q-tag">${ZT(q.tag)}</span><div class="q-text" data-fit="${G.big ? 56 : 44}" data-fitmin="16"><span class="ct">${ZT(q.text)}</span></div></div>
      <div class="s-slots">${q.order.map((_, k) => `<div class="s-slot" data-drop data-pos="${k}"><span class="s-no">${k + 1}</span></div>`).join('')}</div>
      <div class="s-tray" data-drop data-tray>${cards.map(c => `<div class="s-card" data-k="${c.k}"><div class="s-ct" data-fit="${G.big ? 48 : 30}" data-fitmin="11">${cardHtml(c.t)}</div></div>`).join('')}</div>
      <div class="s-hint">拖到 1、2、3… 的格子裡（點一下卡片＝放到下一格；點格子裡的卡片＝拿回來）</div>`;
    const tray = p.body.querySelector('.s-tray');
    const slots = [...p.body.querySelectorAll('.s-slot')];
    const place = (card, slot) => {
      if (!slot || slot.dataset.tray !== undefined) { tray.appendChild(card); return; }
      if (slot.classList.contains('locked')) return;
      const old = slot.querySelector('.s-card');
      if (old && old !== card) { const from = card.parentElement; if (from && from.classList.contains('s-slot')) from.appendChild(old); else tray.appendChild(old); }
      slot.appendChild(card);
    };
    const check = () => {
      if (slots.some(s => !s.querySelector('.s-card'))) return;
      p.tries++;
      let allOk = true;
      slots.forEach((s, k) => { const c = s.querySelector('.s-card'); const ok = +c.dataset.k === k; s.classList.toggle('good', ok); s.classList.toggle('bad', !ok); if (!ok) allOk = false; });
      if (allOk) {
        slots.forEach(s => { s.classList.add('locked'); s.querySelector('.s-card').classList.add('locked'); });
        SFX.play.correct(); setTimeout(() => SFX.play.star(), 200);
        award(p, p.body.querySelector('.s-slots'), Math.max(60, 160 - (p.tries - 1) * 40), p.tries === 1 ? '🎯 一次就對 +160' : null);
        advance(p, 1100);
      } else {
        miss(p, p.body.querySelector('.s-slots'), q.text === '🔢 由小到大排排看！' ? `${q.tag}（排序）` : q.text);
        setTimeout(() => {
          slots.forEach(s => {
            if (s.classList.contains('bad')) { const c = s.querySelector('.s-card'); if (c) tray.appendChild(c); }
            else if (s.classList.contains('good')) { s.classList.add('locked'); const c = s.querySelector('.s-card'); if (c) c.classList.add('locked'); }
            s.classList.remove('bad');
          });
        }, 750);
      }
    };
    p.body.querySelectorAll('.s-card').forEach(c => dragify(c, p.el, (el, t) => { place(el, t); SFX.play.pop(); check(); }, (el) => {
      SFX.play.pop();
      if (el.parentElement.classList.contains('s-slot')) tray.appendChild(el);
      else { const empty = slots.find(s => !s.querySelector('.s-card')); if (empty) { place(el, empty); check(); } }
    }));
    speak(q.text.replace('🔢', '') + (q.tag && q.tag !== '排排看' ? '，' + q.tag : ''));
  }

  // ================= ✏️ 填空 =================
  function renderFill(p) {
    const q = G.content.list[p.qi];
    const opts = Banks.shuffle([q.correct, ...q.wrong]);
    p.qStart = Date.now();
    p.body.innerHTML = `<div class="q-card fill">${q.lead ? `<div class="f-lead" data-fit="${G.big ? 54 : 46}" data-fitmin="16"><span class="ct">${ZT(q.lead)}</span></div>` : ''}
        <div class="f-sent" data-fit="${G.big ? 58 : q.lead ? 40 : 50}" data-fitmin="16"><span>${ZT(q.before)}</span><span class="f-blank" data-drop>？</span><span>${ZT(q.after)}</span></div></div>
      <div class="f-opts n${opts.length}">${opts.map((o, k) => `<div class="f-chip o${k}" data-v="${esc(o)}"><div class="f-ct" data-fit="${G.big ? 64 : 34}" data-fitmin="12">${cardHtml(o)}</div></div>`).join('')}</div>`;
    const blank = p.body.querySelector('.f-blank');
    const answer = (chip) => {
      if (chip.classList.contains('locked')) return;
      if (chip.dataset.v === q.correct) {
        p.body.querySelectorAll('.f-chip').forEach(c => c.classList.add('locked'));
        chip.classList.add('ok');
        blank.innerHTML = cardHtml(q.correct); blank.classList.add('ok', 'locked');
        SFX.play.correct();
        const sp = Math.max(0, 1 - (Date.now() - p.qStart) / 15000);
        award(p, blank, 100 + Math.round(50 * sp) + Math.min(4, p.streak) * 10);
        requestAnimationFrame(fitAll);
        advance(p, 1000);
      } else {
        miss(p, chip, q.full);
        chip.classList.add('locked', 'no');
        blank.classList.remove('shake'); void blank.offsetWidth; blank.classList.add('shake');
      }
    };
    p.body.querySelectorAll('.f-chip').forEach(c => dragify(c, p.el, (el) => answer(el), (el) => answer(el)));
    speak(q.full.replace(/_{2,}|＿+|（\s*）|\(\s*\)|□/g, '什麼'));
  }

  // ================= 🃏 翻牌配對 =================
  function buildMemory(st) {
    const pairs = G.content.pairs;
    const cards = Banks.shuffle(pairs.flatMap((pr, k) => [{ k, side: 'q', text: pr.q }, { k, side: 'a', text: pr.a }]));
    G.mem = { pairs, cards, open: [], lock: false, found: 0, turn: 0, tries: 0 };
    st.style.gridTemplateColumns = '';
    st.innerHTML = `<div class="mem-bar"></div><div class="mem-board"></div>`;
    const bar = st.querySelector('.mem-bar');
    G.players.forEach(p => {
      const d = document.createElement('div'); d.className = 'mp'; d.style.setProperty('--pc', p.color);
      d.innerHTML = `<canvas class="mascot"></canvas><div class="mp-info"><div class="mp-nm">${esc(p.name)}</div><div class="mp-st"><b class="pairs">0</b> 對 ・ <span class="sc">0</span> 分</div></div><div class="mp-turn">👉 輪到你！</div>`;
      bar.appendChild(d); p.el = d;
      addMini(d.querySelector('.mascot'), () => p.type, p.color, () => p.mood);
    });
    if (G.n === 1) bar.insertAdjacentHTML('beforeend', '<div class="mp-solo">已翻 <b id="mem-tries">0</b> 次</div>');
    const board = st.querySelector('.mem-board');
    cards.forEach((c, idx) => {
      const el = document.createElement('div'); el.className = `mc ${c.side}`; el.dataset.idx = idx;
      el.innerHTML = `<div class="mc-in"><div class="mc-back"><span>${c.side === 'q' ? '❓' : '💡'}</span></div><div class="mc-front"><em>${c.side === 'q' ? '題目' : '答案'}</em><div class="mc-t" data-fit="40" data-fitmin="11">${c.side === 'q' ? `<span class="ct">${ZT(c.text)}</span>` : cardHtml(c.text)}</div></div></div>`;
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); flipCard(el, c); });
      board.appendChild(el); c.el = el;
    });
    layoutMemory();
    updMemBar(); updProgress();
  }
  function layoutMemory() {
    if (!G || G.mode !== 'memory') return;
    const board = $('#stage .mem-board'); if (!board) return;
    const N = G.mem.cards.length, W = board.clientWidth, H = board.clientHeight;
    if (!W || !H) return;
    const gap = Math.max(8, Math.min(W, H) * 0.014);
    let best = { s: 0, cols: 4 };
    for (let cols = 2; cols <= 8; cols++) {
      const rows = Math.ceil(N / cols), cw = (W - gap * (cols - 1)) / cols, ch = (H - gap * (rows - 1)) / rows;
      const w = Math.min(cw, ch * 1.45), h = Math.min(ch, w / 1.05);
      if (w * h > best.s) best = { s: w * h, cols, w, h };
    }
    board.style.gridTemplateColumns = `repeat(${best.cols}, ${Math.floor(best.w)}px)`;
    board.style.gridAutoRows = `${Math.floor(best.h)}px`;
    board.style.gap = gap + 'px';
    board.querySelectorAll('.mc-t').forEach(t => { t.dataset.fit = Math.round(Math.min(best.h * 0.32, best.w * 0.22, 64)); });
    requestAnimationFrame(fitAll);
  }
  function updMemBar() {
    if (!G || G.mode !== 'memory' || !G.mem) return;
    G.players.forEach((p, i) => {
      p.el.classList.toggle('on', G.n > 1 && i === G.mem.turn && G.phase === 'play');
      p.el.querySelector('.pairs').textContent = p.correct; p.el.querySelector('.sc').textContent = p.score;
    });
    const t = document.getElementById('mem-tries'); if (t) t.textContent = G.mem.tries;
  }
  function memTurnBanner(first) {
    updMemBar();
    if (G.n > 1) { const p = G.players[G.mem.turn]; flashMsg(`👉 輪到 ${p.name}！`); setMood(p, 'happy', 1); }
    else if (first) flashMsg('🃏 翻開兩張，找出配對！');
  }
  function flipCard(el, c) {
    if (!G || G.phase !== 'play' || G.mem.lock || el.classList.contains('open') || el.classList.contains('done')) return;
    const m = G.mem;
    el.classList.add('open'); SFX.play.pop(); m.open.push(c);
    speak(c.text);
    requestAnimationFrame(() => fit(el.querySelector('.mc-t'), +el.querySelector('.mc-t').dataset.fit || 36, 11));
    if (m.open.length < 2) return;
    m.lock = true; m.tries++;
    const [a, b] = m.open, p = G.players[m.turn];
    if (a.k === b.k && a.side !== b.side) {
      setTimeout(() => {
        if (!G || G.mem !== m) return;
        [a, b].forEach(x => { x.el.classList.add('done'); x.el.style.setProperty('--pc', p.color); });
        m.found++; SFX.play.correct(); setTimeout(() => SFX.play.star(), 180);
        const mid = a.el.getBoundingClientRect(), mid2 = b.el.getBoundingClientRect();
        FX.burst((mid.left + mid.right) / 2, (mid.top + mid.bottom) / 2, { n: 10 }); FX.burst((mid2.left + mid2.right) / 2, (mid2.top + mid2.bottom) / 2, { n: 10 });
        p.score += 100 + Math.min(4, p.streak) * 20; p.correct++; p.streak++; p.maxStreak = Math.max(p.maxStreak, p.streak);
        FX.text((mid2.left + mid2.right) / 2, mid2.top, `+${100 + Math.min(4, p.streak - 1) * 20}`, p.color, 44);
        setMood(p, 'happy'); Scene.cheer(0.8);
        G.done = m.found;
        m.open = []; m.lock = false; updMemBar(); updProgress();
        if (m.found >= m.pairs.length) setTimeout(finish, 900);
        else if (G.n > 1) flashMsg(`🎉 ${p.name} 再翻一次！`);
      }, 520);
    } else {
      setTimeout(() => {
        if (!G || G.mem !== m) return;
        SFX.play.wrong(); [a, b].forEach(x => { x.el.classList.add('nope'); });
        p.streak = 0; p.wrong++; setMood(p, 'hit', 0.9);
        setTimeout(() => {
          if (!G || G.mem !== m) return;
          [a, b].forEach(x => x.el.classList.remove('open', 'nope'));
          m.open = []; m.lock = false;
          if (G.n > 1) { m.turn = (m.turn + 1) % G.n; memTurnBanner(); } else updMemBar();
        }, 650);
      }, 700);
    }
  }

  function relayout() { if (G && G.mode === 'memory') layoutMemory(); else fitAll(); }
  window.addEventListener('resize', () => setTimeout(relayout, 80));

  // ================= 結束與頒獎 =================
  function finish() {
    if (!G || G.phase === 'end') return;
    G.phase = 'end'; clearInterval(tick);
    try { speechSynthesis.cancel(); } catch (e) {}
    SFX.musicStop(); SFX.play.whistle();
    flashMsg('🏁 挑戰結束！');
    setTimeout(showPodium, 1300);
  }
  function statLine(p) {
    if (G.mode === 'memory') return `配對 ${p.correct} 對${G.n === 1 ? `・翻了 ${G.mem.tries} 次` : ''}`;
    const sec = p.fin ? `・${Math.round((p.finAt - G.t0) / 1000)} 秒完成` : '';
    return `完成 ${p.qi} / ${p.total} ${MODES[G.mode].unit}${sec}`;
  }
  function showPodium() {
    const ranked = G.players.slice().sort((a, b) => (b.score - a.score) || (b.correct - a.correct) || ((a.finAt || 9e15) - (b.finAt || 9e15)));
    let rank = 0, prev = null;
    ranked.forEach((p, k) => { if (!prev || p.score !== prev.score || p.correct !== prev.correct) rank = k + 1; p.rank = rank; prev = p; });
    const box = $('#pods'); clearMinis(box); box.innerHTML = '';
    const order = (ranked.length >= 3 ? [ranked[1], ranked[0], ranked[2], ranked[3]] : [ranked[1], ranked[0]]).filter(Boolean);
    order.forEach(p => {
      const d = document.createElement('div'); d.className = `pod r${Math.min(4, p.rank)}`; d.style.setProperty('--pc', p.color);
      const medal = G.n === 1 ? '🌟' : ['🥇', '🥈', '🥉', '🎖️'][Math.min(3, p.rank - 1)];
      d.innerHTML = `<canvas></canvas><div class="pn">${medal} ${esc(p.name)}</div><div class="ps">${p.score} 分</div>
        <div class="blk">${G.n === 1 ? '★' : p.rank}</div><div class="stat">${statLine(p)}</div>`;
      box.appendChild(d);
      addMini(d.querySelector('canvas'), () => p.type, p.color, () => p.rank === 1 ? 'happy' : 'idle');
    });
    const top = ranked[0];
    $('#pod-sub').textContent = G.n === 1 ? `${MODES[G.mode].name}：${statLine(top)}，太厲害了！`
      : (ranked[1].score === top.score && ranked[1].correct === top.correct ? '平手！大家都好棒！' : `恭喜 ${top.name} 拿下冠軍！`);
    overlay('podium', true);
    SFX.play.fanfare();
    G.ranked = ranked;
    $('#btn-board-pod').style.display = G.cloud ? '' : 'none';
    if (G.cloud && !G.uploaded) uploadResults(); else $('#pod-upload').textContent = G.cloud ? '' : '💡 這次用的是首頁題目（00000／九九乘法／貼上的題目），成績不上傳雲端';
    domConfetti($('#podium'), 90);
  }
  async function uploadResults() {
    const el = $('#pod-upload');
    if (!Platform.ready()) { el.textContent = '💡 雲端後台還沒設定好，這次成績沒有上傳'; return; }
    el.textContent = '☁️ 正在上傳成績…';
    const modeTxt = `${MODES[G.mode].name.slice(2).trim()}・${G.n}${G.team ? '組' : '人'}`;
    const sec = Math.round((Date.now() - (G.t0 || Date.now())) / 1000);
    const records = G.ranked.map(p => {
      const wrongTxt = p.wrongQs.length ? p.wrongQs.slice(0, 6).join('、') : '全對無失誤';
      const rankTxt = G.n === 1 ? `🌟 ${statLine(p)}（${modeTxt}）` : `${['🥇 冠軍', '🥈 亞軍', '🥉 季軍', '🎖️ 第4名'][Math.min(3, p.rank - 1)]}（${modeTxt}）`;
      return { seatNo: '-', playerName: p.name, score: p.score, correctCount: p.correct, wrongCount: p.wrong, maxCombo: p.maxStreak, durationSeconds: sec,
        rankTitle: `${rankTxt}||${G.title}||${wrongTxt}`, topicSummary: G.title, wrongDetails: wrongTxt };
    });
    const r = await Platform.uploadBatch(G.code, records);
    if (r.ok) { G.uploaded = true; el.textContent = `✅ ${records.length} ${G.team ? '組' : '位'}的成績已上傳到代碼 [${G.code}] 排行榜`; }
    else { el.innerHTML = `⚠️ 成績還沒上傳（${esc(r.msg)}）<button type="button" id="btn-reupload">🔁 再上傳一次</button>`; $('#btn-reupload').addEventListener('click', uploadResults); }
  }
  function domConfetti(host, n) {
    host.querySelectorAll('.cf').forEach(e => e.remove());
    const cols = ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#da77f2', '#ffa94d'];
    for (let k = 0; k < n; k++) {
      const e = document.createElement('i'); e.className = 'cf';
      e.style.cssText = `left:${Math.random() * 100}%;background:${cols[k % cols.length]};animation-delay:${Math.random() * 2.5}s;animation-duration:${2.6 + Math.random() * 2.4}s;--r:${(Math.random() * 2 - 1) * 720}deg;width:${8 + Math.random() * 8}px;height:${5 + Math.random() * 5}px;`;
      host.appendChild(e);
    }
  }
  function endChallenge() {
    if (!G) return goHome();
    overlay('countdown', false);
    if (G.phase === 'end') return;
    const any = G.players.some(p => p.correct > 0 || p.qi > 0);
    if (G.phase === 'play' && any) { finish(); return; }
    goHome();
  }
  function goHome() {
    clearInterval(tick); SFX.musicStop();
    try { speechSynthesis.cancel(); } catch (e) {}
    ['ready', 'countdown', 'podium'].forEach(o => overlay(o, false));
    G = null; $('#stage').innerHTML = '';
    show('home'); renderHome();
  }
  function playAgain() {
    overlay('podium', false);
    const content = buildContent(G.mode, G.bank, G.qn);
    if (content.err) { toast(content.err); return goHome(); }
    G.content = content; G.done = 0; G.replay = true; G.phase = 'ready';
    G.players.forEach(p => Object.assign(p, { score: 0, correct: 0, wrong: 0, streak: 0, maxStreak: 0, qi: 0, fin: false, finAt: 0, wrongQs: [], mood: 'idle' }));
    buildStage();
    relayout();
    openReady();
  }
  function updTopIcons() {
    $('#btn-sfx').classList.toggle('off', !SFX.sfxOn); $('#btn-sfx').textContent = SFX.sfxOn ? '🔊' : '🔇';
    $('#btn-music').classList.toggle('off', !SFX.musicOn);
  }

  // ---------- 初始化 ----------
  Scene.init($('#bg'));
  Scene.setLayout({ players: [] });
  bindHome(); renderHome(); updTopIcons(); updFsLabels();
  $('#btn-sfx').addEventListener('click', () => { SFX.setSfx(!SFX.sfxOn); updTopIcons(); });
  $('#btn-music').addEventListener('click', () => { SFX.setMusic(!SFX.musicOn); updTopIcons(); });
  $('#btn-fs').addEventListener('click', toggleFs);
  $('#btn-zy').addEventListener('click', toggleZy);
  applyZy();
  Zhuyin.onChange(() => setTimeout(relayout, 50));
  holdButton($('#end-l'), 1000, endChallenge); holdButton($('#end-r'), 1000, endChallenge);
  holdButton($('#ready-end-l'), 1000, goHome); holdButton($('#ready-end-r'), 1000, goHome);
  holdButton($('#ready-start'), 1000, () => { if (!readyStarting) { readyStarting = true; SFX.play.go(); beginCountdown(); } });
  $('#ready-auto').addEventListener('click', () => { readyAuto = !readyAuto; updReadyUi(); if (readyAuto && readyState.every(Boolean) && !readyStarting) { readyStarting = true; setTimeout(beginCountdown, 500); } });
  $('#btn-again').addEventListener('click', playAgain);
  $('#btn-home').addEventListener('click', goHome);
  $('#btn-board-pod').addEventListener('click', () => Platform.openBoard(G && G.code));
  document.addEventListener('pointerdown', () => SFX.init(), { once: true });
  { const sp = new URLSearchParams(location.search); const uc = sp.get('code'); if (uc && /^\d{5}$/.test(uc)) { CFG.bank = 'code'; CFG.code = uc; } const um = sp.get('mode'); if (MODES[um]) CFG.mode = um; saveCfg(); renderHome(); }
  if (CFG.bank === 'code' && /^\d{5}$/.test(CFG.code || '')) checkCode(CFG.code);

  // 測試／除錯用
  window.__ar = { get G() { return G; }, CFG, startSession, endChallenge, goHome, beginCountdown, finish, flipCard };
})();
