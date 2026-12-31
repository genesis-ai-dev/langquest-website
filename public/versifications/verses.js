// One text, many ways to divide it into verses. The text of one place runs across the chart as
// colored lines (one color for each text piece that the Bibles show by agreement). Each column is one way of numbering
// (a group of Bibles), placed by a family tree, so that the columns change a little at a time.
// Each column draws its verse boxes over the lines. A gray curve joins the same verse number from
// column to column: it stays flat where the number stays on the same text and bends where it moves.
(function () {
  const vz = window.vz;
  const region = () => String(dash.params().strataRegion || 'MRK 9:42');
  const mode = () => (dash.params().strataMode === 'text' ? 'text' : 'flow');
  dash.draw('strata-mode', (el) => {
    el.replaceChildren();
    for (const [v, lab] of [
      ['flow', 'Verse numbers fixed, text lines move'],
      ['text', 'Text fixed, verse boxes move']
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tp-link strata-mode-btn';
      b.textContent = lab;
      b.setAttribute('aria-pressed', String(mode() === v));
      if (mode() === v) {
        b.style.background =
          'var(--cds-chart-reference-tint, rgba(123,85,199,.12))';
        b.style.borderColor = 'var(--cds-chart-categorical-4)';
        b.style.fontWeight = '600';
      }
      b.onclick = () => dash.setParams({ strataMode: v });
      el.appendChild(b);
    }
  });
  // the order of the columns: the default, or an order that the reader picks
  const SORTS = ['near', 'bibles', 'languages', 'like'];
  const sortBy = () => {
    const v = dash.params().strataSort;
    return SORTS.includes(v) ? v : 'near';
  };
  dash.draw('strata-sort', (sel) => {
    const name = {
      near:
        mode() === 'flow'
          ? 'Lines bend least (each column is near its left neighbor)'
          : 'Family tree (near columns differ little)',
      bibles: 'Most Bibles first',
      languages: 'Most languages first',
      like: 'Most like the largest group first'
    };
    sel.replaceChildren(...SORTS.map((v) => new Option(name[v], v)));
    sel.value = sortBy();
    sel.onchange = () =>
      dash.setParams({ strataSort: sel.value === 'near' ? null : sel.value });
  });
  const KIND = {
    same: {
      fill: 'var(--color-panel)',
      stroke: 'var(--cds-chart-axis, #9a9a9a)',
      label: 'same number as most Bibles'
    },
    moved: {
      fill: 'color-mix(in srgb, var(--cds-chart-categorical-4) 40%, var(--color-bg))',
      stroke: 'var(--cds-chart-categorical-4)',
      label: 'another number'
    },
    joined: {
      fill: 'color-mix(in srgb, var(--cds-chart-categorical-1, #2a78c8) 40%, var(--color-bg))',
      stroke: 'var(--cds-chart-categorical-1, #2a78c8)',
      label: 'one number for two or more parts'
    },
    title: {
      fill: 'color-mix(in srgb, var(--cds-chart-status-warning, #d79a1e) 45%, var(--color-bg))',
      stroke: 'var(--cds-chart-status-warning, #d79a1e)',
      label: 'kept, but with no verse number'
    },
    empty: {
      fill: 'var(--color-bg)',
      stroke: 'var(--cds-chart-muted)',
      dash: '3 3',
      label: 'number kept, text left out'
    },
    gap: {
      fill: 'transparent',
      stroke: 'var(--cds-chart-status-critical)',
      dash: '4 3',
      label: 'text left out'
    },
    added: {
      fill: 'color-mix(in srgb, var(--cds-chart-status-good) 45%, var(--color-bg))',
      stroke: 'var(--cds-chart-status-good)',
      label: 'text that most Bibles do not have here'
    }
  };
  for (const [k, s] of Object.entries(KIND))
    dash.draw('sk-' + k, (el) => {
      el.style.background = s.fill;
      el.style.borderRadius = '6px';
      el.style.border = `1.5px ${s.dash ? 'dashed' : 'solid'} ${s.stroke}`;
    });
  dash.draw('sk-line', (el) => {
    el.style.background =
      'linear-gradient(180deg, transparent 2px, #d0705a 2px, #d0705a 4px, transparent 4px, transparent 6px, #5a8fd0 6px, #5a8fd0 8px, transparent 8px)';
    el.style.border = '0';
  });
  dash.draw('sk-curve', (el) => {
    el.style.background = 'none';
    el.style.border = '0';
    el.style.borderTop = '1.5px solid var(--cds-chart-categorical-4)';
    el.style.borderRadius = '50% 50% 0 0';
    el.style.height = '8px';
    el.style.verticalAlign = '-4px';
  });

  dash.draw('strata-pick', (sel) => {
    const R = dash.data('strataRegions');
    sel.replaceChildren(
      ...(R.status === 'ok' ? R.data : []).map(
        (r) =>
          new Option(
            `${r.title} (${r.region}, ${vz.fmt(r.bibles)} Bibles)`,
            r.region
          )
      )
    );
    sel.value = region();
    sel.onchange = () =>
      dash.setParams({
        strataRegion: sel.value,
        strataRow: null,
        strataRowRegion: null
      });
  });

  const show = (t) => t.replace(/:0$/, ' title');
  // every verse number a label stands for: "9:43-44" -> 9:43, 9:44
  const numbers = (t) => {
    const m = /^(\d+):(\d+)-(\d+)$/.exec(t);
    if (m && +m[3] > +m[2] && +m[3] - +m[2] <= 12) {
      const out = [];
      for (let v = +m[2]; v <= +m[3]; v++) out.push(`${m[1]}:${v}`);
      return out;
    }
    return [t];
  };

  // UPGMA over the ways, with leaves in the order the tree gives (bigger group first)
  function treeOf(ways, nUnits) {
    const sig = ways.map((w) => {
      const s = new Map();
      for (const c of w.cells) {
        if (c[0] % 1) {
          s.set('a' + Math.floor(c[0]), c[2].join(','));
          continue;
        }
        for (let i = c[0]; i <= c[1]; i++)
          s.set('u' + i, `${c[0]}-${c[1]}:${c[2].join(',')}:${c[3] || ''}`);
      }
      return s;
    });
    const dist = (a, b) => {
      let d = 0;
      const keys = new Set([...sig[a].keys(), ...sig[b].keys()]);
      for (const k of keys) if (sig[a].get(k) !== sig[b].get(k)) d++;
      return d;
    };
    let nodes = ways.map((w, i) => ({
      leaves: [i],
      h: 0,
      n: w.bibles,
      kids: null
    }));
    const D = new Map();
    const dk = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
    for (let i = 0; i < ways.length; i++)
      for (let j = i + 1; j < ways.length; j++) D.set(dk(i, j), dist(i, j));
    const avg = (A, B) => {
      let s = 0;
      for (const a of A.leaves)
        for (const b of B.leaves) s += D.get(dk(a, b)) ?? 0;
      return s / (A.leaves.length * B.leaves.length);
    };
    while (nodes.length > 1) {
      let best = null;
      for (let i = 0; i < nodes.length; i++)
        for (let j = i + 1; j < nodes.length; j++) {
          const d = avg(nodes[i], nodes[j]);
          if (!best || d < best.d) best = { i, j, d };
        }
      const A = nodes[best.i],
        B = nodes[best.j];
      const kids = A.n >= B.n ? [A, B] : [B, A];
      const m = {
        leaves: [...kids[0].leaves, ...kids[1].leaves],
        h: Math.max(best.d / 2, A.h, B.h),
        n: A.n + B.n,
        kids
      };
      nodes = nodes.filter((_, k) => k !== best.i && k !== best.j);
      nodes.push(m);
    }
    return nodes[0];
  }

  // the verse number that most Bibles give a piece: "PSA 51 title" -> 51:0
  const homeOf = (u) => u.ref.replace(/^\S+ /, '').replace(' title', ':0');
  // what a Bible does with the text of a cell, by the verse numbers that most Bibles give the pieces
  const kindFor = (units) => {
    const refLab = units.map(homeOf);
    return (c) => {
      const [s, e, T, flag] = c;
      if (!T.length) return 'gap';
      if (s % 1) return 'added';
      if (flag === 'empty') return 'empty';
      if (T.every((t) => /:0$/.test(t))) return 'title';
      if (T.some((t) => t.includes('-')) || T.length < e - s + 1)
        return 'joined';
      const want = refLab
        .slice(s, e + 1)
        .filter((t, k, z) => !k || t !== z[k - 1]);
      if (T.length < want.length) return 'joined';
      return T.length === want.length && T.every((t, k) => t === want[k])
        ? 'same'
        : 'moved';
    };
  };
  // the places on view: the place in the list, and the places added with "Show more places at once",
  // in the order of the Bible
  const BOOKS =
    'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(
      ' '
    );
  const placeKey = (p) => {
    const [b, cv] = p.split(' ');
    const [c, v] = (cv || '0:0').split(':');
    return [BOOKS.indexOf(b) < 0 ? 99 : BOOKS.indexOf(b), +c, +v];
  };
  const more = () =>
    String(dash.params().strataMore || '')
      .split(',')
      .filter(Boolean);
  const places = () =>
    [...new Set([region(), ...more()])].sort((a, b) => {
      const A = placeKey(a),
        B = placeKey(b);
      return A[0] - B[0] || A[1] - B[1] || A[2] - B[2];
    });
  dash.draw('strata-more', (el) => {
    const R = dash.data('strataRegions');
    if (R.status !== 'ok') return;
    const open = el.querySelector('details')?.open || more().length > 0;
    el.replaceChildren();
    if (mode() !== 'flow') return;
    const d = document.createElement('details');
    d.open = open;
    el.appendChild(d);
    const s = document.createElement('summary');
    s.textContent = `Show more places at once (${places().length} of ${R.data.length} on view)`;
    d.appendChild(s);
    const row = document.createElement('div');
    row.className = 'strata-modes';
    d.appendChild(row);
    const add = (label, pressed, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tp-link';
      b.textContent = label;
      if (pressed != null) b.setAttribute('aria-pressed', String(pressed));
      if (pressed) {
        b.style.background =
          'var(--cds-chart-reference-tint, rgba(123,85,199,.12))';
        b.style.borderColor = 'var(--cds-chart-categorical-4)';
      }
      b.onclick = fn;
      row.appendChild(b);
    };
    const all = R.data.map((r) => r.region);
    add(`All ${all.length} places`, null, () =>
      dash.setParams({
        strataMore: all.filter((p) => p !== region()).join(',')
      })
    );
    add('Only the place above', null, () =>
      dash.setParams({ strataMore: null })
    );
    const on = new Set(places());
    for (const r of [...R.data].sort((a, b) => {
      const A = placeKey(a.region),
        B = placeKey(b.region);
      return A[0] - B[0] || A[1] - B[1] || A[2] - B[2];
    })) {
      if (r.region === region()) continue;
      add(r.title, on.has(r.region), () => {
        const m = new Set(more());
        if (m.has(r.region)) m.delete(r.region);
        else m.add(r.region);
        dash.setParams({ strataMore: [...m].join(',') || null });
      });
    }
  });

  const scrollKeep = new Map();
  // The window that a tap on a line opens: every Bible of the column, its language, and its own text
  // of the verse that holds the piece. The text of each place is one dataset (strataText_<n>), which
  // loads the first time a line of that place is tapped.
  function tapWindow(o) {
    const { rid, n, a, r, b } = o;
    document.querySelectorAll('.fl-modal').forEach((m) => m.remove());
    const back = document.createElement('div');
    back.className = 'fl-modal';
    back.setAttribute('role', 'dialog');
    back.setAttribute('aria-modal', 'true');
    const box = document.createElement('div');
    box.className = 'fl-modal-box';
    back.appendChild(box);
    const close = () => {
      back.remove();
      document.removeEventListener('keydown', onKey);
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    back.addEventListener('click', (ev) => {
      if (ev.target === back) close();
    });
    const head = document.createElement('div');
    head.className = 'tp-head';
    box.appendChild(head);
    const h = document.createElement('b');
    h.textContent = `${a.ref}: verse ${show(b.label)} in ${vz.fmt(r.bibles)} Bibles, ${vz.fmt(r.languages)} languages`;
    head.appendChild(h);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'tp-close';
    x.textContent = '×';
    x.setAttribute('aria-label', 'Close');
    x.onclick = close;
    head.appendChild(x);
    const eng = document.createElement('p');
    eng.className = 'fl-eng';
    const el1 = document.createElement('b');
    el1.textContent = `${a.src || 'English'}: `;
    eng.appendChild(el1);
    eng.appendChild(document.createTextNode(a.text || '(no text)'));
    box.appendChild(eng);
    if (b.atoms.length > 1) {
      const p2 = document.createElement('p');
      p2.className = 'muted';
      p2.textContent = `In this column, verse ${show(b.label)} also holds ${b.atoms
        .filter((x) => x !== a)
        .map((x) => x.short)
        .join(', ')}.`;
      box.appendChild(p2);
    }
    const status = document.createElement('p');
    status.className = 'muted';
    status.textContent = 'The text of each Bible is loading…';
    box.appendChild(status);
    const wrap = document.createElement('div');
    wrap.className = 'fl-modal-scroll';
    box.appendChild(wrap);
    document.querySelector('.vz').appendChild(back);
    x.focus();
    let tries = 0;
    const fill = () => {
      if (!back.isConnected) return;
      const T = n >= 0 ? dash.data('strataText_' + n) : { status: 'missing' };
      const SB = dash.data('strataBibles'),
        BB = dash.data('bibles');
      if (T.status === 'error' || T.status === 'missing') {
        status.textContent = 'The text of the Bibles did not load.';
        return;
      }
      if (T.status !== 'ok' || SB.status !== 'ok' || BB.status !== 'ok') {
        if (tries++ < 200) setTimeout(fill, 300);
        return;
      }
      const text = new Map(T.data.map((t) => [t.id + '|' + t.label, t.text]));
      const bib = new Map(BB.data.map((x) => [x.id, x]));
      const ids =
        r.ids ||
        SB.data
          .filter((x) => x.region === rid && +x.row === +r.row)
          .map((x) => x.id);
      const rows = ids
        .map((i) => bib.get(i) || { id: i })
        .sort(
          (p, q) =>
            String(p.language).localeCompare(String(q.language)) ||
            String(p.title).localeCompare(String(q.title))
        );
      status.textContent = `Each Bible's own text of its verse ${show(b.label)}. The verse can hold more than the piece you tapped.`;
      const tb = document.createElement('table');
      wrap.appendChild(tb);
      const hr = tb.createTHead().insertRow();
      for (const t of ['Language', 'Bible', 'Text']) {
        const th = document.createElement('th');
        th.textContent = t;
        hr.appendChild(th);
      }
      const body = tb.createTBody();
      for (const x of rows) {
        const tr = body.insertRow();
        tr.insertCell().textContent = x.language || x.lang || '';
        const name = tr.insertCell();
        name.textContent = x.title || x.id;
        const cr = document.createElement('div');
        cr.className = 'muted';
        cr.textContent = vz.credit(x);
        name.appendChild(cr);
        const td = tr.insertCell();
        td.className = 'fl-text';
        td.textContent =
          x.textShown === false
            ? vz.HIDDEN
            : text.get(x.id + '|' + b.label) || '(no text)';
      }
    };
    fill();
  }

  // The order that bends the lines least: start with the largest column, then always the nearest one,
  // then turn parts of the order around while that makes the total smaller.
  // C: the cost of each pair of columns. cols: the columns, each with its number of Bibles.
  function leastBend(C, cols, passes = 40) {
    const start = d3.maxIndex(cols, (c) => +c.bibles);
    let order = [start];
    const left = new Set(cols.map((_, i) => i));
    left.delete(start);
    while (left.size) {
      const last = order[order.length - 1];
      let best = null;
      for (const j of left)
        if (
          best == null ||
          C[last][j] < C[last][best] ||
          (C[last][j] === C[last][best] && +cols[j].bibles > +cols[best].bibles)
        )
          best = j;
      order.push(best);
      left.delete(best);
    }
    for (let pass = 0, better = true; better && pass < passes; pass++) {
      better = false;
      for (let i = 1; i < order.length - 1; i++)
        for (let j = i + 1; j < order.length; j++) {
          const a = order[i - 1],
            b = order[i],
            c = order[j],
            d = order[j + 1];
          const delta = C[a][c] - C[a][b] + (d == null ? 0 : C[b][d] - C[c][d]);
          if (delta < -1e-9) {
            order = [
              ...order.slice(0, i),
              ...order.slice(i, j + 1).reverse(),
              ...order.slice(j + 1)
            ];
            better = true;
          }
        }
    }
    return order;
  }
  // The orders that the reader can pick. Equal columns stand by their Bibles, then their languages.
  function pickedOrder(sort, C, cols) {
    const start = d3.maxIndex(cols, (c) => +c.bibles);
    const by = {
      bibles: () => 0,
      languages: (i) => -cols[i].languages,
      like: (i) => (i === start ? -1 : C[start][i])
    }[sort];
    return cols
      .map((_, i) => i)
      .sort(
        (a, b) =>
          by(a) - by(b) ||
          cols[b].bibles - cols[a].bibles ||
          cols[b].languages - cols[a].languages ||
          a - b
      );
  }
  // What changes in each column from the nearest column on the left that has the place.
  function changesOf(order, atoms, where, absent) {
    const lab = (b) => (b ? show(b.label) : 'left out');
    const refs = (b) => b.atoms.map((x) => x.short).join(' + ');
    return order.map((wi, k) => {
      if (absent(wi)) return [];
      let pk = k - 1;
      while (pk >= 0 && absent(order[pk])) pk--;
      if (pk < 0) return [];
      const pw = order[pk],
        out = [],
        seen = new Set();
      for (const a of atoms) {
        const A = where[pw].get(a.id),
          B = where[wi].get(a.id);
        if (!A && !B) continue;
        let s;
        if (!B) s = `${a.short} left out`;
        else if (!A) s = `${a.short} added as ${lab(B)}`;
        else if (A.label === B.label && A.atoms.length === B.atoms.length)
          continue;
        else if (B.atoms.length > 1 && B.atoms.length >= A.atoms.length)
          s = `${lab(B)} = ${refs(B)}`;
        else if (A.atoms.length > 1)
          s = `${lab(A)} splits: ${A.atoms
            .map((x) => lab(where[wi].get(x.id)))
            .filter((v, i, z) => z.indexOf(v) === i)
            .join(' + ')}`;
        else s = `${lab(A)} → ${lab(B)}`;
        if (!seen.has(s)) {
          seen.add(s);
          out.push(s);
        }
      }
      if (!out.length && pk < k - 1)
        out.push('same as the last column with this place');
      return out;
    });
  }
  // The row of each piece in each column. A verse such as 9:45-46 holds the numbers 9:45 and 9:46, so a
  // line that comes from 9:45 stays on the row of 9:45: the Bible groups the verses, it does not renumber
  // them. A line changes its row only where the column does not have that number for the piece.
  function rowsOf(order, atoms, where, rowIx) {
    const rows = order.map(() => new Map());
    for (const a of atoms) {
      const box = order.map((wi) => where[wi].get(a.id));
      let prev = null;
      for (let k = 0; k < order.length; ) {
        if (!box[k]) {
          k++;
          continue;
        }
        // the numbers that hold the piece in this column and in as many of the next columns as possible
        let can = box[k].nums,
          end = k + 1;
        for (; end < order.length; end++) {
          if (!box[end]) continue;
          const both = can.filter((n) => box[end].nums.includes(n));
          if (!both.length) break;
          can = both;
        }
        // of these, the number that most Bibles give the piece, or else the nearest one
        const near = rowIx.get(a.home) ?? rowIx.get(prev) ?? rowIx.get(can[0]);
        const row = can.includes(a.home)
          ? a.home
          : can[d3.minIndex(can, (n) => Math.abs(rowIx.get(n) - near))];
        for (; k < end; k++) if (box[k]) rows[k].set(a.id, row);
        prev = row;
      }
    }
    // inside one verse the pieces keep the order of the text
    order.forEach((wi, k) => {
      for (const b of new Set(where[wi].values())) {
        let low = null;
        for (const a of b.atoms) {
          const row = rows[k].get(a.id);
          if (low != null && rowIx.get(row) < rowIx.get(low))
            rows[k].set(a.id, low);
          else low = row;
        }
      }
    });
    return rows;
  }

  // Verse numbers fixed, text moves: each row is one verse number. Each column is one way of numbering
  // (a group of Bibles) and draws its verses as boxes on those rows. Each piece of text that no Bible
  // divides is one line; its thickness is its length. The line runs from column to column on the row of
  // its verse number, and bends only where the number changes. The reader picks the order of the columns.
  // flowModel does the work that does not depend on the zoom, once for each place.
  const flowCache = new Map();
  function flowModel(o) {
    const { units, ways, kindOf, rid } = o;
    if (flowCache.has(rid)) return flowCache.get(rid);
    const vkey = (n) => {
      const m = /^(\d+):(\d+)(.*)$/.exec(n);
      return m ? [+m[1], +m[2], m[3]] : [1e9, 0, n];
    };
    const cmp = (a, b) => {
      const A = vkey(a),
        B = vkey(b);
      return (
        A[0] - B[0] || A[1] - B[1] || String(A[2]).localeCompare(String(B[2]))
      );
    };
    // pieces: a text piece that some Bible splits into k verses is k smaller pieces
    const pieces = units.map(() => 1),
      addPieces = new Map();
    for (const w of ways)
      for (const c of w.cells) {
        if (c[0] % 1) {
          const s = Math.floor(c[0]);
          addPieces.set(s, Math.max(addPieces.get(s) || 0, c[2].length));
          continue;
        }
        if (c[0] === c[1] && c[2].length > 1)
          pieces[c[0]] = Math.max(pieces[c[0]], c[2].length);
      }
    const hue = (i) =>
      d3
        .hcl(
          25 + (units.length > 1 ? (285 * i) / (units.length - 1) : 0),
          52,
          58
        )
        .formatHex();
    const atoms = [];
    const addAtoms = (s) => {
      for (let j = 0; j < (addPieces.get(s) || 0); j++)
        atoms.push({
          id: `a${s}.${j}`,
          unit: null,
          home: null,
          slot: s,
          j,
          len: 40,
          color: '#3f9a63',
          ref: 'Extra text',
          short: 'extra text',
          text: '(Most Bibles do not have this text here. Some Bibles have text in this place.)'
        });
    };
    addAtoms(-1);
    units.forEach((u, i) => {
      const words = String(u.text || '')
          .split(/\s+/)
          .filter(Boolean),
        p = pieces[i];
      for (let j = 0; j < p; j++) {
        const part = words
          .slice(
            Math.round((j * words.length) / p),
            Math.round(((j + 1) * words.length) / p)
          )
          .join(' ');
        const c =
          p > 1
            ? d3
                .hcl(hue(i))
                .brighter(j * 0.45)
                .formatHex()
            : hue(i);
        atoms.push({
          id: `${i}.${j}`,
          unit: i,
          home: homeOf(u),
          j,
          len: (+u.len || 0) / p,
          color: c,
          src: u.src || '',
          ref:
            show(u.ref.replace(/^\S+ /, '').replace(' title', ':0')) +
            (u.part ? ` (piece ${u.part})` : '') +
            (p > 1 ? ` (part ${j + 1} of ${p})` : ''),
          text: p > 1 ? part : u.text || '',
          short:
            show(u.ref.replace(/^\S+ /, '').replace(' title', ':0')) +
            (u.part ? ` (${u.part})` : '') +
            (p > 1 ? ` (${'abcdefgh'[j] || j + 1})` : '')
        });
      }
      addAtoms(i);
    });
    const atomsOf = (s, e) =>
      atoms.filter((a) => a.unit != null && a.unit >= s && a.unit <= e);
    const thick = (a) =>
      Math.max(1.6, Math.min(10, 1.2 + 0.62 * Math.sqrt(a.len || 0)));
    // boxes of each way, and the box of each piece
    const boxes = ways.map(() => []),
      where = ways.map(() => new Map());
    ways.forEach((w, wi) => {
      for (const c of w.cells) {
        const kind = kindOf(c);
        if (kind === 'gap') continue;
        const A =
          kind === 'added'
            ? atoms.filter((a) => a.slot === Math.floor(c[0]))
            : atomsOf(c[0], c[1]);
        const T = c[2],
          m = T.length;
        T.forEach((t, li) => {
          const mine =
            kind === 'empty'
              ? []
              : A.filter(
                  (a, ai) =>
                    Math.min(m - 1, Math.floor((ai * m) / A.length)) === li
                );
          const b = { label: t, kind, nums: numbers(t), atoms: mine };
          boxes[wi].push(b);
          for (const a of mine) where[wi].set(a.id, b);
        });
      }
    });
    // rows: every verse number that any Bible of the place uses, in order, each with its own reference
    const rowsAll = [
      ...new Set(boxes.flatMap((bs) => bs.flatMap((b) => b.nums)))
    ].sort(cmp);
    const rowIx = new Map(rowsAll.map((r, i) => [r, i]));
    // the bend between two ways: rows moved x thickness. A group that holds the same number bends
    // nothing, but it counts a little, so that ways with the same groups stand together.
    const mid = (b) => d3.mean(b.nums, (n) => rowIx.get(n));
    const apart = (A, B) =>
      A.nums.some((n) => B.nums.includes(n))
        ? 0
        : d3.min(A.nums, (n) =>
            d3.min(B.nums, (v) => Math.abs(rowIx.get(n) - rowIx.get(v)))
          );
    const C = ways.map((_, a) =>
      ways.map((_, b) => {
        let t = 0;
        for (const at of atoms) {
          const A = where[a].get(at.id),
            B = where[b].get(at.id),
            th = thick(at);
          if (!A || !B) {
            if (A || B) t += 3 * th;
            continue;
          }
          t += th * (apart(A, B) + 0.1 * Math.abs(mid(A) - mid(B)));
        }
        return t;
      })
    );
    let rowH = 36;
    for (const bs of boxes)
      for (const b of bs)
        rowH = Math.max(
          rowH,
          (d3.sum(b.atoms, thick) + 4 * Math.max(0, b.atoms.length - 1) + 26) /
            b.nums.length
        );
    rowH = Math.min(rowH, 64);
    const u0 = String((units[0] || {}).ref || '')
      .split(' ')
      .pop();
    const m = {
      rid,
      title: o.title,
      ways,
      atoms,
      thick,
      boxes,
      where,
      rowsAll,
      rowIx,
      near: leastBend(C, ways),
      rowH,
      C,
      firstRow: rowIx.has(u0) ? rowIx.get(u0) : 0
    };
    flowCache.set(rid, m);
    return m;
  }
  // one place with its columns in the order that the reader picked
  function inOrder(m, sort) {
    const order = sort === 'near' ? m.near : pickedOrder(sort, m.C, m.ways);
    return {
      ...m,
      order,
      changes: changesOf(order, m.atoms, m.where, () => false),
      rows: rowsOf(order, m.atoms, m.where, m.rowIx)
    };
  }

  // Stacked places: one set of columns for all of them. A column is a group of Bibles that numbers
  // every place on view in the same way, so a column holds the same Bibles in every band. Where the
  // Bibles of a column do not have a place, that band leaves the column empty.
  const comboCols = new Map();
  function sameColumns(models, sbRows, bbRows, sort) {
    const lang = new Map(bbRows.map((b) => [b.id, b.language || b.lang || '']));
    const rowOf = models.map((m) => {
      const mm = new Map();
      for (const x of sbRows) if (x.region === m.rid) mm.set(x.id, +x.row);
      return mm;
    });
    const wiOf = models.map((m) => new Map(m.ways.map((w, i) => [+w.row, i])));
    const groups = new Map();
    const ids = new Set();
    rowOf.forEach((mm) => mm.forEach((_, id) => ids.add(id)));
    for (const id of ids) {
      const key = rowOf.map((mm) => (mm.has(id) ? mm.get(id) : -1)).join(',');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(id);
    }
    const cols = [...groups.entries()].map(([key, list]) => {
      const lc = new Map();
      for (const i of list) {
        const l = lang.get(i);
        lc.set(l, (lc.get(l) || 0) + 1);
      }
      const ex = [...lc.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map((x) => x[0])
        .filter(Boolean)
        .join(', ');
      return {
        combo: models.map((m) => m.rid).join('+') + ':' + key,
        rows: key.split(',').map(Number),
        ids: list,
        bibles: list.length,
        languages: lc.size,
        example: ex
      };
    });
    // the order that bends the lines least over all the places; a column without the place costs as much as the worst bend there
    const pen = models.map((m) => d3.max(m.C.flat()) || 1);
    const cost = (a, b) => {
      let t = 0;
      models.forEach((m, p) => {
        const A = cols[a].rows[p],
          B = cols[b].rows[p];
        if (A < 0 && B < 0) return;
        if (A < 0 || B < 0) {
          t += pen[p];
          return;
        }
        t += m.C[wiOf[p].get(A)][wiOf[p].get(B)];
      });
      return t;
    };
    const n = cols.length;
    const C = cols.map((_, a) =>
      cols.map((_, b) => (a === b ? 0 : cost(a, b)))
    );
    const order =
      sort === 'near'
        ? leastBend(C, cols, n > 300 ? 4 : 40)
        : pickedOrder(sort, C, cols);
    comboCols.clear();
    for (const c of cols) comboCols.set(c.combo, c);
    return models.map((m, p) => {
      const ways = order.map((ci) => {
        const c = cols[ci],
          wi = c.rows[p] < 0 ? -1 : wiOf[p].get(c.rows[p]);
        const base = wi < 0 ? { absent: true, cells: [] } : m.ways[wi];
        return {
          ...base,
          combo: c.combo,
          ids: c.ids,
          bibles: c.bibles,
          languages: c.languages,
          example: c.example,
          wi
        };
      });
      const boxes = ways.map((w) => (w.wi < 0 ? [] : m.boxes[w.wi]));
      const where = ways.map((w) => (w.wi < 0 ? new Map() : m.where[w.wi]));
      const ord = ways.map((_, k) => k);
      return {
        ...m,
        ways,
        boxes,
        where,
        order: ord,
        changes: changesOf(ord, m.atoms, where, (k) => ways[k].absent),
        rows: rowsOf(ord, m.atoms, where, m.rowIx),
        combo: true
      };
    });
  }

  // The zoom of the view: x for the columns, y for the rows. A pinch changes it; so do the buttons.
  const zoom = { x: 1, y: 1 };
  const ZMIN = 0.02,
    ZMAX = 4;
  const STRIP = 60,
    BASE_COL = 112,
    HEAD_FULL = 104,
    BAND_TITLE = 30;
  const clampZ = (v) => Math.max(ZMIN, Math.min(ZMAX, v));
  const headOf = (colW) => (colW >= 90 ? HEAD_FULL : colW >= 34 ? 44 : 22);

  // one place: a title bar, the column heads and the picture. The heads and the verse numbers stay in view.
  // part: 'all' = title, column heads and picture; with one set of columns for stacked places, 'head' draws the
  // column heads once at the top, and 'body' draws each place without heads (headTop = height of the shared heads).
  function drawBand(wrap, m, picked, tip, multi, part = 'all', headTop = 0) {
    const zx = zoom.x,
      zy = zoom.y;
    const {
      ways,
      atoms,
      boxes,
      where,
      rowsAll,
      rowIx,
      order,
      changes,
      rows,
      rid
    } = m;
    const nC = order.length;
    const colW = BASE_COL * zx,
      rowH = m.rowH * zy;
    const ts = Math.min(1, zy);
    const thick = (a) => Math.max(0.6, m.thick(a) * ts);
    const pad = Math.min(8, colW * 0.07);
    const headH =
      part === 'body'
        ? 0
        : part === 'head'
          ? colW >= 90
            ? 44
            : headOf(colW)
          : headOf(colW);
    const MW = nC * colW + 24,
      BH = rowsAll.length * rowH + 12;
    const rowY = (r) => 6 + rowIx.get(r) * rowH;
    const cx = (k) => 10 + k * colW;
    const desc = (r) =>
      `${vz.fmt(r.bibles)} Bibles in ${vz.fmt(r.languages)} languages`;
    const isPicked = m.combo
      ? (r) => !!picked && picked.combo === r.combo
      : (r) => !!picked && picked.rid === rid && picked.row === +r.row;
    const pick = m.combo
      ? (r) =>
          dash.setParams(
            isPicked(r)
              ? { strataCombo: null, strataRow: null, strataRowRegion: null }
              : { strataCombo: r.combo, strataRow: null, strataRowRegion: null }
          )
      : (r) =>
          dash.setParams(
            isPicked(r)
              ? { strataRow: null, strataRowRegion: null }
              : { strataRow: +r.row, strataRowRegion: rid }
          );

    const band = part === 'head' ? wrap : document.createElement('div');
    if (part !== 'head') {
      band.className = 'fl-band';
      band.dataset.rid = rid;
      wrap.appendChild(band);
    }
    if (multi && part !== 'head') {
      const t = document.createElement('div');
      t.className = 'fl-band-title';
      t.style.width = STRIP + MW + 'px';
      t.style.height = BAND_TITLE + 'px';
      t.style.top = headTop + 'px';
      const tt = document.createElement('span');
      tt.textContent = `${m.title} (${rid}, ${vz.fmt(
        d3.sum(
          ways.filter((w) => !w.absent),
          (w) => +w.bibles
        )
      )} Bibles)`;
      t.appendChild(tt);
      band.appendChild(t);
    }
    const head = document.createElement('div');
    head.className = 'fl-head';
    head.style.width = STRIP + MW + 'px';
    head.style.top = (part === 'head' || !multi ? 0 : BAND_TITLE) + 'px';
    if (part !== 'body') band.appendChild(head);
    const corner = document.createElement('div');
    corner.className = 'fl-corner';
    corner.style.width = STRIP + 'px';
    corner.style.height = headH + 'px';
    head.appendChild(corner);
    const body = document.createElement('div');
    body.className = 'fl-body';
    body.style.width = STRIP + MW + 'px';
    if (part !== 'head') band.appendChild(body);
    const strip = document.createElement('div');
    strip.className = 'fl-strip';
    strip.style.width = STRIP + 'px';
    strip.style.height = BH + 'px';
    body.appendChild(strip);
    const cs = d3
      .select(corner)
      .append('svg')
      .attr('width', STRIP)
      .attr('height', headH);
    cs.append('text')
      .attr('x', 6)
      .attr('y', headH - 8)
      .style('font-weight', '600')
      .style('fill', 'var(--color-fg)')
      .text('Verse');
    // verse numbers: every row while there is room; with less room, every second, fifth or tenth row
    const ss = d3
      .select(strip)
      .append('svg')
      .attr('width', STRIP)
      .attr('height', BH);
    const every =
      rowH >= 13 ? 1 : [2, 5, 10, 20, 50].find((n) => n * rowH >= 13) || 100;
    rowsAll.forEach((r, i) => {
      const y = rowY(r);
      if (rowH >= 6)
        ss.append('line')
          .attr('x1', 0)
          .attr('x2', STRIP)
          .attr('y1', y)
          .attr('y2', y)
          .style('stroke', 'var(--color-fg)')
          .style('stroke-opacity', 0.1);
      if (i % every === 0)
        ss.append('text')
          .attr('x', 6)
          .attr('y', y + Math.min(rowH / 2 + 4, 12))
          .style('font-size', rowH >= 13 ? '12px' : '10px')
          .style('font-weight', '600')
          .style('fill', 'var(--color-fg)')
          .text(show(r));
    });
    // column heads
    const hs = d3
      .select(head)
      .append('svg')
      .attr('width', MW)
      .attr('height', headH)
      .style('display', 'block');
    const cIn = Math.min(2, colW * 0.05);
    const most = d3.max(ways, (w) => +w.bibles);
    (part === 'body' ? [] : order).forEach((wi, k) => {
      const r = ways[wi],
        sel = isPicked(r),
        ch = changes[k];
      const g = hs
        .append('g')
        .style('cursor', 'pointer')
        .on('click', () => pick(r))
        .on('pointermove', (ev) =>
          tip.show(
            ev,
            part === 'head'
              ? [desc(r), String(r.example || ''), 'Click to list the Bibles']
              : r.absent
                ? [
                    desc(r),
                    String(r.example || ''),
                    'These Bibles do not have this place.',
                    'Click to list the Bibles'
                  ]
                : [
                    desc(r),
                    String(r.example || ''),
                    k
                      ? 'Changes from the column on the left:'
                      : +r.bibles === most
                        ? 'The largest group of Bibles'
                        : '',
                    ...ch.slice(0, 12),
                    ch.length > 12 ? `and ${ch.length - 12} more` : '',
                    'Click to list the Bibles'
                  ]
          )
        )
        .on('pointerleave', () => tip.hide());
      g.append('rect')
        .attr('x', cx(k) + cIn)
        .attr('y', 4)
        .attr('width', Math.max(0.5, colW - 2 * cIn))
        .attr('height', headH - 6)
        .attr('rx', Math.min(8, colW / 4))
        .style(
          'fill',
          sel
            ? 'var(--cds-chart-reference-tint, rgba(123,85,199,.12))'
            : k % 2
              ? 'color-mix(in srgb, var(--color-fg) 4%, var(--color-panel))'
              : 'var(--color-panel)'
        )
        .style(
          'stroke',
          sel ? 'var(--cds-chart-categorical-4)' : 'var(--color-border-line)'
        );
      if (colW >= 90) {
        g.append('text')
          .attr('x', cx(k) + 8)
          .attr('y', 19)
          .style('font-weight', '700')
          .style('font-size', '13px')
          .style('fill', 'var(--color-fg)')
          .text(`${vz.fmt(r.bibles)} Bibles`);
        g.append('text')
          .attr('x', cx(k) + 8)
          .attr('y', 33)
          .style('font-size', '10.5px')
          .text(`${vz.fmt(r.languages)} languages`);
        const lines =
          part === 'head'
            ? []
            : r.absent
              ? ['not in this place']
              : k
                ? ch.slice(0, 4)
                : +r.bibles === most
                  ? ['most Bibles']
                  : [];
        lines.forEach((t, i) => {
          const s =
            i === 3 && ch.length > 4 ? `+${ch.length - 3} more changes` : t;
          g.append('text')
            .attr('x', cx(k) + 8)
            .attr('y', 50 + i * 12)
            .style('font-size', '9.5px')
            .style('fill', 'var(--color-fg)')
            .text(s.length > 21 ? s.slice(0, 20) + '…' : s);
        });
      } else if (colW >= 34) {
        g.append('text')
          .attr('x', cx(k) + colW / 2)
          .attr('y', 20)
          .attr('text-anchor', 'middle')
          .style('font-weight', '700')
          .style('font-size', '11px')
          .style('fill', 'var(--color-fg)')
          .text(vz.fmt(r.bibles));
        g.append('text')
          .attr('x', cx(k) + colW / 2)
          .attr('y', 33)
          .attr('text-anchor', 'middle')
          .style('font-size', '9px')
          .text('Bibles');
      }
    });
    if (part === 'head') return { headH };
    // the main picture
    const svg = d3
      .select(body)
      .append('svg')
      .attr('width', MW)
      .attr('height', BH)
      .style('display', 'block')
      .attr('role', 'img')
      .attr(
        'aria-label',
        'Verse numbers as fixed rows, and the text as lines that move into the verse that holds them in each group of Bibles'
      );
    order.forEach((wi, k) => {
      const r = ways[wi],
        sel = isPicked(r);
      if (!sel && !(k % 2)) return;
      svg
        .append('rect')
        .attr('x', cx(k) + cIn)
        .attr('y', 0)
        .attr('width', Math.max(0.5, colW - 2 * cIn))
        .attr('height', BH)
        .attr('rx', Math.min(8, colW / 4))
        .style(
          'fill',
          sel
            ? 'var(--cds-chart-reference-tint, rgba(123,85,199,.12))'
            : 'color-mix(in srgb, var(--color-fg) 3%, transparent)'
        )
        .style('stroke', sel ? 'var(--cds-chart-categorical-4)' : 'none')
        .style('pointer-events', 'none');
    });
    if (rowH >= 6) {
      const rg = svg.append('g').style('pointer-events', 'none');
      [...rowsAll, null].forEach((r) => {
        const y = r == null ? 6 + rowsAll.length * rowH : rowY(r);
        rg.append('line')
          .attr('x1', 4)
          .attr('x2', MW)
          .attr('y1', y)
          .attr('y2', y)
          .style('stroke', 'var(--color-fg)')
          .style('stroke-opacity', 0.07);
      });
    }
    const at = order.map(() => new Map());
    const boxG = svg.append('g');
    const pills = colW >= 46 && rowH >= 22;
    const inset = Math.min(3, rowH * 0.1);
    const gapA = Math.min(4, rowH * 0.08);
    // the height of each line on a row. The pieces that most Bibles give this number have one fixed height,
    // so their lines stay level; other pieces go above or below them, in the order of the text.
    const stack = (row, list) => {
      const top = rowY(row) + inset + (pills ? 20 : 0),
        end = rowY(row) + rowH - inset;
      const tot = d3.sum(list, thick) + gapA * Math.max(0, list.length - 1);
      let yy = Math.max(top, (top + end) / 2 - tot / 2);
      if (yy + tot > end - 1) yy = Math.max(top, end - 1 - tot);
      const out = new Map();
      for (const a of list) {
        const t = thick(a);
        out.set(a.id, yy + t / 2);
        yy += t + gapA;
      }
      return { out, top, end };
    };
    const ownY = new Map();
    const heights = (row, list) => {
      const free = stack(row, list);
      const own = list.filter((a) => a.home === row);
      if (!own.length) return free.out;
      if (!ownY.has(row))
        ownY.set(
          row,
          stack(
            row,
            atoms.filter((a) => a.home === row)
          ).out
        );
      const fixed = ownY.get(row),
        out = new Map(own.map((a) => [a.id, fixed.get(a.id)]));
      const i0 = list.indexOf(own[0]),
        i1 = list.indexOf(own[own.length - 1]);
      if (i1 - i0 + 1 !== own.length) return free.out;
      // the other pieces, from the fixed line outward (dir -1 = up, 1 = down); false = no room for them
      const beside = (near, others, dir, edge) => {
        let y = fixed.get(near.id) + (dir * thick(near)) / 2;
        const gap = Math.min(
          gapA,
          (Math.abs(edge - y) - d3.sum(others, thick)) / (others.length || 1)
        );
        if (gap < 0.5 * ts) return !others.length;
        for (const a of others) {
          const t = thick(a);
          out.set(a.id, y + dir * (gap + t / 2));
          y += dir * (gap + t);
        }
        return true;
      };
      return beside(own[0], list.slice(0, i0).reverse(), -1, free.top - 1) &&
        beside(own[own.length - 1], list.slice(i1 + 1), 1, free.end + 1)
        ? out
        : free.out;
    };
    order.forEach((wi, k) => {
      const r = ways[wi];
      for (const b of boxes[wi]) {
        const ys = b.nums.filter((n) => rowIx.has(n)).map(rowY);
        const yA = Math.min(...ys) + inset,
          yB = Math.max(...ys) + rowH - inset;
        const st = KIND[b.kind];
        const g = boxG
          .append('g')
          .style('cursor', 'pointer')
          .on('click', () => pick(r))
          .on('pointermove', (ev) =>
            tip.show(ev, [
              `Verse ${show(b.label)}`,
              st.label,
              b.atoms
                .map((a) => a.text)
                .join(' ')
                .slice(0, 260),
              `This column: ${desc(r)}`,
              String(r.example || '')
            ])
          )
          .on('pointerleave', () => tip.hide());
        g.append('rect')
          .attr('x', cx(k) + pad)
          .attr('y', yA)
          .attr('width', Math.max(0.5, colW - 2 * pad))
          .attr('height', Math.max(0.5, yB - yA))
          .attr('rx', Math.min(9, colW / 6, rowH / 3))
          .style(
            'fill',
            b.kind === 'same'
              ? 'color-mix(in srgb, var(--color-panel) 70%, transparent)'
              : `color-mix(in srgb, ${st.stroke} ${pills ? 10 : 22}%, var(--color-panel))`
          )
          .style('stroke', st.stroke)
          .style(
            'stroke-width',
            b.kind === 'same' ? (pills ? 1 : 0.4) : pills ? 1.6 : 0.8
          )
          .style('stroke-opacity', b.kind === 'same' ? 0.5 : 0.95)
          .style('stroke-dasharray', pills ? st.dash || null : null);
        if (pills) {
          const l = show(b.label),
            pw = Math.min(colW - 24, l.length * 5.9 + 10);
          g.append('rect')
            .attr('x', cx(k) + 12)
            .attr('y', yA + 3)
            .attr('width', pw)
            .attr('height', 15)
            .attr('rx', 7.5)
            .style('fill', st.fill)
            .style('stroke', st.stroke)
            .style('stroke-width', 0.8);
          g.append('text')
            .attr('x', cx(k) + 12 + pw / 2)
            .attr('y', yA + 14)
            .attr('text-anchor', 'middle')
            .style('pointer-events', 'none')
            .style('font-size', '10px')
            .style('font-weight', b.kind === 'same' ? '400' : '600')
            .style('fill', 'var(--color-fg)')
            .text(
              l.length * 5.9 + 10 > colW - 24
                ? l.slice(0, Math.max(1, Math.floor((colW - 34) / 5.9))) + '…'
                : l
            );
        }
        for (const [row, list] of d3.group(b.atoms, (a) => rows[k].get(a.id)))
          for (const [id, y] of heights(row, list)) at[k].set(id, y);
      }
    });
    const lineG = svg.append('g').style('fill', 'none');
    const ringG = svg.append('g').style('pointer-events', 'none');
    const hitG = svg.append('g').attr('class', 'fl-hits');
    const segTip = (ev, a, k) => {
      const r = ways[order[k]],
        b = where[order[k]].get(a.id);
      tip.show(ev, [
        a.ref,
        a.text || '',
        `This column calls it verse ${show(b.label)}${b.atoms.length > 1 ? ', with other text' : ''}.`,
        `This column: ${desc(r)}`,
        String(r.example || ''),
        'Tap to see the text in each Bible'
      ]);
    };
    const openTap = (a, k) => {
      const wi = order[k],
        r = ways[wi],
        b = where[wi].get(a.id);
      const R = dash.data('strataRegions');
      const n =
        R.status === 'ok' ? R.data.findIndex((x) => x.region === rid) : -1;
      tapWindow({ rid, n, a, r, b });
    };
    const paths = [];
    const jog = Math.min(18, colW * 0.16);
    const rings = colW >= 30;
    const ring = (x, y) =>
      ringG
        .append('circle')
        .attr('cx', x)
        .attr('cy', y)
        .attr('r', 3)
        .style('fill', 'var(--color-panel)')
        .style('stroke', 'var(--cds-chart-status-critical)')
        .style('stroke-width', 1.5);
    atoms.forEach((a) => {
      const t = thick(a);
      const seg = [];
      let px = 0,
        py = 0,
        open = false,
        started = false;
      for (let k = 0; k < nC; k++) {
        const y = at[k].get(a.id),
          xa = cx(k) + pad,
          xb = cx(k) + colW - pad;
        if (y == null) {
          if (open) {
            seg.push(`M${px},${py} L${px + jog},${py}`);
            if (rings && !ways[order[k]].absent) ring(px + jog + 3, py);
          }
          open = false;
          continue;
        }
        if (!open && !started) {
          px = xa;
          py = y;
        } else if (!open) {
          px = xa - jog;
          py = y;
          seg.push(`M${px},${py} L${xa},${y}`);
          if (rings && !ways[order[k - 1]].absent) ring(px - 3, y);
        } else {
          const mx = (px + xa) / 2;
          seg.push(`M${px},${py} C${mx},${py} ${mx},${y} ${xa},${y}`);
        }
        seg.push(`M${xa},${y} L${xb},${y}`);
        px = xb;
        py = y;
        open = true;
        started = true;
      }
      const p = lineG
        .append('path')
        .attr('d', seg.join(' '))
        .style('stroke', a.color)
        .style('stroke-width', t)
        .style('stroke-linecap', 'round')
        .style('opacity', 0.92)
        .style('pointer-events', 'none');
      paths.push(p);
      // one hit area for each column the piece is in: the hover and the tap belong to that column only
      for (let k = 0; k < nC; k++) {
        const y = at[k].get(a.id);
        if (y == null) continue;
        const hh = Math.max(t + 4, Math.min(8, rowH));
        hitG
          .append('rect')
          .attr('x', cx(k) + pad - 2)
          .attr('y', y - hh / 2)
          .attr('width', Math.max(1, colW - 2 * pad + 4))
          .attr('height', hh)
          .style('fill', 'transparent')
          .style('cursor', 'pointer')
          .on('pointermove', (ev) => {
            paths.forEach((q) => q.style('opacity', q === p ? 1 : 0.25));
            segTip(ev, a, k);
          })
          .on('pointerleave', () => {
            paths.forEach((q) => q.style('opacity', 0.92));
            tip.hide();
          })
          .on('click', () => {
            tip.hide();
            openTap(a, k);
          });
      }
    });
    const kp = order.findIndex((wi) => isPicked(ways[wi]));
    return {
      headH,
      firstY: (multi ? BAND_TITLE : 0) + headH + 6 + m.firstRow * rowH,
      pickedX: kp < 0 ? null : cx(kp)
    };
  }

  function drawFlow(el, o) {
    const { models, picked } = o;
    const multi = models.length > 1;
    const key = models.map((m) => m.rid).join('+') + '|' + sortBy();
    el.replaceChildren();
    el.style.minHeight = '0';
    const bar = document.createElement('div');
    bar.className = 'fl-zoom';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Zoom');
    el.appendChild(bar);
    const wrap = document.createElement('div');
    wrap.className = 'fl-scroll';
    el.appendChild(wrap);
    const tipEl = document.createElement('div');
    tipEl.className = 'tip fl-tip';
    el.appendChild(tipEl);
    const tip = {
      show(ev, lines) {
        tipEl.replaceChildren(
          ...lines
            .filter((l) => l != null && l !== '')
            .map((l, i) => {
              const d = document.createElement('div');
              d.textContent = l;
              if (i === 0) d.style.fontWeight = '600';
              return d;
            })
        );
        tipEl.style.display = 'block';
        const tw = tipEl.offsetWidth,
          th = tipEl.offsetHeight;
        let x = ev.clientX + 14,
          y = ev.clientY + 14;
        if (x + tw > window.innerWidth - 8)
          x = Math.max(8, ev.clientX - tw - 14);
        if (y + th > window.innerHeight - 8)
          y = Math.max(8, ev.clientY - th - 14);
        tipEl.style.left = x + 'px';
        tipEl.style.top = y + 'px';
      },
      hide() {
        tipEl.style.display = 'none';
      }
    };
    const zlab = document.createElement('span');
    zlab.className = 'muted fl-zoom-lab';
    let last = [];
    const render = () => {
      wrap.replaceChildren();
      if (multi && models[0].combo) {
        const h = drawBand(wrap, models[0], picked, tip, multi, 'head');
        last = models.map((m) =>
          drawBand(wrap, m, picked, tip, multi, 'body', h.headH)
        );
      } else last = models.map((m) => drawBand(wrap, m, picked, tip, multi));
      zlab.textContent = `Columns ${Math.round(zoom.x * 100)} %, rows ${Math.round(zoom.y * 100)} %`;
    };
    // fit: every chosen place in the window, or only its width, or only its height
    const fit = (how) => {
      const W = wrap.clientWidth - STRIP - 30;
      if (how !== 'y')
        zoom.x = clampZ(
          W / (d3.max(models, (m) => m.order.length * BASE_COL) || 1)
        );
      if (how !== 'x') {
        const one = multi && models[0].combo;
        const fixed =
          (one ? headOf(BASE_COL * zoom.x) : 0) +
          d3.sum(
            models,
            () =>
              (multi ? BAND_TITLE : 0) +
              (one ? 0 : headOf(BASE_COL * zoom.x)) +
              12
          );
        const rows = d3.sum(models, (m) => m.rowsAll.length * m.rowH) || 1;
        zoom.y = clampZ((wrap.clientHeight - fixed - 6) / rows);
      }
    };
    // zoom around a point of the window (px, py), so the part under the fingers stays there
    let frame = 0,
      anchor = null;
    const zoomAt = (fx, fy, px, py) => {
      if (!anchor) {
        const r = wrap.getBoundingClientRect();
        const ox = px - r.left - STRIP,
          oy = py - r.top;
        anchor = {
          ox,
          oy,
          x: (wrap.scrollLeft + ox) / zoom.x,
          y: (wrap.scrollTop + oy) / Math.max(1, wrap.scrollHeight)
        };
      }
      zoom.x = clampZ(zoom.x * fx);
      zoom.y = clampZ(zoom.y * fy);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const a = anchor;
        anchor = null;
        render();
        wrap.scrollLeft = a.x * zoom.x - a.ox;
        wrap.scrollTop = a.y * wrap.scrollHeight - a.oy;
      });
    };
    const btn = (label, aria, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tp-link';
      b.textContent = label;
      b.title = aria;
      b.setAttribute('aria-label', aria);
      b.onclick = fn;
      bar.appendChild(b);
      return b;
    };
    const mid = () => {
      const r = wrap.getBoundingClientRect();
      return [r.left + STRIP + (r.width - STRIP) / 2, r.top + r.height / 2];
    };
    btn('See all', 'Zoom out to see all of it at once', () => {
      fit('all');
      render();
      wrap.scrollLeft = 0;
      wrap.scrollTop = 0;
    });
    btn('Fit width', 'Fit all the columns in the window', () => {
      fit('x');
      render();
      wrap.scrollLeft = 0;
    });
    btn('Fit height', 'Fit all the rows in the window', () => {
      fit('y');
      render();
      wrap.scrollTop = 0;
    });
    btn('100 %', 'Back to full size', () => {
      zoom.x = 1;
      zoom.y = 1;
      render();
    });
    btn('−', 'Zoom out', () => zoomAt(1 / 1.5, 1 / 1.5, ...mid()));
    btn('+', 'Zoom in', () => zoomAt(1.5, 1.5, ...mid()));
    btn('↔ −', 'Narrower columns', () => zoomAt(1 / 1.5, 1, ...mid()));
    btn('↔ +', 'Wider columns', () => zoomAt(1.5, 1, ...mid()));
    btn('↕ −', 'Lower rows', () => zoomAt(1, 1 / 1.5, ...mid()));
    btn('↕ +', 'Higher rows', () => zoomAt(1, 1.5, ...mid()));
    bar.appendChild(zlab);

    // a pinch on a trackpad comes as a wheel with Ctrl (Chrome, Edge, Firefox). Shift = columns only, Alt = rows only.
    wrap.addEventListener(
      'wheel',
      (ev) => {
        if (!ev.ctrlKey && !ev.metaKey) return;
        ev.preventDefault();
        const f = Math.exp(-ev.deltaY * 0.01);
        zoomAt(ev.altKey ? 1 : f, ev.shiftKey ? 1 : f, ev.clientX, ev.clientY);
      },
      { passive: false }
    );
    // a pinch on a trackpad in Safari
    let g0 = null;
    wrap.addEventListener('gesturestart', (ev) => {
      ev.preventDefault();
      g0 = { x: zoom.x, y: zoom.y };
    });
    wrap.addEventListener('gesturechange', (ev) => {
      ev.preventDefault();
      if (g0)
        zoomAt(
          (g0.x * ev.scale) / zoom.x,
          (g0.y * ev.scale) / zoom.y,
          ev.clientX,
          ev.clientY
        );
    });
    wrap.addEventListener('gestureend', (ev) => {
      ev.preventDefault();
      g0 = null;
    });
    // two fingers on a touch screen: spread sideways = wider columns, spread up and down = higher rows
    let t0 = null;
    wrap.style.touchAction = 'pan-x pan-y';
    const spread = (ts) => [
      Math.abs(ts[0].clientX - ts[1].clientX),
      Math.abs(ts[0].clientY - ts[1].clientY),
      (ts[0].clientX + ts[1].clientX) / 2,
      (ts[0].clientY + ts[1].clientY) / 2
    ];
    wrap.addEventListener(
      'touchstart',
      (ev) => {
        if (ev.touches.length === 2) {
          const [dx, dy] = spread(ev.touches);
          t0 = { dx, dy, x: zoom.x, y: zoom.y };
        }
      },
      { passive: true }
    );
    wrap.addEventListener(
      'touchmove',
      (ev) => {
        if (!t0 || ev.touches.length !== 2) return;
        ev.preventDefault();
        const [dx, dy, mx, my] = spread(ev.touches);
        const both = Math.hypot(dx, dy) / Math.max(1, Math.hypot(t0.dx, t0.dy));
        const sx = t0.dx > 40 ? dx / t0.dx : both,
          sy = t0.dy > 40 ? dy / t0.dy : both;
        zoomAt((t0.x * sx) / zoom.x, (t0.y * sy) / zoom.y, mx, my);
      },
      { passive: false }
    );
    wrap.addEventListener('touchend', (ev) => {
      if (ev.touches.length < 2) t0 = null;
    });
    wrap.addEventListener('scroll', () => tip.hide());

    render();
    // keep the place in view after a redraw (a tap or a click on a column redraws the page)
    const keep = scrollKeep.get(key);
    if (keep) {
      wrap.scrollLeft = keep[0];
      wrap.scrollTop = keep[1];
    } else {
      const p = last.find((x) => x.pickedX != null);
      if (p) wrap.scrollLeft = Math.max(0, p.pickedX - 240);
      // one place: open at its first verse; verse numbers far from the place stay above and below
      if (!multi && last[0])
        wrap.scrollTop = Math.max(0, last[0].firstY - last[0].headH - 10);
    }
    wrap.addEventListener('scroll', () =>
      scrollKeep.set(key, [wrap.scrollLeft, wrap.scrollTop])
    );
  }

  dash.draw('strata', (el) => {
    const U = dash.data('strataUnits'),
      WR = dash.data('strataRows');
    if (vz.bad(el, U) || vz.bad(el, WR)) return;
    el.replaceChildren();
    const rid = region();
    const units = U.data
      .filter((u) => u.region === rid)
      .sort((a, b) => a.i - b.i);
    const all = WR.data.filter((r) => r.region === rid);
    const ways = all
      .filter((r) => r.cells)
      .map((r) => ({ ...r, cells: JSON.parse(r.cells) }));
    const other = all.find((r) => !r.cells);
    if (!units.length || !ways.length) return;
    const pr0 = dash.params().strataRowRegion;
    const picked =
      dash.params().strataRow == null ||
      (mode() !== 'flow' && pr0 && pr0 !== rid)
        ? null
        : +dash.params().strataRow;
    const kindOf = kindFor(units);

    if (mode() === 'flow') {
      // every chosen place, one under the other, in the order of the Bible
      const R = dash.data('strataRegions');
      const regs = R.status === 'ok' ? R.data : [];
      const rids = places().filter((p) => regs.some((r) => r.region === p));
      const models = rids
        .map((p) => {
          const us = U.data
            .filter((u) => u.region === p)
            .sort((a, b) => a.i - b.i);
          const ws = WR.data
            .filter((r) => r.region === p && r.cells)
            .map((r) => ({ ...r, cells: JSON.parse(r.cells) }));
          if (!us.length || !ws.length) return null;
          return flowModel({
            units: us,
            ways: ws,
            kindOf: kindFor(us),
            rid: p,
            title: (regs.find((r) => r.region === p) || {}).title || p
          });
        })
        .filter(Boolean);
      if (!models.length) return;
      if (models.length > 1) {
        const SB = dash.data('strataBibles'),
          BB = dash.data('bibles');
        if (vz.bad(el, SB) || vz.bad(el, BB)) return;
        const ms = sameColumns(models, SB.data, BB.data, sortBy());
        const pc = dash.params().strataCombo;
        return drawFlow(el, { models: ms, picked: pc ? { combo: pc } : null });
      }
      const pr = dash.params().strataRowRegion || rid;
      return drawFlow(el, {
        models: models.map((m) => inOrder(m, sortBy())),
        picked: picked == null ? null : { rid: pr, row: picked }
      });
    }

    // columns in the order of the family tree, or in the order that the reader picked (then without a tree)
    const sort = sortBy();
    const root = sort === 'near' ? treeOf(ways, units.length) : null;
    const order = root
      ? root.leaves
      : pickedOrder(sort, flowModel({ units, ways, kindOf, rid }).C, ways);
    const nC = order.length;
    const textW = 220,
      gut = 22,
      treeH = root ? Math.min(120, 40 + nC * 6) : 0,
      headH = 40,
      top = 22;
    const w0 = el.clientWidth || 1100;
    const colW = Math.max(80, Math.min(150, (w0 - textW - gut - 8) / nC));
    const W = Math.max(w0, textW + gut + colW * nC + 8);
    const cx = (k) => textW + gut + k * colW; // left edge of column k

    // heights of the text parts, and room for text that only some Bibles have
    const slots = new Set();
    for (const w of ways)
      for (const c of w.cells) if (c[0] % 1) slots.add(Math.floor(c[0]));
    let hU = units.map((u) => 16 + 3.3 * Math.sqrt(+u.len || 0));
    const sumH = d3.sum(hU),
      want = Math.max(260, Math.min(640, sumH));
    hU = hU.map((h) => (h * want) / sumH);
    const addH = 26,
      sep = 4;
    const y0 = top + treeH + headH;
    const uTop = [],
      uBot = [],
      slotY = new Map();
    let y = y0;
    if (slots.has(-1)) {
      slotY.set(-1, y);
      y += addH + sep;
    }
    units.forEach((u, i) => {
      uTop[i] = y;
      y += hU[i];
      uBot[i] = y;
      y += sep;
      if (slots.has(i)) {
        slotY.set(i, y);
        y += addH + sep;
      }
    });
    const H = y + (other ? 34 : 10);
    const hue = (i) =>
      d3
        .hcl(
          25 + (units.length > 1 ? (285 * i) / (units.length - 1) : 0),
          52,
          60
        )
        .formatHex();

    const svg = d3
      .select(el)
      .append('svg')
      .attr('width', W)
      .attr('height', H)
      .attr('role', 'img')
      .attr(
        'aria-label',
        'The text of one place as colored lines, and how each group of Bibles divides it into verses'
      );
    const tip = vz.tip(el);
    const defs = svg.append('defs');
    const glow = defs
      .append('filter')
      .attr('id', 'st-soft')
      .attr('x', '-5%')
      .attr('y', '-5%')
      .attr('width', '110%')
      .attr('height', '110%');
    glow.append('feGaussianBlur').attr('stdDeviation', 0.6);

    // what each column does with each text part
    const state = order.map((wi) => {
      const st = units.map(() => 'none');
      for (const c of ways[wi].cells) {
        if (c[0] % 1) continue;
        const k = kindOf(c);
        for (let i = c[0]; i <= c[1]; i++) st[i] = k;
      }
      return st;
    });

    // column backgrounds (click = list the Bibles)
    const colG = svg.append('g');
    order.forEach((wi, k) => {
      const r = ways[wi],
        sel = picked === +r.row;
      colG
        .append('rect')
        .attr('x', cx(k) + 2)
        .attr('y', top + treeH - 4)
        .attr('width', colW - 4)
        .attr('height', H - top - treeH + 4 - (other ? 30 : 6))
        .attr('rx', 10)
        .style(
          'fill',
          sel
            ? 'var(--cds-chart-reference-tint, rgba(123,85,199,.12))'
            : k % 2
              ? 'color-mix(in srgb, var(--color-fg) 3%, transparent)'
              : 'transparent'
        )
        .style('stroke', sel ? 'var(--cds-chart-categorical-4)' : 'none')
        .style('cursor', 'pointer')
        .on('click', () =>
          dash.setParams({
            strataRow: sel ? null : +r.row,
            strataRowRegion: null
          })
        );
    });

    // the family tree over the columns
    if (root) {
      const hMax = root.h || 1;
      const ty = (h) => top + 4 + (treeH - 20) * (1 - h / hMax);
      const pos = new Map();
      const tg = svg
        .append('g')
        .style('fill', 'none')
        .style('stroke', 'var(--cds-chart-axis, #9a9a9a)')
        .style('stroke-linecap', 'round');
      const place = (nd) => {
        if (!nd.kids) {
          const k = order.indexOf(nd.leaves[0]);
          const p = { x: cx(k) + colW / 2, y: top + treeH - 10 };
          pos.set(nd, p);
          return p;
        }
        const ps = nd.kids.map(place),
          yy = ty(nd.h),
          x = (ps[0].x + ps[1].x) / 2;
        nd.kids.forEach((kd, j) => {
          const p = ps[j];
          tg.append('path')
            .attr(
              'd',
              `M${p.x},${p.y} C${p.x},${(p.y + yy) / 2} ${p.x},${yy} ${(p.x + x) / 2},${yy} L${x},${yy}`
            )
            .style('stroke-width', 1 + 1.6 * Math.log10(kd.n + 1))
            .style('opacity', 0.75);
        });
        const p = { x, y: yy };
        pos.set(nd, p);
        return p;
      };
      const rp = place(root);
      tg.append('path')
        .attr('d', `M${rp.x},${rp.y} L${rp.x},${top - 4}`)
        .style('stroke-width', 1 + 1.6 * Math.log10(root.n + 1))
        .style('opacity', 0.75);
      const tl = svg
        .append('text')
        .attr('x', 0)
        .attr('y', top + treeH / 2 - 6)
        .style('font-size', '11px');
      tl.append('tspan')
        .attr('x', 0)
        .style('font-weight', '600')
        .style('fill', 'var(--color-fg)')
        .text('Ways of numbering, as a family tree');
      tl.append('tspan')
        .attr('x', 0)
        .attr('dy', 14)
        .text('Near columns differ little. A thick');
      tl.append('tspan')
        .attr('x', 0)
        .attr('dy', 14)
        .text('branch holds many Bibles.');
    }

    // column heads
    order.forEach((wi, k) => {
      const r = ways[wi],
        sel = picked === +r.row;
      const g = svg
        .append('g')
        .style('cursor', 'pointer')
        .on('click', () =>
          dash.setParams({
            strataRow: sel ? null : +r.row,
            strataRowRegion: null
          })
        )
        .on('pointermove', (ev) =>
          tip.show(ev, [
            `${vz.fmt(r.bibles)} Bibles in ${vz.fmt(r.languages)} languages`,
            String(r.example || ''),
            'Click to list the Bibles'
          ])
        )
        .on('pointerleave', () => tip.hide());
      g.append('text')
        .attr('x', cx(k) + colW / 2)
        .attr('y', top + treeH + 12)
        .attr('text-anchor', 'middle')
        .style('font-weight', '600')
        .style('font-size', '13px')
        .style('fill', 'var(--color-fg)')
        .text(vz.fmt(r.bibles));
      g.append('text')
        .attr('x', cx(k) + colW / 2)
        .attr('y', top + treeH + 26)
        .attr('text-anchor', 'middle')
        .style('font-size', '10px')
        .text('Bibles');
    });

    // the text: one band of colored lines for each part, across the whole chart
    const lineG = svg.append('g').style('pointer-events', 'none');
    units.forEach((u, i) => {
      const nT = Math.max(2, Math.min(9, Math.round((+u.len || 0) / 14)));
      const step = (hU[i] - 4) / nT,
        col = hue(i);
      for (let t = 0; t < nT; t++) {
        const ly = uTop[i] + 2 + step * (t + 0.5);
        lineG
          .append('line')
          .attr('x1', textW - 4)
          .attr('x2', textW + gut)
          .attr('y1', ly)
          .attr('y2', ly)
          .style('stroke', col)
          .style('stroke-width', 1.7)
          .style('opacity', 0.9);
        order.forEach((wi, k) => {
          const s = state[k][i],
            out = s === 'gap' || s === 'empty';
          lineG
            .append('line')
            .attr('x1', cx(k))
            .attr('x2', cx(k) + colW)
            .attr('y1', ly)
            .attr('y2', ly)
            .style('stroke', col)
            .style('stroke-width', out ? 1.2 : 1.7)
            .style('opacity', out ? 0.28 : 0.9)
            .style('stroke-dasharray', out ? '2 5' : null);
        });
      }
    });

    // the text on the left
    const textG = svg.append('g');
    svg
      .append('text')
      .attr('x', 0)
      .attr('y', y0 - 10)
      .style('font-weight', '600')
      .style('fill', 'var(--color-fg)')
      .text('The text (in English)');
    units.forEach((u, i) => {
      const g = textG
        .append('g')
        .on('pointermove', (ev) =>
          tip.show(ev, [
            u.ref.replace(' title', ' (title)'),
            u.text || '(no English text for this piece)'
          ])
        )
        .on('pointerleave', () => tip.hide());
      g.append('rect')
        .attr('x', 0)
        .attr('y', uTop[i])
        .attr('width', textW - 8)
        .attr('height', hU[i])
        .attr('rx', 6)
        .style('fill', `color-mix(in srgb, ${hue(i)} 14%, var(--color-panel))`)
        .style('stroke', hue(i))
        .style('stroke-opacity', 0.5);
      const per = Math.floor((textW - 22) / 5.7),
        maxL = Math.max(1, Math.floor((hU[i] - 4) / 12));
      const ref = u.ref.replace(/^\S+ /, '');
      const words = (ref + ' ' + String(u.text || '(no English text)')).split(
        /\s+/
      );
      const lines = [];
      let cur = '';
      for (const wd of words) {
        if ((cur + ' ' + wd).trim().length > per) {
          lines.push(cur.trim());
          cur = wd;
          if (lines.length === maxL) break;
        } else cur += ' ' + wd;
      }
      if (lines.length < maxL && cur.trim()) lines.push(cur.trim());
      if (
        lines.length === maxL &&
        words.join(' ').length > lines.join(' ').length + 1
      )
        lines[maxL - 1] = lines[maxL - 1].slice(0, Math.max(1, per - 1)) + '…';
      const ty0 = uTop[i] + Math.max(12, (hU[i] - lines.length * 12) / 2 + 10);
      const t = g
        .append('text')
        .attr('x', 8)
        .attr('y', ty0)
        .style('font-size', '10.5px')
        .style('fill', 'var(--color-fg)');
      lines.forEach((l, k) => {
        const sp = t
          .append('tspan')
          .attr('x', 8)
          .attr('dy', k ? 12 : 0);
        if (k === 0 && l.startsWith(ref)) {
          sp.append('tspan')
            .style('font-weight', '700')
            .style('fill', hue(i))
            .text(ref.replace(/:0$/, ' title') + ' ');
          sp.append('tspan').text(l.slice(ref.length).trim());
        } else sp.text(l);
      });
    });

    // verse boxes, and where each verse number sits in each column
    const anchor = order.map(() => new Map());
    const boxG = svg.append('g');
    order.forEach((wi, k) => {
      const r = ways[wi];
      const x1 = cx(k) + 7,
        x2 = cx(k) + colW - 7,
        bw = x2 - x1;
      for (const c of r.cells) {
        const kind = kindOf(c),
          st = KIND[kind];
        let yA, yB;
        if (kind === 'added') {
          yA = slotY.get(Math.floor(c[0]));
          yB = yA + addH;
        } else {
          yA = uTop[c[0]];
          yB = uBot[c[1]];
        }
        const T = kind === 'gap' ? [''] : c[2];
        const ph = (yB - yA) / T.length;
        T.forEach((t, j) => {
          const by = yA + j * ph,
            bh = Math.max(8, ph - (T.length > 1 ? 2 : 0));
          const g = boxG
            .append('g')
            .style('cursor', 'pointer')
            .on('click', () =>
              dash.setParams({
                strataRow: picked === +r.row ? null : +r.row,
                strataRowRegion: null
              })
            )
            .on('pointermove', (ev) =>
              tip.show(ev, [
                kind === 'gap' ? 'Left out' : `Verse ${show(t)}`,
                st.label,
                units
                  .slice(Math.ceil(c[0]), Math.floor(c[1]) + 1)
                  .map((u) => u.text)
                  .join(' ')
                  .slice(0, 220) || '',
                `${vz.fmt(r.bibles)} Bibles: ${r.example}`,
                'Click to list the Bibles'
              ])
            )
            .on('pointerleave', () => tip.hide());
          if (kind !== 'same')
            g.append('rect')
              .attr('x', x1)
              .attr('y', by + 1)
              .attr('width', bw)
              .attr('height', bh - 2)
              .attr('rx', 8)
              .style(
                'fill',
                kind === 'gap'
                  ? 'transparent'
                  : 'color-mix(in srgb, var(--color-panel) 22%, transparent)'
              )
              .style('stroke', st.stroke)
              .style('stroke-width', kind === 'same' ? 1 : 1.6)
              .style('stroke-opacity', kind === 'same' ? 0.55 : 0.95)
              .style('stroke-dasharray', st.dash || null);
          if (kind === 'same')
            g.append('rect')
              .attr('x', x1)
              .attr('y', by + 1)
              .attr('width', bw)
              .attr('height', bh - 2)
              .style('fill', 'transparent');
          const lab = kind === 'gap' ? 'left out' : show(t);
          const pw = Math.min(bw - 6, lab.length * 5.9 + 10),
            pillH = Math.min(17, bh - 4);
          const py = kind === 'gap' ? by + bh / 2 - pillH / 2 : by + 4;
          g.append('rect')
            .attr('x', x1 + 4)
            .attr('y', py)
            .attr('width', pw)
            .attr('height', pillH)
            .attr('rx', pillH / 2)
            .style('fill', kind === 'gap' ? 'var(--color-panel)' : st.fill)
            .style('stroke', st.stroke)
            .style('stroke-width', 1)
            .style('stroke-dasharray', st.dash || null);
          g.append('text')
            .attr('x', x1 + 4 + pw / 2)
            .attr('y', py + pillH / 2 + 4)
            .attr('text-anchor', 'middle')
            .style('pointer-events', 'none')
            .style('font-size', '10.5px')
            .style('font-weight', kind === 'same' ? '400' : '600')
            .style(
              'fill',
              kind === 'gap'
                ? 'var(--cds-chart-status-critical)'
                : 'var(--color-fg)'
            )
            .text(
              lab.length * 5.9 + 10 > bw - 6
                ? lab.slice(0, Math.max(1, Math.floor((bw - 16) / 5.9))) + '…'
                : lab
            );
          if (kind !== 'gap')
            numbers(t).forEach((n, q, all) => {
              if (anchor[k].has(n)) return;
              // a group such as 9:45-46 holds each of its numbers at the text of that number
              let ay = py + pillH / 2;
              if (all.length > 1 && T.length === 1 && kind !== 'added') {
                const inside = units.slice(c[0], c[1] + 1).map(homeOf);
                const i = all.every((x) => inside.includes(x))
                  ? inside.indexOf(n)
                  : Math.floor((q * inside.length) / all.length);
                ay = uTop[c[0] + i] + 4 + Math.min(17, hU[c[0] + i] - 4) / 2;
              }
              anchor[k].set(n, ay);
            });
        });
      }
    });

    // the curves: one verse number from column to column
    const curveG = svg
      .insert('g', () => boxG.node())
      .style('fill', 'none')
      .style('pointer-events', 'none');
    for (let k = 0; k < nC; k++) {
      for (const [n, ya] of anchor[k]) {
        // across the column, under the pill
        curveG
          .append('line')
          .attr('x1', cx(k) + 7)
          .attr('x2', cx(k) + colW - 7)
          .attr('y1', ya)
          .attr('y2', ya)
          .style('stroke', 'var(--color-fg)')
          .style('stroke-opacity', 0.22)
          .style('stroke-width', 1);
        if (k + 1 >= nC) continue;
        const yb = anchor[k + 1].get(n);
        const xa = cx(k) + colW - 7,
          xb = cx(k + 1) + 7,
          mid = (xa + xb) / 2;
        if (yb == null) {
          curveG
            .append('circle')
            .attr('cx', xa)
            .attr('cy', ya)
            .attr('r', 2.2)
            .style('fill', 'var(--cds-chart-status-critical)')
            .style('opacity', 0.7);
          continue;
        }
        const moved = Math.abs(yb - ya) > 1;
        curveG
          .append('path')
          .attr('d', `M${xa},${ya} C${mid},${ya} ${mid},${yb} ${xb},${yb}`)
          .style(
            'stroke',
            moved ? 'var(--cds-chart-categorical-4)' : 'var(--color-fg)'
          )
          .style('stroke-opacity', moved ? 0.9 : 0.22)
          .style('stroke-width', moved ? 1.8 : 1);
      }
      if (k > 0)
        for (const [n, yb] of anchor[k])
          if (!anchor[k - 1].has(n))
            curveG
              .append('circle')
              .attr('cx', cx(k) + 7)
              .attr('cy', yb)
              .attr('r', 2.2)
              .style('fill', 'var(--cds-chart-status-good)')
              .style('opacity', 0.8);
    }

    if (other) {
      const sel = picked === +other.row;
      svg
        .append('text')
        .attr('x', textW + gut)
        .attr('y', H - 10)
        .style('cursor', 'pointer')
        .style(
          'fill',
          sel ? 'var(--cds-chart-categorical-4)' : 'var(--color-fg)'
        )
        .style('text-decoration', 'underline')
        .text(
          `${vz.fmt(other.bibles)} more Bibles divide this text in other ways, each way in fewer than 3 Bibles. Click to list them.`
        )
        .on('click', () =>
          dash.setParams({
            strataRow: sel ? null : +other.row,
            strataRowRegion: null
          })
        );
    }
  });

  dash.draw('strata-panel', (el) => {
    const picked = dash.params().strataRow,
      combo = dash.params().strataCombo;
    document.querySelectorAll('[data-strata-hint]').forEach((h) => {
      h.hidden = picked != null || !!combo;
    });
    el.replaceChildren();
    if (combo && mode() === 'flow' && comboCols.has(combo)) {
      const c = comboCols.get(combo),
        BB = dash.data('bibles');
      if (BB.status !== 'ok') {
        el.textContent = '—';
        return;
      }
      const bib = new Map(BB.data.map((b) => [b.id, b]));
      const rows = c.ids
        .map((i) => bib.get(i) || { id: i })
        .sort(
          (a, b) =>
            String(a.language).localeCompare(String(b.language)) ||
            String(a.title).localeCompare(String(b.title))
        );
      const head = document.createElement('div');
      head.className = 'tp-head';
      el.appendChild(head);
      const t = document.createElement('b');
      t.textContent = `${vz.fmt(rows.length)} Bibles in ${vz.fmt(c.languages)} languages divide the text this way in every place on view`;
      head.appendChild(t);
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'tp-close';
      x.textContent = '×';
      x.setAttribute('aria-label', 'Close');
      x.onclick = () => dash.setParams({ strataCombo: null });
      head.appendChild(x);
      const wrap = document.createElement('div');
      wrap.className = 'tp-scroll';
      el.appendChild(wrap);
      const tb = document.createElement('table');
      wrap.appendChild(tb);
      const hr = tb.createTHead().insertRow();
      for (const h of ['Language', 'Bible', 'Source']) {
        const th = document.createElement('th');
        th.textContent = h;
        hr.appendChild(th);
      }
      const body = tb.createTBody();
      for (const r of rows.slice(0, 800)) {
        const tr = body.insertRow();
        tr.insertCell().textContent = r.language || r.lang || '';
        tr.insertCell().textContent = r.title || r.id;
        tr.insertCell().textContent =
          r.source === 'aquifer' ? 'Aquifer' : 'eBible';
      }
      return;
    }
    if (picked == null) return;
    const SB = dash.data('strataBibles'),
      BB = dash.data('bibles'),
      W = dash.data('strataRows');
    if (SB.status !== 'ok' || BB.status !== 'ok' || W.status !== 'ok') {
      el.textContent = '—';
      return;
    }
    const rid = dash.params().strataRowRegion || region();
    const row = W.data.find((r) => r.region === rid && +r.row === +picked);
    if (!row) return;
    const bib = new Map(BB.data.map((b) => [b.id, b]));
    const ids = SB.data
      .filter((r) => r.region === rid && +r.row === +picked)
      .map((r) => r.id);
    const rows = ids
      .map((i) => bib.get(i) || { id: i })
      .sort(
        (a, b) =>
          String(a.language).localeCompare(String(b.language)) ||
          String(a.title).localeCompare(String(b.title))
      );
    const head = document.createElement('div');
    head.className = 'tp-head';
    el.appendChild(head);
    const t = document.createElement('b');
    t.textContent = row.cells
      ? `${vz.fmt(rows.length)} Bibles in ${vz.fmt(row.languages)} languages divide the text this way`
      : `${vz.fmt(rows.length)} Bibles in ${vz.fmt(row.languages)} languages divide the text in other ways`;
    head.appendChild(t);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'tp-close';
    x.textContent = '×';
    x.setAttribute('aria-label', 'Close');
    x.onclick = () => dash.setParams({ strataRow: null });
    head.appendChild(x);
    const wrap = document.createElement('div');
    wrap.className = 'tp-scroll';
    el.appendChild(wrap);
    const tb = document.createElement('table');
    wrap.appendChild(tb);
    const hr = tb.createTHead().insertRow();
    for (const h of ['Language', 'Bible', 'Source']) {
      const th = document.createElement('th');
      th.textContent = h;
      hr.appendChild(th);
    }
    const body = tb.createTBody();
    for (const r of rows.slice(0, 800)) {
      const tr = body.insertRow();
      tr.insertCell().textContent = r.language || r.lang || '';
      tr.insertCell().textContent = r.title || r.id;
      tr.insertCell().textContent =
        r.source === 'aquifer' ? 'Aquifer' : 'eBible';
    }
    if (rows.length > 800) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = `The list shows 800 of ${vz.fmt(rows.length)} Bibles.`;
      el.appendChild(p);
    }
  });
})();
