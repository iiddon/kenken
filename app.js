/* KenKen iiddon — aplikasi */
(function () {
  'use strict';
  const APP_VERSION = 4;
  const APP_DATE = '12 Des 2026';
  const STORE_KEY = 'kenken-iiddon';
  const SCHEMA = 1;
  const LEVELS = ['mudah', 'sedang', 'sulit', 'ahli'];
  const LEVEL_NAME = { mudah: 'Mudah', sedang: 'Sedang', sulit: 'Sulit', ahli: 'Ahli' };
  const HINT_QUOTA = { mudah: 5, sedang: 3, sulit: 3, ahli: 2 };
  const DAILY = { sizes: [8, 5, 6, 7, 6, 7, 6], levels: ['sulit', 'sedang', 'sedang', 'sedang', 'sulit', 'sulit', 'sulit'] };
  const THEMES = window.KK_THEMES;
  const K = window.KenKen;
  const $ = (id) => document.getElementById(id);
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------- Penyimpanan ----------------
  function defaults() {
    return {
      schema: SCHEMA,
      settings: { theme: 'indigo', haptics: true, showTimer: true, autoConflict: true, highlightRC: true, highlightSame: true, size: 6, level: 'sedang' },
      current: null,
      dailyGame: null,
      stats: {},
      history: [],
      totals: { wins: 0, time: 0, hints: 0 },
      daily: { streak: 0, best: 0, last: null }
    };
  }
  function migrate(d) {
    const base = defaults();
    if (!d || typeof d !== 'object') return base;
    // schema 0 (belum ada) → 1: lengkapi kunci yang hilang
    const out = Object.assign(base, d);
    out.settings = Object.assign(defaults().settings, d.settings || {});
    out.totals = Object.assign(defaults().totals, d.totals || {});
    out.daily = Object.assign(defaults().daily, d.daily || {});
    if (!Array.isArray(out.history)) out.history = [];
    if (!out.stats || typeof out.stats !== 'object') out.stats = {};
    [out.current, out.dailyGame].forEach((g) => {
      if (!g) return;
      if (!Array.isArray(g.notes)) g.notes = new Array(g.n * g.n).fill(0);
      if (!Array.isArray(g.hinted)) g.hinted = [];
      if (!Array.isArray(g.undo)) g.undo = [];
      if (!Array.isArray(g.redo)) g.redo = [];
    });
    out.schema = SCHEMA;
    return out;
  }
  let S;
  try { S = migrate(JSON.parse(localStorage.getItem(STORE_KEY))); } catch (e) { S = defaults(); }
  let saveTimer = null;
  function saveNow() { clearTimeout(saveTimer); saveTimer = null; try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* penyimpanan penuh: abaikan */ } }
  function save() { if (!saveTimer) saveTimer = setTimeout(saveNow, 250); }

  // ---------------- Util ----------------
  const fmtTime = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0'); };
  const dateKey = (d) => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dateKey(d); };
  const dailyConf = () => { const wd = new Date().getDay(); return { n: DAILY.sizes[wd], level: DAILY.levels[wd] }; };
  const buzz = () => { if (S.settings.haptics && navigator.vibrate) try { navigator.vibrate(8); } catch (e) {} };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const filledCount = (g) => g.values.filter(Boolean).length;
  const currentStreak = () => (S.daily.last === dateKey() || S.daily.last === yesterdayKey()) ? S.daily.streak : 0;

  // ---------------- Tema & ornamen ----------------
  const ORN = {
    square: ['s', '<rect x="3" y="3" width="18" height="18" rx="4"/>'],
    petal: ['f', '<path d="M12 2c4 4 4 12 0 20c-4-8-4-16 0-20z"/>'],
    bubble: ['s', '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="8.5" r="2"/>'],
    leaf: ['s', '<path d="M4 20C4 10 10 4 20 4c0 10-6 16-16 16zM4 20L14 10"/>'],
    ring: ['s', '<circle cx="12" cy="12" r="8"/>'],
    sparkle: ['f', '<path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/>'],
    dot: ['f', '<circle cx="12" cy="12" r="5"/>'],
    drop: ['f', '<path d="M12 3s-6 7-6 11a6 6 0 0012 0c0-4-6-11-6-11z"/>'],
    star: ['f', '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'],
    snow: ['s', '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/>'],
    triangle: ['s', '<path d="M12 4l9 16H3z"/>'],
    heart: ['f', '<path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6-8 11-8 11z"/>'],
    wave: ['s', '<path d="M1 12c3-4 6-4 9 0s6 4 9 0"/>'],
    plus: ['s', '<path d="M12 4v16M4 12h16"/>'],
    zigzag: ['s', '<path d="M2 15l4-6 4 6 4-6 4 6"/>'],
    diamond: ['s', '<path d="M12 2l8 10-8 10-8-10z"/>']
  };
  function ornShape(t, x, y, size, rot) {
    const [mode, body] = ORN[t.orn] || ORN.dot;
    const paint = mode === 'f' ? 'fill="' + t.ornColor + '" stroke="none"' : 'fill="none" stroke="' + t.ornColor + '" stroke-width="2.4"';
    return '<svg x="' + x + '%" y="' + y + '%" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" overflow="visible"><g transform="rotate(' + rot + ' 12 12)" ' + paint + ' stroke-linecap="round" stroke-linejoin="round">' + body + '</g></svg>';
  }
  function ornLayer(t, count, seedStr, scale) {
    let s = K.hashStr(seedStr);
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    let out = '';
    for (let i = 0; i < count; i++) {
      // sebar merata: kolom & baris acak di grid kasar, condong ke tepi
      const gx = i % 4, gy = Math.floor(i / 4) % 5;
      const x = Math.round((gx * 25 + rnd() * 22) * 10) / 10 - 2;
      const y = Math.round((gy * 20 + rnd() * 18) * 10) / 10 - 2;
      out += ornShape(t, x, y, Math.round((16 + rnd() * 30) * scale), Math.round(rnd() * 360));
    }
    return out;
  }
  function themeById(id) { return THEMES.find((t) => t.id === id) || THEMES[0]; }
  function applyTheme(id) {
    const t = themeById(id);
    const r = document.documentElement.style;
    const map = { bg: 'bg', surface: 'surface', ink: 'ink', muted: 'muted', accent: 'accent', onAccent: 'onAccent', user: 'user', sel: 'sel', tint: 'tint', line: 'line', cage: 'cage', bad: 'bad', badBg: 'badBg', good: 'good' };
    Object.keys(map).forEach((k) => r.setProperty('--' + map[k], t[k]));
    r.setProperty('--winBg', t.dark ? t.surface : t.ink);
    r.setProperty('--winFg', t.dark ? t.ink : '#FFFFFF');
    r.setProperty('--soft', t.dark ? 'rgba(0,0,0,.35)' : 'rgba(35,36,79,.12)');
    document.body.classList.toggle('dark', !!t.dark);
    document.querySelector('meta[name="theme-color"]').setAttribute('content', t.bg);
    $('orn').innerHTML = ornLayer(t, 20, t.id, 1);
    if (window.TemaHidup) TemaHidup.apply({ id: t.id, name: t.name, dark: !!t.dark, bg: t.bg, ink: t.ink, acc: t.accent, conf: t.conf });
  }
  function unlockedCount() { return Math.min(THEMES.length, 5 + Math.floor(S.totals.wins / 2)); }
  function winsToUnlock(i) { return Math.max(0, (i - 4) * 2 - S.totals.wins); }

  // ---------------- Navigasi layar ----------------
  let screen = null;
  const stack = [];
  const onShow = {};
  function show(name, dir) {
    if (name === screen) return;
    const prev = screen && $('s-' + screen);
    const next = $('s-' + name);
    if (prev) prev.classList.remove('active', 'enter', 'enter-back');
    if (screen === 'win') confettiRun++;
    next.classList.remove('enter', 'enter-back');
    next.classList.add('active');
    if (prev && !reduceMotion()) { void next.offsetWidth; next.classList.add(dir === 'back' ? 'enter-back' : 'enter'); }
    screen = name;
    if (onShow[name]) onShow[name]();
    if (name === 'home' && pendingReload) location.reload();
  }
  function go(name) { if (screen && screen !== name) stack.push(screen); show(name, 'fwd'); }
  function goBack() { const p = stack.pop() || 'home'; show(p, 'back'); }
  function goHome() { stack.length = 0; show('home', 'back'); }

  // ---------------- Dialog & lembar ----------------
  let dlgResolve = null;
  function confirmDlg(title, text, okLabel, cancelLabel) {
    return new Promise((res) => {
      if (dlgResolve) dlgResolve(false);
      dlgResolve = res;
      $('dlgTitle').textContent = title;
      $('dlgText').textContent = text;
      $('dlgOk').textContent = okLabel || 'OK';
      $('dlgCancel').textContent = cancelLabel || 'Batal';
      $('dlg').hidden = false; $('dlgScrim').hidden = false;
      setTimeout(() => $('dlgCancel').focus(), 30);
    });
  }
  function closeDlg(val) {
    $('dlg').hidden = true; $('dlgScrim').hidden = true;
    const r = dlgResolve; dlgResolve = null; if (r) r(val);
  }
  $('dlgOk').addEventListener('click', () => closeDlg(true));
  $('dlgCancel').addEventListener('click', () => closeDlg(false));
  $('dlgScrim').addEventListener('click', () => closeDlg(false));
  const dlgOpen = () => !$('dlg').hidden;
  function openSheet() { $('sheet').hidden = false; $('sheetScrim').hidden = false; }
  function closeSheet() { $('sheet').hidden = true; $('sheetScrim').hidden = true; }
  const sheetOpen = () => !$('sheet').hidden;
  $('sheetScrim').addEventListener('click', closeSheet);

  // ---------------- Tombol kembali (Android) ----------------
  // Dua lapis pengaman, sama seperti Slitherlink: entri riwayat (history) + CloseWatcher.
  // Dipasang saat halaman tampil, lalu diperkuat setiap ada sentuhan pengguna yang sah.
  const GID = Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  // Dibuka di dalam Arena Logika: tombol kembali diatur oleh Arena
  const IN_ARENA=(()=>{try{return window.self!==window.top}catch(_){return true}})();

  const hasCW = typeof window.CloseWatcher === 'function';
  let watcher = null, exiting = false;
  function guard(gesture) {
    if (exiting || IN_ARENA) return;
    try {
      const st = history.state, ok = st && st.kk === GID;
      if (!ok || (gesture && !st.a)) history.pushState({ kk: GID, a: gesture ? 1 : 0 }, '');
    } catch (e) {}
    armCW();
  }
  function armCW() {
    if (watcher || exiting || IN_ARENA || !hasCW) return;
    try {
      watcher = new CloseWatcher();
      watcher.onclose = () => { watcher = null; handleBack(); setTimeout(armCW, 0); };
    } catch (e) { watcher = null; }
  }
  ['click', 'touchend', 'pointerup', 'keydown'].forEach((ev) => document.addEventListener(ev, () => guard(true), { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') guard(false); });
  window.addEventListener('pageshow', () => guard(false));
  window.addEventListener('popstate', () => {
    if (exiting) { try { history.back(); } catch (e) {} return; }
    handleBack();
    guard(false);
  });
  if (IN_ARENA) window.addEventListener('message', (e) => { if (e.source === parent && e.data && e.data.type === 'arena-back') handleBack(); });
  async function handleBack() {
    if (dlgOpen()) { closeDlg(false); return; }
    if (sheetOpen()) { closeSheet(); return; }
    if (!$('hintCard').hidden) { closeHint(); return; }
    if (screen === 'game') {
      const ok = await confirmDlg('Keluar dari permainan?', G && !G.done ? 'Progres papan ini tersimpan. Kamu bisa lanjut lagi dari Beranda.' : 'Kamu akan kembali ke Beranda.', 'Keluar');
      if (ok) goHome();
      return;
    }
    if (screen === 'win') { goHome(); return; }
    if (screen !== 'home') { goBack(); return; }
    if(IN_ARENA){try{parent.postMessage({type:'arena-exit'},'*');}catch(_){}return;}
    const ok = await confirmDlg('Keluar dari KenKen?', 'Progres kamu tersimpan otomatis.', 'Keluar');
    if (ok) exitApp();
  }
  function exitApp() {
    saveNow();
    exiting = true;
    if (watcher) { try { watcher.destroy(); } catch (e) {} watcher = null; }
    try { history.back(); } catch (e) {}
    setTimeout(() => {
      if (document.visibilityState === 'visible') {
        try { window.close(); } catch (e) {}
        toast('Tekan tombol kembali sekali lagi untuk keluar.');
        setTimeout(() => { exiting = false; }, 3500);
      }
    }, 700);
  }
  let toastTimer = null;
  function toast(text) {
    const t = $('toast');
    t.textContent = text; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  // ---------------- Generator (Web Worker) ----------------
  let worker = null, reqId = 0;
  const pending = {};
  try {
    worker = new Worker('engine.js');
    worker.onmessage = (e) => { const p = pending[e.data.id]; if (p) { delete pending[e.data.id]; p(e.data.puz); } };
    worker.onerror = () => { worker = null; };
  } catch (e) { worker = null; }
  function generate(n, level, seed) {
    return new Promise((res) => {
      if (worker) {
        const id = ++reqId;
        pending[id] = res;
        worker.postMessage({ id, n, level, seed });
        setTimeout(() => { if (pending[id]) { delete pending[id]; res(K.generate(n, level, seed)); } }, 20000);
      } else {
        setTimeout(() => res(K.generate(n, level, seed)), 30);
      }
    });
  }
  async function withLoading(promise) {
    const t = setTimeout(() => { $('loading').hidden = false; }, 160);
    try { return await promise; } finally { clearTimeout(t); $('loading').hidden = true; }
  }

  // ---------------- Papan (render) ----------------
  function cageMap(g) {
    const owner = new Array(g.n * g.n);
    g.cages.forEach((c, ci) => c.cells.forEach((i) => (owner[i] = ci)));
    return owner;
  }
  function buildBoard(el, g, opts) {
    opts = opts || {};
    const n = g.n, owner = cageMap(g);
    el.className = 'board' + (opts.mini ? ' mini' : '');
    el.style.setProperty('--n', n);
    el.innerHTML = '';
    const cells = [];
    const labelAt = {};
    g.cages.forEach((c) => { labelAt[Math.min.apply(null, c.cells)] = K.cageLabel(c); });
    for (let i = 0; i < n * n; i++) {
      const r = Math.floor(i / n), c = i % n;
      const cell = document.createElement(opts.mini ? 'div' : 'button');
      let cls = 'cell';
      if (c === n - 1) cls += ' lc'; else if (owner[i + 1] !== owner[i]) cls += ' tr';
      if (r === n - 1) cls += ' lr'; else if (owner[i + n] !== owner[i]) cls += ' tb';
      cell.className = cls;
      if (!opts.mini) {
        cell.type = 'button';
        cell.dataset.i = i;
        cell.setAttribute('role', 'gridcell');
      }
      let lbl = null;
      if (labelAt[i] !== undefined) { lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.textContent = labelAt[i]; cell.appendChild(lbl); }
      const val = document.createElement('span'); val.className = 'val'; cell.appendChild(val);
      const notes = document.createElement('span'); notes.className = 'notes'; notes.hidden = true; cell.appendChild(notes);
      el.appendChild(cell);
      cells.push({ el: cell, lbl, val, notes, v: -1, nm: -1 });
    }
    return cells;
  }
  function sizeBoard(el, cells, n, px) {
    const cw = px < 160 ? 2 : n >= 8 ? 2 : 3;
    const s = Math.max(60, Math.floor(px));
    el.style.setProperty('--bs', s + 'px');
    el.style.setProperty('--cw', cw + 'px');
    const cell = (s - 2 * cw) / n;
    const vf = cell * (px < 360 ? 0.42 : n >= 8 ? 0.56 : 0.52);
    const lf = Math.max(px < 160 ? 5 : 9, Math.min(15, cell * 0.2));
    el.style.setProperty('--vf', vf.toFixed(1) + 'px');
    el.style.setProperty('--lf', lf.toFixed(1) + 'px');
    el.style.setProperty('--nf', Math.max(7, cell * 0.19).toFixed(1) + 'px');
    // label harus muat di dalam kotak
    cells.forEach((c) => {
      if (!c.lbl) return;
      const chars = c.lbl.textContent.length;
      const fit = (cell - 6) / (chars * 0.62);
      c.lbl.style.fontSize = fit < lf ? Math.max(5, fit).toFixed(1) + 'px' : '';
    });
  }
  function paintCell(c, v, nm, anim) {
    if (c.v !== v) {
      c.val.textContent = v ? v : '';
      if (anim && v && !reduceMotion()) { c.val.classList.remove('pop'); void c.val.offsetWidth; c.val.classList.add('pop'); }
      c.v = v;
    }
    const showNotes = !v && nm;
    if (c.nm !== (showNotes ? nm : 0)) {
      c.nm = showNotes ? nm : 0;
      c.notes.hidden = !showNotes;
      if (showNotes) { let h = ''; for (let k = 1; k <= 9; k++) h += '<span>' + (nm & (1 << k) ? k : '') + '</span>'; c.notes.innerHTML = h; }
    }
  }
  function renderMini(wrap, g, opts) {
    const px = Math.min(wrap.clientWidth || 116, wrap.clientHeight || wrap.clientWidth || 116);
    const el = document.createElement('div');
    const cells = buildBoard(el, g, { mini: true });
    cells.forEach((c, i) => paintCell(c, (opts && opts.solved) ? g.solution[i] : g.values[i], 0, false));
    sizeBoard(el, cells, g.n, px);
    if (opts && opts.solved) el.style.setProperty('--user', 'var(--good)');
    wrap.innerHTML = '';
    wrap.appendChild(el);
  }

  // ---------------- Permainan ----------------
  let G = null;        // objek game aktif (referensi ke S.current / S.dailyGame)
  let cells = [];
  let sel = -1;
  let notesMode = false;
  let hintShown = null;
  let wrongMarks = [];
  let ro = null;

  function newGameObj(puz, daily) {
    const N = puz.n * puz.n;
    return { n: puz.n, level: puz.level, daily: daily || null, cages: puz.cages, solution: puz.solution, values: new Array(N).fill(0), notes: new Array(N).fill(0), time: 0, hints: 0, hinted: [], undo: [], redo: [], done: false, created: Date.now() };
  }
  function statKey(n, level) { return n + '-' + level; }
  function statOf(n, level) { const k = statKey(n, level); return S.stats[k] || (S.stats[k] = { played: 0, won: 0, best: 0, total: 0, hints: 0 }); }

  async function startNew(n, level) {
    const puz = await withLoading(generate(n, level, 'g' + Date.now() + Math.random()));
    S.current = newGameObj(puz, null);
    statOf(n, level).played++;
    S.settings.size = n; S.settings.level = level;
    saveNow();
    openGame('current');
  }
  async function startDaily() {
    const key = dateKey();
    if (!S.dailyGame || S.dailyGame.daily !== key) {
      const conf = dailyConf();
      const puz = await withLoading(generate(conf.n, conf.level, 'daily-' + key));
      S.dailyGame = newGameObj(puz, key);
      statOf(conf.n, conf.level).played++;
      saveNow();
    }
    if (S.dailyGame.done) { G = S.dailyGame; G.slot = 'dailyGame'; showWin(true); return; }
    openGame('dailyGame');
  }
  function openGame(slot) {
    G = S[slot];
    Object.defineProperty(G, 'slot', { value: slot, enumerable: false, configurable: true, writable: true });
    notesMode = false;
    closeHint();
    wrongMarks = [];
    cells = buildBoard($('board'), G, {});
    cells.forEach((c, i) => paintCell(c, G.values[i], G.notes[i], false));
    $('gameTitle').textContent = (G.daily ? 'Harian · ' : '') + G.n + '×' + G.n + ' · ' + LEVEL_NAME[G.level];
    buildPad();
    sel = G.values.findIndex((v) => !v);
    if (sel < 0) sel = 0;
    stack.length = 0;
    if (screen !== 'game') { stack.push('home'); show('game', 'fwd'); } else onShow.game();
    layoutBoard();
    refresh();
  }
  onShow.game = () => { layoutBoard(); updateTimer(); };

  function buildPad() {
    const pad = $('pad');
    pad.innerHTML = '';
    for (let v = 1; v <= G.n; v++) {
      const b = document.createElement('button');
      b.className = 'key'; b.type = 'button'; b.dataset.v = v; b.textContent = v;
      b.setAttribute('aria-label', 'Angka ' + v);
      pad.appendChild(b);
    }
    layoutPad();
  }
  function isWide() { return window.matchMedia('(min-width: 640px) and (min-aspect-ratio: 5/4)').matches; }
  function layoutPad() {
    if (!G) return;
    const n = G.n, pad = $('pad');
    let pc;
    if (isWide()) pc = window.innerHeight <= 520 ? Math.min(n, 5) : (n <= 4 ? 2 : 3);
    else pc = n <= 6 ? n : Math.ceil(n / 2);
    pad.style.setProperty('--pc', pc);
    pad.classList.toggle('two', !isWide() && n > 6);
  }
  function layoutBoard() {
    if (!G || screen !== 'game') return;
    const w = $('boardWrap');
    const s = Math.min(w.clientWidth, w.clientHeight);
    if (s > 0) sizeBoard($('board'), cells, G.n, s);
  }
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(() => { layoutBoard(); });
    ro.observe($('boardWrap'));
  }
  window.addEventListener('resize', () => { layoutPad(); layoutBoard(); if (screen === 'home') renderHome(); });

  function conflicts() {
    const n = G.n, out = new Set(), v = G.values;
    if (!S.settings.autoConflict) return out;
    for (let line = 0; line < n; line++) {
      const rowSeen = {}, colSeen = {};
      for (let k = 0; k < n; k++) {
        const a = line * n + k, b = k * n + line;
        if (v[a]) { if (rowSeen[v[a]] !== undefined) { out.add(a); out.add(rowSeen[v[a]]); } else rowSeen[v[a]] = a; }
        if (v[b]) { if (colSeen[v[b]] !== undefined) { out.add(b); out.add(colSeen[v[b]]); } else colSeen[v[b]] = b; }
      }
    }
    return out;
  }
  function badCages() {
    const bad = new Set();
    G.cages.forEach((c, ci) => {
      const vals = c.cells.map((i) => G.values[i]);
      if (vals.every(Boolean) && !K.opOk(c.op, c.target, vals)) bad.add(ci);
    });
    return bad;
  }
  function refresh() {
    if (!G) return;
    const n = G.n, conf = conflicts(), bad = badCages();
    const sr = sel >= 0 ? Math.floor(sel / n) : -1, sc = sel >= 0 ? sel % n : -1;
    const sv = sel >= 0 ? G.values[sel] : 0;
    const hintCell = hintShown ? hintShown.cell : -1;
    const owner = cageMap(G);
    cells.forEach((c, i) => {
      const r = Math.floor(i / n), col = i % n, el = c.el;
      el.classList.toggle('sel', i === sel);
      el.classList.toggle('rc', S.settings.highlightRC && i !== sel && (r === sr || col === sc));
      el.classList.toggle('same', S.settings.highlightSame && !!sv && i !== sel && G.values[i] === sv);
      el.classList.toggle('conf', conf.has(i));
      el.classList.toggle('wrong', wrongMarks.includes(i));
      el.classList.toggle('hinted', i === hintCell);
      if (c.lbl) c.lbl.classList.toggle('bad', bad.has(owner[i]));
      const v = G.values[i];
      el.setAttribute('aria-label', 'Baris ' + (r + 1) + ' kolom ' + (col + 1) + (v ? ', angka ' + v : ', kosong') + (c.lbl ? ', kandang ' + c.lbl.textContent : ''));
    });
    // tombol angka yang sudah lengkap
    const counts = {};
    G.values.forEach((v) => { if (v) counts[v] = (counts[v] || 0) + 1; });
    $('pad').querySelectorAll('.key').forEach((k) => k.classList.toggle('full', (counts[k.dataset.v] || 0) >= n));
    $('pad').classList.toggle('noting', notesMode);
    // progres
    const f = filledCount(G), N = n * n;
    $('gameSub').textContent = f + ' / ' + N + ' terisi';
    $('gameBar').style.width = (f / N * 100) + '%';
    // alat
    $('tUndo').disabled = !G.undo.length || G.done;
    $('tRedo').disabled = !G.redo.length || G.done;
    $('tNotes').setAttribute('aria-pressed', String(notesMode));
    $('tNotesLbl').textContent = notesMode ? 'Catatan: on' : 'Catatan';
    const left = hintsLeft();
    $('hintBadge').textContent = left;
    $('hintBadge').hidden = false;
    $('timerBox').hidden = !S.settings.showTimer;
    // status
    let msg = '', cls = '';
    if (sel >= 0 && conf.has(sel)) {
      const v = G.values[sel];
      let inRow = false;
      for (let k = 0; k < n; k++) if (sr * n + k !== sel && G.values[sr * n + k] === v) inRow = true;
      msg = 'Angka ' + v + ' muncul dua kali di ' + (inRow ? 'baris ' + (sr + 1) : 'kolom ' + (sc + 1)) + '.'; cls = 'bad';
    } else if (sel >= 0 && bad.has(owner[sel])) {
      const c = G.cages[owner[sel]];
      msg = 'Kandang ' + K.cageLabel(c) + ' belum pas. Cek lagi angkanya.'; cls = 'bad';
    } else if (f === N && !G.done) {
      msg = 'Papan sudah penuh, tapi masih ada yang belum tepat.'; cls = 'bad';
    } else if (notesMode) {
      msg = 'Mode catatan: angka masuk sebagai catatan kecil.';
    } else if (sel >= 0 && !G.values[sel]) {
      msg = 'Ketuk angka untuk mengisi kotak ini.';
    } else {
      msg = 'Pilih kotak, lalu ketuk angka.';
    }
    if (statusOverride && Date.now() < statusOverride.until) { msg = statusOverride.text; cls = statusOverride.cls || ''; }
    const st = $('status');
    if (st.textContent !== msg) st.textContent = msg;
    st.className = 'status' + (cls ? ' ' + cls : '');
  }
  let statusOverride = null;
  function flashStatus(text, cls, ms) { statusOverride = { text, cls, until: Date.now() + (ms || 2600) }; refresh(); setTimeout(refresh, (ms || 2600) + 30); }
  function hintsLeft() { const q = G.daily ? 3 : HINT_QUOTA[G.level]; return Math.max(0, q - G.hints); }

  // Aksi dengan undo
  function commit(changes) {
    if (!changes.length) return;
    changes.forEach(([i, , , nv, nn]) => { G.values[i] = nv; G.notes[i] = nn; });
    G.undo.push(changes);
    if (G.undo.length > 400) G.undo.shift();
    G.redo = [];
    afterChange(changes, true);
  }
  function afterChange(changes, anim) {
    changes.forEach(([i]) => paintCell(cells[i], G.values[i], G.notes[i], anim && i === sel));
    wrongMarks = wrongMarks.filter((i) => !changes.some((c) => c[0] === i));
    refresh();
    save();
    checkWin();
  }
  function undo() {
    if (!G || G.done || !G.undo.length) return;
    const ch = G.undo.pop();
    ch.forEach(([i, ov, on]) => { G.values[i] = ov; G.notes[i] = on; });
    G.redo.push(ch);
    sel = ch[0][0];
    afterChange(ch, false);
    buzz();
  }
  function redo() {
    if (!G || G.done || !G.redo.length) return;
    const ch = G.redo.pop();
    ch.forEach(([i, , , nv, nn]) => { G.values[i] = nv; G.notes[i] = nn; });
    G.undo.push(ch);
    sel = ch[0][0];
    afterChange(ch, false);
    buzz();
  }
  function input(v, forceValue) {
    if (!G || G.done || sel < 0) return;
    buzz();
    const i = sel, n = G.n;
    if (notesMode && !forceValue) {
      if (G.values[i]) { flashStatus('Hapus angkanya dulu untuk menulis catatan.', '', 2000); return; }
      const nn = G.notes[i] ^ (1 << v);
      commit([[i, 0, G.notes[i], 0, nn]]);
      return;
    }
    if (G.values[i] === v) return;
    const ch = [[i, G.values[i], G.notes[i], v, 0]];
    const r = Math.floor(i / n), c = i % n;
    for (let k = 0; k < n; k++) {
      [r * n + k, k * n + c].forEach((j) => {
        if (j !== i && !G.values[j] && (G.notes[j] & (1 << v)) && !ch.some((x) => x[0] === j)) ch.push([j, 0, G.notes[j], 0, G.notes[j] & ~(1 << v)]);
      });
    }
    commit(ch);
  }
  function erase() {
    if (!G || G.done || sel < 0) return;
    const i = sel;
    if (G.values[i]) { buzz(); commit([[i, G.values[i], G.notes[i], 0, G.notes[i]]]); }
    else if (G.notes[i]) { buzz(); commit([[i, 0, G.notes[i], 0, 0]]); }
  }
  function autoNotes() {
    if (!G || G.done) return;
    const conf = conflicts();
    const vals = G.values.map((v, i) => (conf.has(i) ? 0 : v));
    const cand = K.candidates(G, vals);
    const ch = [];
    G.values.forEach((v, i) => { if (!v && G.notes[i] !== cand[i]) ch.push([i, 0, G.notes[i], 0, cand[i]]); });
    if (!ch.length) { flashStatus('Catatan sudah lengkap.', 'good'); return; }
    commit(ch);
    flashStatus('Catatan diisi untuk ' + ch.length + ' kotak.', 'good');
  }
  function checkBoard() {
    if (!G || G.done) return;
    wrongMarks = [];
    G.values.forEach((v, i) => { if (v && v !== G.solution[i]) wrongMarks.push(i); });
    if (wrongMarks.length) flashStatus(wrongMarks.length + ' angka belum tepat, sudah ditandai merah.', 'bad', 3200);
    else flashStatus(filledCount(G) ? 'Sejauh ini semua angka benar. Lanjutkan!' : 'Belum ada angka yang diisi.', 'good', 3200);
    setTimeout(() => { wrongMarks = []; refresh(); }, 3200);
  }
  async function restartBoard() {
    if (!G || G.done) return;
    const ok = await confirmDlg('Mulai ulang papan ini?', 'Semua angka dan catatan di papan ini akan dihapus. Waktu tetap berjalan.', 'Mulai ulang');
    if (!ok) return;
    const ch = [];
    G.values.forEach((v, i) => { if (v || G.notes[i]) ch.push([i, v, G.notes[i], 0, 0]); });
    if (ch.length) commit(ch);
  }
  async function newBoardFromGame() {
    if (!G) return;
    const n = G.n, level = G.level;
    if (!G.done && filledCount(G) > 0 && !G.daily) {
      const ok = await confirmDlg('Ganti dengan papan baru?', 'Papan ' + n + '×' + n + ' ' + LEVEL_NAME[level] + ' yang sedang dimainkan akan diganti.', 'Papan baru');
      if (!ok) return;
    }
    startNew(n, level);
  }

  // Petunjuk
  function doHint() {
    if (!G || G.done) return;
    const h = K.hint(G, G.values);
    if (!h) return;
    const free = h.kind === 'wrong' || G.hinted.includes(h.cell);
    if (!free && hintsLeft() <= 0) {
      hintShown = { cell: -1, value: 0 };
      $('hintText').textContent = 'Jatah petunjuk untuk papan ini sudah habis. Coba "Isi catatan" untuk melihat semua kemungkinan, atau "Cek papan" untuk menemukan angka yang salah.';
      $('hintMeta').textContent = '';
      $('hintApply').hidden = true;
      $('hintCard').hidden = false;
      refresh();
      return;
    }
    if (!free) { G.hinted.push(h.cell); G.hints++; save(); }
    sel = h.cell;
    hintShown = h;
    $('hintText').textContent = h.text;
    const left = hintsLeft();
    $('hintMeta').textContent = h.kind === 'wrong' ? 'Petunjuk untuk angka yang salah tidak memotong jatah.' : 'Sisa petunjuk: ' + left + (free ? ' · petunjuk ini sudah dibuka, jadi gratis' : '');
    $('hintApply').hidden = false;
    $('hintApply').textContent = h.kind === 'wrong' ? 'Hapus angka' : 'Isikan ' + h.value;
    $('hintCard').hidden = false;
    refresh();
  }
  function closeHint() { $('hintCard').hidden = true; hintShown = null; if (G) refresh(); }
  $('hintClose').addEventListener('click', closeHint);
  $('hintApply').addEventListener('click', () => {
    const h = hintShown;
    if (!h || h.cell < 0) { closeHint(); return; }
    sel = h.cell;
    closeHint();
    if (h.kind === 'wrong') erase(); else input(h.value, true);
  });

  // Menang
  function checkWin() {
    if (!G || G.done) return;
    for (let i = 0; i < G.values.length; i++) if (G.values[i] !== G.solution[i]) return;
    G.done = true;
    const st = statOf(G.n, G.level);
    const prevBest = st.best;
    st.won++; st.total += G.time; st.hints += G.hints;
    if (!st.best || G.time < st.best) st.best = G.time;
    const beforeUnlocked = unlockedCount();
    S.totals.wins++; S.totals.time += G.time; S.totals.hints += G.hints;
    S.history.unshift({ d: Date.now(), n: G.n, level: G.level, t: G.time, h: G.hints, daily: !!G.daily });
    S.history = S.history.slice(0, 60);
    if (G.daily) {
      if (S.daily.last !== G.daily) {
        S.daily.streak = S.daily.last === yesterdayKey() ? S.daily.streak + 1 : 1;
        S.daily.last = G.daily;
        S.daily.best = Math.max(S.daily.best, S.daily.streak);
      }
    }
    G.result = { record: !!prevBest && G.time < prevBest, first: !prevBest, unlocked: unlockedCount() > beforeUnlocked ? THEMES[unlockedCount() - 1].name : null };
    if (G.slot === 'current') S.current = G;
    saveNow();
    closeHint();
    refresh();
    setTimeout(() => showWin(false), reduceMotion() ? 0 : 450);
  }
  const CHEERS = ['Logikamu tajam sekali.', 'Semua kandang pas!', 'Hitunganmu rapi.', 'Kerja bagus, terus asah!', 'Satu papan lagi taklukkan.'];
  function showWin(revisit) {
    const g = G;
    $('winEyebrow').textContent = (g.daily ? 'Harian · ' : '') + g.n + '×' + g.n + ' · ' + LEVEL_NAME[g.level];
    $('winTitle').textContent = 'Papan selesai!';
    $('winCheer').textContent = CHEERS[Math.floor(Math.random() * CHEERS.length)];
    $('winTime').textContent = fmtTime(g.time);
    $('winHints').textContent = g.hints;
    if (g.daily) { $('winThird').textContent = currentStreak(); $('winThirdLbl').textContent = 'Seri hari'; }
    else { $('winThird').textContent = statOf(g.n, g.level).won; $('winThirdLbl').textContent = 'Menang ' + g.n + '×' + g.n; }
    const badges = [];
    const r = g.result || {};
    if (r.record) badges.push('Rekor baru untuk ' + g.n + '×' + g.n + ' ' + LEVEL_NAME[g.level]);
    if (r.first) badges.push('Kemenangan pertama di ' + g.n + '×' + g.n + ' ' + LEVEL_NAME[g.level]);
    if (r.unlocked) badges.push('Tema baru terbuka: ' + r.unlocked);
    if (!g.hints && !revisit) badges.push('Tanpa petunjuk');
    $('winBadges').innerHTML = badges.map((b) => '<span class="win-badge">' + esc(b) + '</span>').join('');
    $('winAgain').textContent = g.daily ? 'Main papan biasa' : 'Main lagi (' + g.n + '×' + g.n + ' ' + LEVEL_NAME[g.level] + ')';
    stack.length = 0;
    show('win', 'fwd');
    const vmin = Math.min(window.innerWidth, window.innerHeight);
    const wb = $('winBoard');
    const shortWide = window.innerHeight <= 500 && isWide();
    const px = shortWide ? Math.max(150, window.innerHeight * 0.62) : Math.max(150, Math.min(300, vmin * 0.62, window.innerHeight * 0.34));
    wb.style.width = (px + 20) + 'px'; wb.style.height = (px + 20) + 'px';
    const inner = document.createElement('div'); inner.style.width = px + 'px'; inner.style.height = px + 'px';
    wb.innerHTML = ''; wb.appendChild(inner);
    renderMini(inner, g, { solved: true });
    if (!revisit) confetti();
  }
  $('winAgain').addEventListener('click', () => { const g = G; startNew(g.n, g.level); });
  $('winHome').addEventListener('click', goHome);

  // Timer
  let lastTick = Date.now();
  function updateTimer() { if (G) $('timer').textContent = fmtTime(G.time); }
  setInterval(() => {
    const now = Date.now(), dt = (now - lastTick) / 1000; lastTick = now;
    if (!G || G.done || screen !== 'game' || document.hidden || dlgOpen() || sheetOpen()) return;
    G.time += Math.min(dt, 2);
    updateTimer();
    if (Math.floor(G.time) % 5 === 0) save();
  }, 1000);

  // Interaksi papan
  $('board').addEventListener('click', (e) => {
    const c = e.target.closest('.cell');
    if (!c || !G) return;
    sel = +c.dataset.i;
    if (hintShown && hintShown.cell !== sel) closeHint();
    refresh();
  });
  $('pad').addEventListener('click', (e) => { const k = e.target.closest('.key'); if (k) input(+k.dataset.v); });
  $('tUndo').addEventListener('click', undo);
  $('tRedo').addEventListener('click', redo);
  $('tErase').addEventListener('click', erase);
  $('tNotes').addEventListener('click', () => { notesMode = !notesMode; buzz(); refresh(); });
  $('tAuto').addEventListener('click', autoNotes);
  $('tCheck').addEventListener('click', checkBoard);
  $('tHint').addEventListener('click', doHint);
  $('gameBack').addEventListener('click', () => handleBack());
  $('menuBtn').addEventListener('click', openSheet);
  $('sheet').addEventListener('click', (e) => {
    const b = e.target.closest('.sheet-item'); if (!b) return;
    closeSheet();
    const a = b.dataset.act;
    if (a === 'auto') autoNotes();
    else if (a === 'check') checkBoard();
    else if (a === 'redo') redo();
    else if (a === 'restart') restartBoard();
    else if (a === 'new') newBoardFromGame();
    else if (a === 'theme') go('themes');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      // Di Chrome, Esc sudah ditangani CloseWatcher; di browser lain tangani di sini
      if (!hasCW && (screen !== 'home' || dlgOpen() || sheetOpen())) { e.preventDefault(); handleBack(); }
      return;
    }
    if (dlgOpen() || sheetOpen() || screen !== 'game' || !G) return;
    const n = G.n;
    if (/^[1-9]$/.test(e.key) && +e.key <= n) { input(+e.key); e.preventDefault(); }
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { erase(); e.preventDefault(); }
    else if (e.key.startsWith('Arrow')) {
      if (sel < 0) sel = 0;
      const r = Math.floor(sel / n), c = sel % n;
      if (e.key === 'ArrowUp') sel = ((r + n - 1) % n) * n + c;
      if (e.key === 'ArrowDown') sel = ((r + 1) % n) * n + c;
      if (e.key === 'ArrowLeft') sel = r * n + (c + n - 1) % n;
      if (e.key === 'ArrowRight') sel = r * n + (c + 1) % n;
      e.preventDefault(); refresh();
    } else if (e.key === 'n' || e.key === 'N') { notesMode = !notesMode; refresh(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.shiftKey ? redo() : undo(); e.preventDefault(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { redo(); e.preventDefault(); }
  });

  // ---------------- Beranda ----------------
  function renderHome() {
    const g = S.current && !S.current.done ? S.current : null;
    $('continueCard').hidden = !g;
    $('welcomeCard').hidden = !!g;
    if (g) {
      const f = filledCount(g), N = g.n * g.n;
      $('contTitle').textContent = g.n + '×' + g.n + ' · ' + LEVEL_NAME[g.level];
      $('contMeta').textContent = fmtTime(g.time) + ' · ' + f + ' / ' + N + ' terisi';
      $('contBar').style.width = (f / N * 100) + '%';
      requestAnimationFrame(() => renderMini($('contMini'), g));
    }
    const chips = $('sizeChips');
    if (!chips.children.length) {
      for (let n = 3; n <= 9; n++) { const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.dataset.n = n; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', n + ' kali ' + n); b.textContent = n; chips.appendChild(b); }
      LEVELS.forEach((l) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.l = l; b.setAttribute('role', 'radio'); b.textContent = LEVEL_NAME[l]; $('lvlSeg').appendChild(b); });
    }
    chips.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-checked', String(+b.dataset.n === S.settings.size)));
    $('lvlSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.l === S.settings.level)));
    $('startBtn').textContent = 'Mulai ' + S.settings.size + '×' + S.settings.size + ' ' + LEVEL_NAME[S.settings.level];
    const conf = dailyConf(), key = dateKey(), dg = S.dailyGame && S.dailyGame.daily === key ? S.dailyGame : null;
    const streak = currentStreak();
    const dc = $('dailyCard');
    dc.classList.toggle('done', !!(dg && dg.done));
    if (dg && dg.done) $('dailySub').textContent = 'Selesai hari ini · ' + fmtTime(dg.time) + ' · seri ' + streak + ' hari';
    else if (dg && filledCount(dg)) $('dailySub').textContent = 'Lanjutkan ' + conf.n + '×' + conf.n + ' · seri ' + streak + ' hari';
    else $('dailySub').textContent = 'Seri ' + streak + ' hari · papan ' + conf.n + '×' + conf.n + ' ' + LEVEL_NAME[conf.level];
  }
  onShow.home = renderHome;
  $('sizeChips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; S.settings.size = +b.dataset.n; buzz(); save(); renderHome(); });
  $('lvlSeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.settings.level = b.dataset.l; buzz(); save(); renderHome(); });
  $('startBtn').addEventListener('click', async () => {
    const g = S.current;
    if (g && !g.done && filledCount(g) > 0) {
      const ok = await confirmDlg('Mulai papan baru?', 'Papan ' + g.n + '×' + g.n + ' ' + LEVEL_NAME[g.level] + ' yang sedang dimainkan akan diganti.', 'Mulai baru');
      if (!ok) return;
    }
    startNew(S.settings.size, S.settings.level);
  });
  $('contBtn').addEventListener('click', () => openGame('current'));
  $('continueCard').querySelector('.mini-wrap').addEventListener('click', () => openGame('current'));
  $('dailyCard').addEventListener('click', startDaily);
  document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', goBack));

  // ---------------- Statistik ----------------
  let statSize = null;
  function renderStats() {
    const body = $('statsBody');
    if (!S.totals.wins && !Object.keys(S.stats).length) {
      body.innerHTML = '<div class="card empty"><p>Belum ada data. Selesaikan papan pertamamu untuk mulai mencatat rekor.</p><button class="btn btn-primary" id="statsStart">Mulai main</button></div>';
      $('statsStart').addEventListener('click', goHome);
      return;
    }
    const sizes = [3, 4, 5, 6, 7, 8, 9].filter((n) => LEVELS.some((l) => S.stats[statKey(n, l)]));
    if (statSize === null || !sizes.includes(statSize)) statSize = sizes.includes(S.settings.size) ? S.settings.size : sizes[0];
    let h = '<div class="tiles">' +
      '<div class="card tile"><b>' + S.totals.wins + '</b><span>Papan selesai</span></div>' +
      '<div class="card tile"><b>' + fmtTime(S.totals.time) + '</b><span>Total waktu bermain</span></div>' +
      '<div class="card tile"><b>' + currentStreak() + '</b><span>Seri harian (terbaik ' + S.daily.best + ')</span></div>' +
      '<div class="card tile"><b>' + S.totals.hints + '</b><span>Petunjuk dipakai</span></div></div>';
    h += '<div class="card stat-card"><h2 class="card-title">Per ukuran papan</h2><div class="size-tabs" role="radiogroup" aria-label="Ukuran">' +
      sizes.map((n) => '<button class="chip" role="radio" data-sn="' + n + '" aria-checked="' + (n === statSize) + '">' + n + '</button>').join('') + '</div>' +
      '<table class="stat-table"><thead><tr><th>Tingkat</th><th>Main</th><th>Menang</th><th>Terbaik</th><th>Rata-rata</th></tr></thead><tbody>' +
      LEVELS.map((l) => { const s = S.stats[statKey(statSize, l)]; return '<tr><td>' + LEVEL_NAME[l] + '</td><td>' + (s ? s.played : 0) + '</td><td>' + (s ? s.won : 0) + '</td><td>' + (s && s.best ? fmtTime(s.best) : '–') + '</td><td>' + (s && s.won ? fmtTime(s.total / s.won) : '–') + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
    h += '<div class="card stat-card"><h2 class="card-title">Riwayat terakhir</h2>';
    if (S.history.length) {
      h += '<ul class="hist">' + S.history.slice(0, 12).map((x) => {
        const d = new Date(x.d);
        return '<li><span>' + (x.daily ? 'Harian · ' : '') + x.n + '×' + x.n + ' ' + LEVEL_NAME[x.level] + '<br><span class="muted">' + d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) + ' · ' + x.h + ' petunjuk</span></span><b>' + fmtTime(x.t) + '</b></li>';
      }).join('') + '</ul>';
    } else h += '<p class="muted" style="margin:0">Belum ada papan yang selesai.</p>';
    h += '</div>';
    const scroll = body.scrollTop;
    body.innerHTML = h;
    body.scrollTop = scroll;
    body.querySelectorAll('[data-sn]').forEach((b) => b.addEventListener('click', () => { statSize = +b.dataset.sn; renderStats(); }));
  }
  onShow.stats = renderStats;

  // ---------------- Tema ----------------
  function renderThemes() {
    const grid = $('themeGrid');
    const unl = unlockedCount();
    $('themeCount').textContent = unl + ' / ' + THEMES.length + ' terbuka';
    if (!grid.children.length) {
      THEMES.forEach((t, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'theme-card'; b.dataset.id = t.id; b.dataset.i = i;
        grid.appendChild(b);
      });
    }
    [...grid.children].forEach((b) => {
      const i = +b.dataset.i, t = THEMES[i], locked = i >= unl;
      const key = (locked ? 'L' : 'U') + (S.settings.theme === t.id ? 'A' : '');
      if (b.dataset.k === key) return;
      b.dataset.k = key;
      b.classList.toggle('locked', locked);
      b.setAttribute('aria-pressed', String(S.settings.theme === t.id));
      b.style.background = locked ? 'var(--surface)' : t.surface;
      b.style.color = locked ? 'var(--ink)' : t.ink;
      if (locked) {
        const need = winsToUnlock(i);
        b.setAttribute('aria-label', 'Tema terkunci, menang ' + need + ' papan lagi');
        b.innerHTML = '<div class="theme-prev"><span class="theme-lock">?</span></div><span class="theme-name">Tema rahasia</span><span class="theme-sub muted">Menang ' + need + ' papan lagi</span>';
      } else {
        const nums = [2, 3, 1, 3, 1, 2, 1, 2, 3];
        b.setAttribute('aria-label', 'Tema ' + t.name);
        b.innerHTML = '<div class="theme-prev" style="background:' + t.bg + '"><svg aria-hidden="true">' + ornLayer(t, 8, t.id + 'p', 0.6) + '</svg>' +
          '<div class="tp-board" style="border-color:' + t.cage + ';background:' + t.surface + ';position:relative">' +
          nums.map((v, k) => '<i style="color:' + (k === 4 ? t.ink : t.user) + ';background:' + (k === 4 ? t.sel : t.surface) + ';' + (k % 3 < 2 ? 'border-right:1px solid ' + t.line + ';' : '') + (k < 6 ? 'border-bottom:1px solid ' + t.line : '') + '">' + v + '</i>').join('') +
          '</div></div><span class="theme-name">' + esc(t.name) + '</span><span class="theme-sub" style="color:' + t.muted + '">' + (S.settings.theme === t.id ? 'Sedang dipakai' : 'Ketuk untuk pakai') + '</span>';
      }
    });
  }
  onShow.themes = renderThemes;
  $('themeGrid').addEventListener('click', (e) => {
    const b = e.target.closest('.theme-card'); if (!b) return;
    const i = +b.dataset.i;
    if (i >= unlockedCount()) { buzz(); return; }
    S.settings.theme = THEMES[i].id; save(); buzz();
    applyTheme(S.settings.theme);
    renderThemes();
  });

  // ---------------- Pengaturan ----------------
  const SETTINGS = [
    ['haptics', 'Getar saat mengetuk', 'Getaran halus di HP Android'],
    ['showTimer', 'Tampilkan waktu', 'Waktu tetap dicatat walau disembunyikan'],
    ['autoConflict', 'Tandai bentrok otomatis', 'Angka ganda di baris/kolom jadi merah'],
    ['highlightRC', 'Sorot baris & kolom', 'Bantu melihat garis kotak terpilih'],
    ['highlightSame', 'Sorot angka yang sama', 'Angka sama dengan kotak terpilih ikut disorot']
  ];
  function renderSettings() {
    const list = $('settingsList');
    if (!list.children.length) {
      list.innerHTML = SETTINGS.map(([k, t, d]) => '<div class="set-row"><label for="set-' + k + '">' + t + '<small>' + d + '</small></label><span class="switch"><input type="checkbox" role="switch" id="set-' + k + '" data-k="' + k + '"><span></span></span></div>').join('');
      list.addEventListener('change', (e) => { const k = e.target.dataset.k; if (!k) return; S.settings[k] = e.target.checked; save(); buzz(); });
    }
    SETTINGS.forEach(([k]) => { $('set-' + k).checked = !!S.settings[k]; });
    $('version').textContent = 'versi ' + APP_VERSION + ' (' + APP_DATE + ')';
  }
  onShow.settings = renderSettings;
  $('resetAll').addEventListener('click', async () => {
    const ok = await confirmDlg('Hapus semua data?', 'Statistik, riwayat, seri harian, papan yang sedang dimainkan, dan tema yang terbuka akan hilang. Ini tidak bisa dibatalkan.', 'Hapus semua');
    if (!ok) return;
    const theme = 'indigo';
    S = defaults(); S.settings.theme = theme; saveNow();
    applyTheme(theme);
    goHome();
  });

  // ---------------- Cara main ----------------
  onShow.howto = () => {
    const wrap = $('howtoEx');
    if (wrap.dataset.done) return;
    const ex = { n: 4, cages: [{ cells: [0, 1], op: '*', target: 12 }, { cells: [2, 6], op: '-', target: 1 }, { cells: [3, 7], op: '/', target: 2 }, { cells: [4, 5], op: '+', target: 3 }, { cells: [8, 12], op: '-', target: 3 }, { cells: [9, 10, 13], op: '+', target: 7 }, { cells: [11, 15], op: '-', target: 2 }, { cells: [14], op: '=', target: 1 }],
      values: [3, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
    const inner = document.createElement('div'); inner.style.width = '200px'; inner.style.height = '200px';
    wrap.appendChild(inner);
    const el = document.createElement('div');
    const cs = buildBoard(el, ex, { mini: true });
    cs.forEach((c, i) => paintCell(c, ex.values[i], 0, false));
    sizeBoard(el, cs, 4, 200);
    inner.appendChild(el);
    wrap.dataset.done = '1';
  };

  // ---------------- Konfeti ----------------
  let confettiRun = 0;
  function confetti() {
    if (window.TemaHidup) TemaHidup.celebrate();
    if (reduceMotion()) return;
    const run = ++confettiRun;
    const t = themeById(S.settings.theme);
    const cv = $('confetti'), ctx = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const P = [];
    for (let i = 0; i < 150; i++) P.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3, s: 6 + Math.random() * 8, c: t.conf[i % t.conf.length] });
    const start = performance.now();
    function star(s) { ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, rr = k % 2 ? s * 0.4 : s; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); }
    function frame(now) {
      const el = now - start;
      ctx.clearRect(0, 0, W, H);
      P.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        ctx.globalAlpha = el > 2400 ? Math.max(0, 1 - (el - 2400) / 600) : 1;
        if (t.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, 6.28); ctx.fill(); }
        else if (t.shape === 'star') star(p.s / 1.6);
        else if (t.shape === 'petal' || t.shape === 'leaf' || t.shape === 'heart') { ctx.beginPath(); ctx.ellipse(0, 0, p.s / 2, p.s / 4, 0, 0, 6.28); ctx.fill(); }
        else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      });
      if (el < 3000 && run === confettiRun) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
    }
    requestAnimationFrame(frame);
  }

  // ---------------- Cegah zoom ----------------
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('gesturechange', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchstart', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault());
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => { const now = Date.now(); if (now - lastTouchEnd < 300 && !e.target.closest('.key, .cell, .tool')) e.preventDefault(); lastTouchEnd = now; }, { passive: false });

  // ---------------- Simpan saat keluar ----------------
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); else lastTick = Date.now(); });
  window.addEventListener('pagehide', saveNow);

  // ---------------- Service worker ----------------
  let pendingReload = false;
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return;
      if (screen === 'home' && !dlgOpen()) location.reload(); else pendingReload = true;
    });
  }

  // ---------------- Mulai ----------------
  applyTheme(S.settings.theme);
  show('home');
  window.__kk = { get S() { return S; }, get G() { return G; }, input, select: (i) => { sel = i; refresh(); }, handleBack, saveNow };
})();
