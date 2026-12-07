/* KenKen engine: generator, solver, hints. Works in browser, Web Worker and Node. */
(function (root) {
  'use strict';

  // ---------- Seeded RNG ----------
  function hashStr(s) {
    let h = 1779033703 ^ s.length;
    for (let i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return (h >>> 0) || 1;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // ---------- Difficulty ----------
  const DIFF = {
    mudah: { maxSize: 2, singles: 0.22, ops: ['+', '-'], bigPref: 0.35 },
    sedang: { maxSize: 3, singles: 0.1, ops: ['+', '-', '*', '/'], bigPref: 0.55 },
    sulit: { maxSize: 4, singles: 0.05, ops: ['+', '-', '*', '/'], bigPref: 0.7 },
    ahli: { maxSize: 5, singles: 0.02, ops: ['+', '-', '*', '/'], bigPref: 0.85 }
  };

  // ---------- Latin square ----------
  function latin(n, rnd) {
    const rows = shuffle([...Array(n).keys()], rnd);
    const cols = shuffle([...Array(n).keys()], rnd);
    const sym = shuffle([...Array(n).keys()].map((x) => x + 1), rnd);
    const g = [];
    for (let r = 0; r < n; r++) {
      g.push([]);
      for (let c = 0; c < n; c++) g[r].push(sym[(rows[r] + cols[c]) % n]);
    }
    return g;
  }

  // ---------- Cages ----------
  function neighbors(i, n) {
    const r = Math.floor(i / n), c = i % n, out = [];
    if (r > 0) out.push(i - n);
    if (r < n - 1) out.push(i + n);
    if (c > 0) out.push(i - 1);
    if (c < n - 1) out.push(i + 1);
    return out;
  }

  function partition(n, d, rnd) {
    const N = n * n;
    const owner = new Array(N).fill(-1);
    const cages = [];
    const order = shuffle([...Array(N).keys()], rnd);
    for (const start of order) {
      if (owner[start] !== -1) continue;
      const id = cages.length;
      const cells = [start];
      owner[start] = id;
      let target = 1;
      if (rnd() >= d.singles) {
        target = 2;
        while (target < d.maxSize && rnd() < d.bigPref) target++;
      }
      while (cells.length < target) {
        const cand = [];
        for (const c of cells) for (const nb of neighbors(c, n)) if (owner[nb] === -1 && !cand.includes(nb)) cand.push(nb);
        if (!cand.length) break;
        const pick = cand[Math.floor(rnd() * cand.length)];
        owner[pick] = id;
        cells.push(pick);
      }
      cages.push({ cells });
    }
    // merge lonely singletons when singles are rare
    return { cages, owner };
  }

  function assignOp(cage, sol, n, d, rnd) {
    const vals = cage.cells.map((i) => sol[Math.floor(i / n)][i % n]);
    const k = vals.length;
    if (k === 1) { cage.op = '='; cage.target = vals[0]; return; }
    const allowed = d.ops;
    const opts = [];
    if (k === 2) {
      const a = Math.max(vals[0], vals[1]), b = Math.min(vals[0], vals[1]);
      if (allowed.includes('/') && a % b === 0) opts.push('/', '/');
      if (allowed.includes('-')) opts.push('-');
      if (allowed.includes('+')) opts.push('+');
      if (allowed.includes('*')) opts.push('*');
    } else {
      if (allowed.includes('+')) opts.push('+');
      if (allowed.includes('*')) opts.push('*');
      if (!opts.length) opts.push('+');
    }
    const op = opts[Math.floor(rnd() * opts.length)];
    cage.op = op;
    if (op === '+') cage.target = vals.reduce((s, v) => s + v, 0);
    else if (op === '*') cage.target = vals.reduce((s, v) => s * v, 1);
    else if (op === '-') cage.target = Math.abs(vals[0] - vals[1]);
    else cage.target = Math.max(vals[0], vals[1]) / Math.min(vals[0], vals[1]);
  }

  function opOk(op, target, vals) {
    if (op === '=') return vals[0] === target;
    if (op === '+') return vals.reduce((s, v) => s + v, 0) === target;
    if (op === '*') return vals.reduce((s, v) => s * v, 1) === target;
    if (op === '-') return Math.abs(vals[0] - vals[1]) === target;
    if (op === '/') { const a = Math.max(vals[0], vals[1]), b = Math.min(vals[0], vals[1]); return a === b * target; }
    return false;
  }

  // All tuples (values per cage cell) satisfying op, respecting row/col distinctness inside the cage.
  function cageTuples(cage, n) {
    const cells = cage.cells, k = cells.length, out = [];
    const rc = cells.map((i) => [Math.floor(i / n), i % n]);
    const cur = new Array(k);
    const sum = cage.op === '+' ? cage.target : 0;
    function rec(p, acc) {
      if (p === k) { if (opOk(cage.op, cage.target, cur)) out.push(cur.slice()); return; }
      for (let v = 1; v <= n; v++) {
        let ok = true;
        for (let q = 0; q < p; q++) if (cur[q] === v && (rc[q][0] === rc[p][0] || rc[q][1] === rc[p][1])) { ok = false; break; }
        if (!ok) continue;
        if (cage.op === '+' && acc + v + (k - p - 1) > sum) continue;
        if (cage.op === '*' && cage.target % v !== 0) continue;
        cur[p] = v;
        rec(p + 1, acc + v);
      }
    }
    rec(0, 0);
    return out;
  }

  // ---------- Solver ----------
  function prep(puz) {
    const n = puz.n;
    const tuples = puz.cages.map((c) => cageTuples(c, n));
    return { n, tuples };
  }
  function popcount(m) { let c = 0; while (m) { m &= m - 1; c++; } return c; }

  // Generic DFS. onSolution(grid) returns true to stop. prefer(i) gives value to try LAST (or 0).
  function search(puz, P, nodeLimit, onSolution, avoid) {
    const n = P.n, N = n * n, cages = puz.cages, tuples = P.tuples;
    const grid = new Array(N).fill(0);
    const rowUsed = new Array(n).fill(0), colUsed = new Array(n).fill(0);
    const rowOf = [], colOf = [];
    for (let i = 0; i < N; i++) { rowOf.push(Math.floor(i / n)); colOf.push(i % n); }
    let nodes = 0, stop = false, aborted = false;
    const masks = new Array(N);
    function computeMasks() {
      masks.fill(0);
      for (let ci = 0; ci < cages.length; ci++) {
        const cells = cages[ci].cells, k = cells.length;
        let empty = false;
        for (let q = 0; q < k; q++) if (!grid[cells[q]]) { empty = true; break; }
        if (!empty) continue;
        const tl = tuples[ci];
        let any = false;
        for (let x = 0; x < tl.length; x++) {
          const t = tl[x];
          let ok = true;
          for (let q = 0; q < k; q++) {
            const i = cells[q], g = grid[i];
            if (g) { if (g !== t[q]) { ok = false; break; } }
            else if ((rowUsed[rowOf[i]] | colUsed[colOf[i]]) & (1 << t[q])) { ok = false; break; }
          }
          if (!ok) continue;
          any = true;
          for (let q = 0; q < k; q++) if (!grid[cells[q]]) masks[cells[q]] |= 1 << t[q];
        }
        if (!any) return false;
      }
      return true;
    }
    function rec(filled) {
      if (stop) return;
      if (++nodes > nodeLimit) { aborted = true; stop = true; return; }
      if (filled === N) { if (onSolution(grid)) stop = true; return; }
      if (!computeMasks()) return;
      let best = -1, bestMask = 0, bestCnt = 99;
      for (let i = 0; i < N; i++) {
        if (grid[i]) continue;
        const m = masks[i], cnt = popcount(m);
        if (cnt === 0) return;
        if (cnt < bestCnt) { best = i; bestMask = m; bestCnt = cnt; if (cnt === 1) break; }
      }
      const r = rowOf[best], c = colOf[best];
      const vals = [];
      for (let v = 1; v <= n; v++) if (bestMask & (1 << v)) vals.push(v);
      if (avoid) { const a = avoid[best]; vals.sort((x, y) => (x === a) - (y === a)); }
      for (const v of vals) {
        grid[best] = v; rowUsed[r] |= 1 << v; colUsed[c] |= 1 << v;
        rec(filled + 1);
        grid[best] = 0; rowUsed[r] &= ~(1 << v); colUsed[c] &= ~(1 << v);
        if (stop) return;
      }
    }
    rec(0);
    return { nodes, aborted };
  }

  function solve(puz, limit, nodeLimit) {
    const P = prep(puz);
    let count = 0, first = null;
    const r = search(puz, P, nodeLimit || 400000, (g) => { count++; if (!first) first = g.slice(); return count >= limit; });
    return { count, first, aborted: r.aborted && count < limit, nodes: r.nodes };
  }

  // Find a cell where another solution differs from sol (null if none found within budget).
  function solveSecond(puz, sol) {
    const flat = sol.flat();
    let found = null;
    search(puz, prep(puz), 20000, (g) => {
      for (let i = 0; i < g.length; i++) if (g[i] !== flat[i]) { found = i; return true; }
      return false;
    }, flat);
    return found;
  }

  function components(cells, n) {
    const set = new Set(cells), seen = new Set(), comps = [];
    for (const s of cells) {
      if (seen.has(s)) continue;
      const comp = [], stack = [s];
      seen.add(s);
      while (stack.length) {
        const x = stack.pop(); comp.push(x);
        for (const nb of neighbors(x, n)) if (set.has(nb) && !seen.has(nb)) { seen.add(nb); stack.push(nb); }
      }
      comps.push(comp);
    }
    return comps;
  }

  // ---------- Generate ----------
  function generate(n, level, seed) {
    const d = DIFF[level] || DIFF.sedang;
    const rnd = mulberry32(typeof seed === 'number' ? seed : hashStr(String(seed || Math.random())));
    for (let attempt = 0; attempt < 40; attempt++) {
      const sol = latin(n, rnd);
      const { cages } = partition(n, d, rnd);
      cages.forEach((c) => assignOp(c, sol, n, d, rnd));
      let puz = { n, level, cages };
      let fixes = 0, ok = false;
      while (fixes < n * n) {
        const res = solve(puz, 2, n >= 8 ? 4000 : 12000);
        if (res.count === 1 && !res.aborted) { ok = true; break; }
        // second solution: find a differing cell and split it out
        let diff = res.aborted ? null : solveSecond(puz, sol);
        if (diff === null) {
          // too hard to verify quickly: split a cell out of the cage with the most combinations
          let worst = null, wc = -1;
          for (const c of puz.cages) { if (c.cells.length < 2) continue; const t = cageTuples(c, n).length; if (t > wc) { wc = t; worst = c; } }
          if (!worst) break;
          diff = worst.cells[Math.floor(rnd() * worst.cells.length)];
        }
        const ci = puz.cages.findIndex((c) => c.cells.includes(diff));
        const cage = puz.cages[ci];
        if (cage.cells.length === 1) break;
        const rest = cage.cells.filter((x) => x !== diff);
        const parts = components(rest, n).map((cells) => ({ cells }));
        parts.push({ cells: [diff] });
        parts.forEach((p) => assignOp(p, sol, n, d, rnd));
        puz.cages.splice(ci, 1, ...parts);
        fixes++;
      }
      if (ok) {
        puz.cages.forEach((c) => c.cells.sort((a, b) => a - b));
        puz.cages.sort((a, b) => a.cells[0] - b.cells[0]);
        puz.solution = sol.flat();
        return puz;
      }
    }
    // Fallback: all singletons never needed in practice, but guarantee a result
    const sol = latin(n, rnd);
    const cages = [];
    for (let i = 0; i < n * n; i += 2) {
      const cells = (i % n !== n - 1 && i + 1 < n * n) ? [i, i + 1] : [i];
      const c = { cells }; assignOp(c, sol, n, DIFF.mudah, rnd); cages.push(c);
    }
    return { n, level, cages, solution: sol.flat() };
  }

  // ---------- Labels ----------
  const OPSYM = { '+': '+', '-': '−', '*': '×', '/': '÷', '=': '' };
  function cageLabel(c) { return c.target + OPSYM[c.op]; }

  // ---------- Candidates for helper features ----------
  // values: array N (0 = empty). Returns array of bitmasks of possible values for each empty cell,
  // derived from row/col and cage arithmetic (ignoring wrong entries is caller's job).
  function candidates(puz, values) {
    const n = puz.n, N = n * n;
    const rowUsed = new Array(n).fill(0), colUsed = new Array(n).fill(0);
    for (let i = 0; i < N; i++) if (values[i]) { rowUsed[Math.floor(i / n)] |= 1 << values[i]; colUsed[i % n] |= 1 << values[i]; }
    const out = new Array(N).fill(0);
    puz.cages.forEach((cage) => {
      const tuples = cageTuples(cage, n);
      for (const t of tuples) {
        let ok = true;
        for (let q = 0; q < cage.cells.length; q++) {
          const i = cage.cells[q], v = values[i];
          if (v) { if (v !== t[q]) { ok = false; break; } }
          else if ((rowUsed[Math.floor(i / n)] | colUsed[i % n]) & (1 << t[q])) { ok = false; break; }
        }
        if (!ok) continue;
        cage.cells.forEach((i, q) => { if (!values[i]) out[i] |= 1 << t[q]; });
      }
    });
    return out;
  }

  function maskList(m) { const a = []; for (let v = 1; v <= 9; v++) if (m & (1 << v)) a.push(v); return a; }

  function comboText(cage, n, limit) {
    const tuples = cageTuples(cage, n);
    const seen = new Set(), combos = [];
    const sep = cage.op === '+' ? ' + ' : cage.op === '*' ? ' × ' : cage.op === '-' ? ' − ' : ' ÷ ';
    for (const t of tuples) {
      const s = t.slice().sort((a, b) => b - a);
      const key = s.join(',');
      if (seen.has(key)) continue;
      seen.add(key); combos.push(s.join(sep));
    }
    if (combos.length > (limit || 4)) return null;
    return combos;
  }

  // ---------- Hint ----------
  // Returns { cell, value, kind, text } explaining the next logical step.
  function hint(puz, values) {
    const n = puz.n, N = n * n, sol = puz.solution;
    const rc = (i) => 'baris ' + (Math.floor(i / n) + 1) + ', kolom ' + (i % n + 1);
    // 1. wrong entries
    for (let i = 0; i < N; i++) {
      if (values[i] && values[i] !== sol[i]) {
        const r = Math.floor(i / n), c = i % n;
        let why = '';
        for (let j = 0; j < N; j++) {
          if (j !== i && values[j] === values[i] && (Math.floor(j / n) === r || j % n === c)) {
            why = Math.floor(j / n) === r ? ' Angka ' + values[i] + ' sudah ada di baris yang sama.' : ' Angka ' + values[i] + ' sudah ada di kolom yang sama.';
            break;
          }
        }
        return { cell: i, value: 0, kind: 'wrong', text: 'Angka ' + values[i] + ' di ' + rc(i) + ' belum tepat.' + (why || ' Coba hitung ulang kandangnya.') + ' Hapus dulu, lalu cari lagi.' };
      }
    }
    // 2. single-cell cages
    for (const cage of puz.cages) {
      if (cage.op === '=' && !values[cage.cells[0]]) {
        const i = cage.cells[0];
        return { cell: i, value: cage.target, kind: 'given', text: 'Kandang ini hanya 1 kotak dengan angka ' + cage.target + ', jadi isinya pasti ' + cage.target + '.' };
      }
    }
    const cand = candidates(puz, values);
    const cageOf = new Array(N);
    puz.cages.forEach((c) => c.cells.forEach((i) => (cageOf[i] = c)));
    // 3. naked single from cage arithmetic
    let best = null;
    for (let i = 0; i < N; i++) {
      if (values[i] || popcount(cand[i]) !== 1) continue;
      const v = maskList(cand[i])[0];
      if (v !== sol[i]) continue;
      const cage = cageOf[i];
      const combos = comboText(cage, n, 4);
      const k = cage.cells.length;
      const r = Math.floor(i / n), c = i % n;
      const rowHas = [], colHas = [];
      for (let j = 0; j < N; j++) if (values[j]) { if (Math.floor(j / n) === r) rowHas.push(values[j]); if (j % n === c) colHas.push(values[j]); }
      let text = 'Kandang ' + cageLabel(cage) + ' (' + k + ' kotak)';
      text += combos ? ' hanya bisa ' + combos.join(' atau ') + '.' : ' punya beberapa kombinasi.';
      const used = [...new Set(rowHas.concat(colHas))].sort((a, b) => a - b);
      if (used.length) text += ' Baris dan kolom kotak ini sudah memakai ' + used.join(', ') + '.';
      text += ' Jadi kotak di ' + rc(i) + ' pasti ' + v + '.';
      const score = (combos ? 0 : 10) + k;
      if (!best || score < best.score) best = { cell: i, value: v, kind: 'single', text, score };
    }
    if (best) return best;
    // 4. hidden single in row/column
    for (let line = 0; line < n; line++) {
      for (const isRow of [true, false]) {
        const cells = [];
        for (let k = 0; k < n; k++) cells.push(isRow ? line * n + k : k * n + line);
        for (let v = 1; v <= n; v++) {
          if (cells.some((i) => values[i] === v)) continue;
          const spots = cells.filter((i) => !values[i] && cand[i] & (1 << v));
          if (spots.length === 1 && sol[spots[0]] === v) {
            const i = spots[0];
            return { cell: i, value: v, kind: 'hidden', text: 'Di ' + (isRow ? 'baris ' : 'kolom ') + (line + 1) + ', angka ' + v + ' hanya muat di satu tempat, yaitu ' + rc(i) + '. Kotak lain di garis ini tidak bisa diisi ' + v + ' karena aturan kandang atau baris/kolomnya.' };
          }
        }
      }
    }
    // 5. fallback: reveal cell in the most constrained cage
    let pick = -1, pc = 99;
    for (let i = 0; i < N; i++) if (!values[i] && popcount(cand[i]) < pc) { pc = popcount(cand[i]); pick = i; }
    if (pick < 0) return null;
    const cage = cageOf[pick];
    const opts = maskList(cand[pick]);
    return { cell: pick, value: sol[pick], kind: 'reveal', text: 'Kotak di ' + rc(pick) + ' masih punya pilihan ' + opts.join(', ') + '. Kalau dicoba satu per satu, hanya ' + sol[pick] + ' yang membuat kandang ' + cageLabel(cage) + ' dan semua baris/kolom tetap benar.' };
  }

  const api = { generate, solve, candidates, hint, cageLabel, hashStr, opOk, maskList, DIFF };
  root.KenKen = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  // Worker mode
  if (typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope) {
    self.onmessage = (e) => {
      const { id, n, level, seed } = e.data;
      const puz = generate(n, level, seed);
      self.postMessage({ id, puz });
    };
  }
})(typeof self !== 'undefined' ? self : this);
