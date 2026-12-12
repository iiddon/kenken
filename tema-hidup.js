/* Tema hidup — modul bersama untuk game-game iiddon (versi 1).
   Pasang:  <script src="tema-hidup.js" data-cards=".card,.chip" data-heads="h1,h2" data-board="#board"></script>
   Lalu di fungsi tema game:  window.TemaHidup && TemaHidup.apply({ id, name, dark, acc, ink, conf });
   Saat menang:               window.TemaHidup && TemaHidup.celebrate();
   Semua animasi mati bila perangkat meminta "kurangi gerakan". */
(function () {
  'use strict';
  const me = document.currentScript || {};
  const ds = (me && me.dataset) || {};
  const CFG = { cards: ds.cards || '.card', heads: ds.heads || 'h1,h2,h3', board: ds.board || '#board', after: ds.after || '#orn' };
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('reduce');

  // ---------- Memetakan nama tema ke "dunia" ----------
  // fx: partikel · sc: hiasan · cs: gaya kartu · cf: bentuk konfeti · font: huruf judul (null = huruf asli game)
  const RULES = [
    [/retro|piksel|pixel|arcade|arkade|8.?bit/, { fx: 'pixels', sc: 'alien', cs: 'pixel', cf: 'pixel', font: 'VT323' }],
    [/neon|cyber|matrix|robot|pabrik/, { fx: 'rain', sc: 'skyline', cs: 'neon', cf: 'rect', font: 'Space Grotesk' }],
    [/galaksi|angkasa|kosmos|nebula/, { fx: 'stars', sc: 'planet', cs: 'glass', cf: 'star' }],
    [/aurora/, { fx: 'stars', sc: 'aurora', cs: 'glass', cf: 'star' }],
    [/lava|vulkan|magma|bara|\bapi\b/, { fx: 'embers', sc: 'volcano', cs: 'neon', cf: 'rect' }],
    [/halloween/, { fx: 'embers', sc: 'moon', cs: 'neon', cf: 'star' }],
    [/natal/, { fx: 'snow', sc: 'snowman', cs: 'ice', cf: 'snow' }],
    [/salju|kristal|frost|\bes\b(?! krim)/, { fx: 'snow', sc: 'snowman', cs: 'ice', cf: 'snow' }],
    [/sakura|ceri|teratai|stroberi|mawar|bunga/, { fx: 'petals', sc: 'branch', cs: 'soft', cf: 'petal' }],
    [/gugur|autumn/, { fx: 'leaves', sc: 'hills2', cs: 'wood', cf: 'leaf' }],
    [/hutan|kebun|matcha|bambu|pinus|zamrud|daun/, { fx: 'fireflies', sc: 'hills', cs: 'wood', cf: 'leaf' }],
    [/laut|samudra|pantai|tropis|karang|teal|ombak/, { fx: 'bubbles', sc: 'waves', cs: 'glass', cf: 'bubble' }],
    [/langit|awan|sky/, { fx: 'clouds', sc: 'sun2', cs: 'soft', cf: 'rect' }],
    [/malam|bintang|midnight/, { fx: 'stars', sc: 'moon', cs: 'glass', cf: 'star' }],
    [/senja|jeruk|kunyit|emas|mahkota|sunset/, { fx: 'sparkles', sc: 'sun', cs: 'soft', cf: 'star' }],
    [/gurun|pasir/, { fx: 'dust', sc: 'dunes', cs: 'wood', cf: 'rect' }],
    [/kopi|coklat|cokelat|karamel|kafe/, { fx: 'steam', sc: 'cup', cs: 'wood', cf: 'rect' }],
    [/permen|es krim|pelangi|semangka|anggur|candy/, { fx: 'candy', sc: null, cs: 'soft', cf: 'bubble' }],
    [/mint/, { fx: 'bubbles', sc: null, cs: 'soft', cf: 'bubble' }],
    [/lavender|lemon|pastel/, { fx: 'sparkles', sc: null, cs: 'soft', cf: 'star' }],
    [/tambang|permata/, { fx: 'sparkles', sc: null, cs: 'ice', cf: 'star' }],
    [/kayu|gudang|candi|kuno|zaitun/, { fx: 'dust', sc: null, cs: 'wood', cf: 'rect' }],
    [/batik/, { fx: 'dust', sc: 'kawung', cs: 'paper', cf: 'petal' }],
    [/kertas|mono|tinta|paper|origami/, { fx: 'dust', sc: null, cs: 'paper', cf: 'rect' }]
  ];
  function worldFor(t) {
    const key = `${t.name || ''} ${t.id || ''}`.toLowerCase();
    for (const [re, w] of RULES) if (re.test(key)) return w;
    return t.dark ? { fx: 'stars', sc: 'moon', cs: 'glass', cf: 'star' } : { fx: 'sparkles', sc: null, cs: 'soft', cf: 'star' };
  }
  const N = { stars: 40, dust: 16, fireflies: 14, bubbles: 16, sparkles: 16, snow: 32, leaves: 12, petals: 16, rain: 20, pixels: 14, embers: 20, steam: 5, candy: 14, clouds: 5 };
  const FONT = { 'Space Grotesk': 'Space+Grotesk:wght@500;700', 'VT323': 'VT323', 'Fredoka': 'Fredoka:wght@500;600;700', 'Nunito': 'Nunito:wght@700;800' };

  // ---------- Hiasan ----------
  function scene(k, a) {
    const S = {
      planet: `<svg class="thw-sc tr" viewBox="0 0 180 180"><circle cx="90" cy="90" r="56" fill="#7C3AED"/><circle cx="72" cy="72" r="56" fill="#A78BFA" opacity=".35"/><ellipse cx="90" cy="96" rx="88" ry="20" fill="none" stroke="#FDE68A" stroke-width="5" opacity=".85" transform="rotate(-14 90 96)"/></svg><i class="thw-shoot"></i>`,
      moon: `<svg class="thw-sc tr" viewBox="0 0 160 160"><circle cx="80" cy="80" r="60" fill="#F8FAFC" opacity=".1"/><circle cx="80" cy="80" r="42" fill="#E2E8F0" opacity=".9"/><circle cx="66" cy="70" r="7" fill="#CBD5E1"/><circle cx="94" cy="96" r="5" fill="#CBD5E1"/></svg><i class="thw-shoot"></i>`,
      branch: `<svg class="thw-sc tr wide" viewBox="0 0 380 200"><path d="M380 30C300 40 240 70 170 60S60 90 0 70" stroke="#7C4A3A" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M250 55c-10 25-30 40-55 48M150 62c-5 22-20 38-40 46" stroke="#7C4A3A" stroke-width="5" fill="none" stroke-linecap="round"/>${[[330, 36], [290, 46], [250, 56], [210, 64], [200, 100], [170, 58], [110, 106], [130, 64], [60, 80], [350, 24], [230, 88]].map(([x, y]) => `<g transform="translate(${x},${y})"><circle r="12" fill="#FBCFE8"/><circle r="5" fill="#F472B6"/></g>`).join('')}</svg>`,
      hills: `<svg class="thw-sc bot" viewBox="0 0 400 200" preserveAspectRatio="none"><path d="M0 200V120l30-40 30 40 25-55 30 55 30-35 30 35 35-60 35 60 30-40 30 40 35-50 30 50 30-30v130z" fill="#7FB874" opacity=".35"/><path d="M0 200v-50l40-30 40 30 40-25 50 30 40-20 50 25 40-30 50 30 50-20v60z" fill="#5E9E57" opacity=".35"/></svg><svg class="thw-sc leaf" viewBox="0 0 24 24"><path d="M12 2C6 6 4 12 6 20c8-1 13-7 12-16-2-1-4-2-6-2z" fill="#4D9A5E"/><path d="M6 20 16 8" stroke="#2F6B3F" stroke-width="1.5"/></svg>`,
      hills2: `<svg class="thw-sc bot" viewBox="0 0 400 200" preserveAspectRatio="none"><path d="M0 200v-70q60-60 120 0t140-10 140 10v70z" fill="#F59E0B" opacity=".25"/><path d="M0 200v-40q80-40 160 0t240 0v40z" fill="#C2410C" opacity=".22"/></svg>`,
      waves: `<svg class="thw-sc bot wave" viewBox="0 0 800 120" preserveAspectRatio="none"><path d="M0 50q50-30 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0V120H0z" fill="#7DD3FC" opacity=".4"/><path d="M0 75q50-25 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0V120H0z" fill="#38BDF8" opacity=".32"/></svg><svg class="thw-sc fish" viewBox="0 0 120 70"><path d="M10 35c20-25 60-25 80 0-20 25-60 25-80 0z" fill="#F97316"/><path d="M90 35l25-18v36z" fill="#FB923C"/><circle cx="30" cy="30" r="4" fill="#0B2530"/></svg>`,
      snowman: `<svg class="thw-sc br" viewBox="0 0 120 150"><circle cx="60" cy="110" r="36" fill="#fff" stroke="#BFDBFE" stroke-width="3"/><circle cx="60" cy="56" r="26" fill="#fff" stroke="#BFDBFE" stroke-width="3"/><circle cx="51" cy="52" r="3" fill="#14213D"/><circle cx="69" cy="52" r="3" fill="#14213D"/><path d="M60 60l16 4-16 3z" fill="#F97316"/><path d="M36 78h48" stroke="#DC2626" stroke-width="7" stroke-linecap="round"/><rect x="42" y="18" width="36" height="10" rx="3" fill="#14213D"/><rect x="48" y="2" width="24" height="18" rx="3" fill="#14213D"/></svg>`,
      sun: `<svg class="thw-sc bot" viewBox="0 0 400 160" preserveAspectRatio="xMidYMax meet"><circle cx="200" cy="160" r="90" fill="#FB923C" opacity=".3"/><circle cx="200" cy="160" r="64" fill="#F97316" opacity=".35"/></svg>`,
      sun2: `<svg class="thw-sc tr spin" viewBox="0 0 120 120"><circle cx="60" cy="60" r="26" fill="#FDE047"/><g stroke="#FACC15" stroke-width="5" stroke-linecap="round">${[...Array(8)].map((_, i) => `<path transform="rotate(${i * 45} 60 60)" d="M60 14v12"/>`).join('')}</g></svg>`,
      dunes: `<svg class="thw-sc bot" viewBox="0 0 400 160" preserveAspectRatio="none"><path d="M0 160v-60q100-60 200 0t200-20v80z" fill="#E9C48A" opacity=".4"/><path d="M0 160v-30q120-40 240 0t160 0v30z" fill="#D9A25F" opacity=".35"/></svg>`,
      alien: `<svg class="thw-sc tr px" viewBox="0 0 12 9" shape-rendering="crispEdges"><path d="M2 0h1v1H2zM9 0h1v1H9zM3 1h1v1H3zM8 1h1v1H8zM2 2h8v1H2zM1 3h2v1H1zM4 3h4v1H4zM9 3h2v1H9zM0 4h12v1H0zM0 5h1v1H0zM2 5h8v1H2zM11 5h1v1h-1zM0 6h1v1H0zM2 6h1v1H2zM9 6h1v1H9zM11 6h1v1h-1zM3 7h2v1H3zM7 7h2v1H7z" fill="${a}"/></svg><i class="thw-scan"></i>`,
      volcano: `<svg class="thw-sc br" viewBox="0 0 200 140"><path d="M10 140L80 40h40l70 100z" fill="#3D2520" opacity=".8"/><path d="M80 40h40l-8 14-12-6-12 8z" fill="#F97316"/></svg>`,
      aurora: `<svg class="thw-sc top aur" viewBox="0 0 400 160" preserveAspectRatio="none"><path d="M0 60q100-60 200 0t200-20v40q-100 30-200-10T0 100z" fill="#34D399" opacity=".22"/><path d="M0 30q120-40 240 10t160-10v30q-80 30-160 0T0 70z" fill="#22D3EE" opacity=".18"/><path d="M0 90q140-50 260 0t140 0v20q-80 20-150 0T0 120z" fill="#A78BFA" opacity=".16"/></svg>`,
      cup: `<svg class="thw-sc br" viewBox="0 0 140 130"><path d="M20 50h80v36a34 34 0 0 1-34 34h-12a34 34 0 0 1-34-34z" fill="#6F4E37" opacity=".85"/><path d="M100 60h10a14 14 0 0 1 0 28h-12" stroke="#6F4E37" stroke-width="8" fill="none" opacity=".85"/><ellipse cx="60" cy="50" rx="40" ry="8" fill="#3B2416"/></svg>`,
      skyline: `<svg class="thw-sc bot" viewBox="0 0 400 140" preserveAspectRatio="none"><path d="M0 140V80h30V50h24v40h20V30h30v60h18V60h26v30h22V40h28v50h20V70h26v-30h30v50h20V60h28v80z" fill="#0E3440" opacity=".6"/><path d="M0 140V80h30V50h24v40h20V30h30v60h18V60h26v30h22V40h28v50h20V70h26v-30h30v50h20V60h28" fill="none" stroke="${a}" stroke-width="1.5" opacity=".7"/></svg>`,
      kawung: `<svg class="thw-sc tr" viewBox="0 0 120 120">${[[60, 30], [60, 90], [30, 60], [90, 60]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="${x === 60 ? 14 : 26}" ry="${x === 60 ? 26 : 14}" fill="none" stroke="#7C2D12" stroke-width="4" opacity=".6"/>`).join('')}</svg>`
    };
    return S[k] || '';
  }

  // ---------- Gaya ----------
  const css = `
#thw{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden;transition:opacity .4s}
#thw.play{opacity:.22}
.thw-sc{position:absolute;pointer-events:none}
.thw-sc.tr{right:-24px;top:calc(-18px + env(safe-area-inset-top,0px));width:min(170px,32vw);opacity:.75}
.thw-sc.tr.wide{width:min(360px,58vw);right:-10px;top:-6px}
.thw-sc.tr.px{width:min(90px,20vw);right:14px;top:70px;image-rendering:pixelated}
.thw-sc.br{right:8px;bottom:8px;width:min(130px,26vw);opacity:.6}
.thw-sc.bot{left:0;bottom:0;width:100%;height:min(30vh,240px)}
.thw-sc.top{left:0;top:0;width:100%;height:min(38vh,300px)}
.thw-sc.wave{width:200%;height:110px;animation:thw-wv 9s linear infinite}
.thw-sc.fish{width:100px;bottom:120px;left:-120px;animation:thw-fish 24s linear infinite;opacity:.8}
.thw-sc.leaf{width:min(60px,14vw);right:18%;top:24px;transform-origin:bottom center;animation:thw-sw 3.5s ease-in-out infinite;opacity:.8}
.thw-sc.spin{animation:thw-spin 40s linear infinite}
.thw-sc.aur{animation:thw-aur 9s ease-in-out infinite alternate;transform-origin:top}
.thw-shoot{position:absolute;left:20%;top:12%;width:120px;height:2px;border-radius:2px;background:linear-gradient(90deg,#fff,transparent);transform:rotate(-20deg);opacity:0;animation:thw-shoot 6s linear infinite}
.thw-scan{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.12) 0 2px,transparent 2px 4px)}
.thw-p{position:absolute;display:block;pointer-events:none}
.thw-stars{width:3px;height:3px;border-radius:50%;background:var(--thw-c);animation:thw-tw 3s ease-in-out infinite}
.thw-sparkles{width:11px;height:11px;background:var(--thw-c);clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);opacity:.45;animation:thw-tw 2.6s ease-in-out infinite}
.thw-dust{width:4px;height:4px;border-radius:50%;background:var(--thw-c);opacity:.25;animation:thw-drift 14s ease-in-out infinite}
.thw-fireflies{width:6px;height:6px;border-radius:50%;background:#FDE047;box-shadow:0 0 10px 3px rgba(253,224,71,.55);animation:thw-ff 5s ease-in-out infinite}
.thw-bubbles,.thw-embers{top:auto!important;bottom:-24px;animation:thw-rise 10s linear infinite}
.thw-bubbles{width:13px;height:13px;border-radius:50%;border:2px solid var(--thw-c);background:rgba(255,255,255,.18);opacity:.7}
.thw-embers{width:5px;height:5px;border-radius:50%;background:#FB923C;box-shadow:0 0 8px 2px rgba(249,115,22,.65)}
.thw-steam{top:auto!important;bottom:130px;left:auto!important;right:50px;width:22px;height:22px;border-radius:50%;background:rgba(255,255,255,.75);filter:blur(4px);opacity:.45;animation:thw-steam 4s ease-out infinite}
.thw-snow,.thw-petals,.thw-leaves,.thw-candy{top:-30px!important;animation:thw-fall 12s linear infinite}
.thw-snow{width:7px;height:7px;border-radius:50%;background:#fff;box-shadow:0 0 4px rgba(37,99,235,.35)}
.thw-petals{width:13px;height:17px;border-radius:70% 0 70% 0;background:#F9A8D4;opacity:.8;animation-name:thw-fallr}
.thw-leaves{width:15px;height:15px;border-radius:0 80% 0 80%;background:var(--thw-k,#EA8A2E);opacity:.75;animation-name:thw-fallr}
.thw-candy{width:11px;height:11px;border-radius:50%;background:var(--thw-k);box-shadow:inset -3px -3px 0 rgba(0,0,0,.15)}
.thw-pixels{width:8px;height:8px;background:var(--thw-k);animation:thw-blink 1.2s steps(2) infinite}
.thw-rain{top:-80px!important;width:2px;height:70px;background:linear-gradient(transparent,var(--thw-c));opacity:.4;animation:thw-rain 3s linear infinite}
.thw-clouds{width:110px;height:36px;border-radius:40px;background:#fff;box-shadow:28px -12px 0 4px #fff;opacity:.7;animation:thw-cloud 40s linear infinite}
@keyframes thw-tw{50%{opacity:.15}}@keyframes thw-drift{50%{translate:30px -40px}}@keyframes thw-ff{50%{opacity:.15;translate:18px -26px}}
@keyframes thw-rise{to{transform:translateY(-110vh) translateX(30px)}}@keyframes thw-fall{to{transform:translate(-40px,110vh)}}@keyframes thw-fallr{to{transform:translate(-120px,110vh) rotate(600deg)}}
@keyframes thw-steam{from{transform:translateY(0) scale(.6);opacity:.55}to{transform:translateY(-120px) scale(1.6);opacity:0}}@keyframes thw-blink{50%{opacity:0}}
@keyframes thw-rain{to{transform:translateY(115vh)}}@keyframes thw-cloud{from{transform:translateX(-60vw)}to{transform:translateX(70vw)}}
@keyframes thw-wv{to{transform:translateX(-50%)}}@keyframes thw-fish{to{transform:translateX(calc(100vw + 260px))}}@keyframes thw-sw{50%{transform:rotate(14deg)}}
@keyframes thw-spin{to{transform:rotate(360deg)}}@keyframes thw-aur{to{transform:scaleY(1.25) translateX(-4%);opacity:.75}}
@keyframes thw-shoot{0%,72%{opacity:0;translate:0 0}76%{opacity:1}100%{opacity:0;translate:480px 180px}}
.thw-burst{position:fixed;z-index:9998;pointer-events:none;width:11px;height:11px;background:var(--thw-k)}
.thw-b-dot{border-radius:50%;width:8px;height:8px}.thw-b-star{clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);width:15px;height:15px}
.thw-b-petal{border-radius:70% 0 70% 0;background:#F9A8D4;width:12px;height:16px}.thw-b-leaf{border-radius:0 80% 0 80%;width:13px;height:13px}
.thw-b-glow{border-radius:50%;width:7px;height:7px;background:#FDE047;box-shadow:0 0 10px 3px rgba(253,224,71,.8)}
.thw-b-snow{border-radius:50%;background:#fff;box-shadow:0 0 6px rgba(37,99,235,.5);width:8px;height:8px}
.thw-b-ring{border-radius:50%;background:transparent;border:2px solid var(--thw-k);width:13px;height:13px}.thw-b-sq{width:9px;height:9px}
#thw-wipe{position:fixed;inset:0;z-index:9997;pointer-events:none}
@media (prefers-reduced-motion:reduce){#thw *,.thw-burst{animation:none!important}}`;
  function cardCss(cs, a, ink) {
    const C = CFG.cards;
    const R = {
      glass: `{box-shadow:inset 0 0 0 1px ${a}55,0 10px 28px rgba(0,0,0,.16)!important;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}`,
      neon: `{box-shadow:inset 0 0 0 1px ${a},0 0 14px ${a}66!important}`,
      wood: `{box-shadow:inset 0 0 0 2px #C9B48A,0 5px 0 #A88B5A!important}`,
      pixel: `{border-radius:0!important;box-shadow:inset 0 0 0 3px ${ink},5px 5px 0 #000!important}`,
      soft: `{border-radius:24px!important;box-shadow:0 8px 22px ${a}26!important}`,
      ice: `{box-shadow:inset 0 1px 0 #fff,inset 0 0 0 1.5px rgba(255,255,255,.9),0 10px 26px rgba(37,99,235,.14)!important;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}`,
      paper: `{box-shadow:inset 0 0 0 2px ${ink},inset 0 0 0 4px transparent,inset 0 0 0 5px ${ink}55!important}`
    }[cs];
    return R ? `${C}${R}` : '';
  }

  // ---------- Status ----------
  let layer = null, styleEl = null, dynEl = null, cur = null, lastId = null, font = {};
  function ensure() {
    if (!styleEl) { styleEl = document.createElement('style'); styleEl.textContent = css; document.head.appendChild(styleEl); dynEl = document.createElement('style'); document.head.appendChild(dynEl); }
    if (!layer || !layer.isConnected) {
      layer = document.createElement('div'); layer.id = 'thw'; layer.setAttribute('aria-hidden', 'true');
      const anchor = document.querySelector(CFG.after);
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(layer, anchor.nextSibling); else document.body.prepend(layer);
    }
  }
  function loadFont(f) { if (!f || !FONT[f] || font[f]) return; font[f] = 1; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${FONT[f]}&display=swap`; document.head.appendChild(l); }

  function apply(t) {
    if (!document.body) { document.addEventListener('DOMContentLoaded', () => apply(t), { once: true }); return; }
    ensure();
    if (t.dark === undefined && t.bg) { const h = String(t.bg).replace('#', ''); const v = h.length >= 6 ? [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)) : [255, 255, 255]; t.dark = (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) < 100; }
    const w = worldFor(t); const a = t.acc || '#6366F1', ink = t.ink || '#111', conf = (t.conf && t.conf.length ? t.conf : [a, '#F59E0B', '#10B981', '#EC4899']);
    const changed = lastId !== null && lastId !== t.id;
    const draw = () => {
      cur = { t, w, a, conf };
      layer.style.setProperty('--thw-c', t.dark || w.fx === 'stars' || w.fx === 'snow' ? '#FFFFFF' : a);
      let h = scene(w.sc, a);
      const n = N[w.fx] || 0, r = (x, y) => x + Math.random() * (y - x);
      for (let i = 0; i < n; i++) h += `<i class="thw-p thw-${w.fx}" style="left:${r(0, 100).toFixed(1)}%;top:${r(0, 100).toFixed(1)}%;animation-delay:-${r(0, 12).toFixed(1)}s;animation-duration:${r(6, 14).toFixed(1)}s;--thw-k:${conf[i % conf.length]};scale:${r(.7, 1.3).toFixed(2)}"></i>`;
      layer.innerHTML = h;
      loadFont(w.font);
      dynEl.textContent = cardCss(w.cs, a, ink) + (w.font ? `${CFG.heads}{font-family:"${w.font}",inherit!important;${w.font === 'VT323' ? 'font-size-adjust:.62;letter-spacing:.02em' : ''}}` : '');
    };
    if (changed && !reduce() && document.body.animate) wipe(a, draw); else draw();
    lastId = t.id;
  }
  function wipe(color, then) {
    const o = document.createElement('div'); o.id = 'thw-wipe'; o.style.background = color; document.body.appendChild(o);
    const x = innerWidth / 2, y = innerHeight / 2, R = Math.hypot(x, y);
    o.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: 380, easing: 'ease-in' }).onfinish = () => {
      then(); o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 360 }).onfinish = () => o.remove();
    };
  }
  // ---------- Percikan saat latar diketuk ----------
  const SHAPE = { stars: 'star', sparkles: 'star', petals: 'petal', leaves: 'leaf', fireflies: 'glow', snow: 'snow', bubbles: 'ring', clouds: 'ring', pixels: 'sq', rain: 'sq', embers: 'glow', candy: 'dot', steam: 'ring', dust: 'dot' };
  function burst(x, y) {
    if (!cur || reduce()) return;
    const shape = SHAPE[cur.w.fx] || 'dot';
    for (let i = 0; i < 10; i++) {
      const el = document.createElement('i'); el.className = 'thw-burst thw-b-' + shape; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.setProperty('--thw-k', cur.conf[i % cur.conf.length]);
      document.body.appendChild(el);
      const g = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70;
      el.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(g) * d}px),calc(-50% + ${Math.sin(g) * d + 20}px)) scale(1) rotate(${Math.random() * 360}deg)`, opacity: 0 }], { duration: 700 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => el.remove();
    }
  }
  const playing = () => { const b = document.querySelector(CFG.board); if (!b || !b.offsetParent) return false; const r = b.getBoundingClientRect(); return r.width > 40 && r.height > 40 && r.bottom > 0 && r.top < innerHeight; };
  document.addEventListener('pointerdown', (e) => {
    if (!cur || playing()) return;
    if (e.target.closest(`button,a,input,label,select,textarea,[role="button"],[role="dialog"],svg,canvas,${CFG.cards}`)) return;
    burst(e.clientX, e.clientY);
  }, { passive: true });
  setInterval(() => { if (layer) layer.classList.toggle('play', playing()); }, 700);

  // ---------- Konfeti sesuai tema ----------
  function celebrate() {
    if (!cur || reduce()) return;
    const shape = { star: 'star', petal: 'petal', leaf: 'leaf', snow: 'snow', bubble: 'ring', pixel: 'sq', rect: 'dot' }[cur.w.cf] || 'dot';
    for (let i = 0; i < 36; i++) {
      const el = document.createElement('i'); el.className = 'thw-burst thw-b-' + shape; el.style.left = (Math.random() * 100) + 'vw'; el.style.top = '-20px'; el.style.setProperty('--thw-k', cur.conf[i % cur.conf.length]);
      document.body.appendChild(el);
      el.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${(Math.random() - .5) * 160}px,${innerHeight + 60}px) rotate(${Math.random() * 720}deg)`, opacity: .9 }], { duration: 1800 + Math.random() * 1400, delay: Math.random() * 500, easing: 'cubic-bezier(.3,.1,.6,1)' }).onfinish = () => el.remove();
    }
  }
  window.TemaHidup = { apply, celebrate, burst, worldFor, version: 1 };
})();
