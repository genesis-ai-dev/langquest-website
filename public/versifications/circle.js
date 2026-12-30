// The ribbon circle: chapters around the edge, a ribbon where text moves to another chapter's
// numbers, and bars for verses that Bibles remove or add. Genetics draws genomes this way (Circos).
(function () {
  const vz = window.vz;
  const KC = (k) => vz.KINDS.find((x) => x.k === k).color();
  const sel = () => {
    const v = dash.params().circSel;
    return v == null ? null : String(v);
  };
  const pick = (v) => dash.setParams({ circSel: sel() === v ? null : v });

  dash.draw('circos', (el) => {
    const C = dash.data('circChapters'),
      L = dash.data('circLinks');
    if (vz.bad(el, C) || vz.bad(el, L)) return;
    el.replaceChildren();
    const chs = C.data.slice().sort((a, b) => a.order - b.order);
    const w = el.clientWidth || 760,
      size = Math.min(w, 900),
      Rin = size / 2 - 130;
    // angles: one unit for each chapter, one and a half between books
    let u = 0;
    let prev = null;
    const pos = new Map();
    const books = [];
    for (const c of chs) {
      if (prev !== c.book) {
        if (prev !== null) u += 1.5;
        books.push({ book: c.book, start: u });
        prev = c.book;
      }
      pos.set(c.chapter, u);
      books[books.length - 1].end = u + 1;
      u += 1;
    }
    const total = u + 1.5,
      ang = (x) => (x / total) * 2 * Math.PI,
      span = ang(1);
    const mid = (k) => ang(pos.get(k) + 0.5);
    const picked = sel();
    const svg = d3
      .select(el)
      .append('svg')
      .attr('width', w)
      .attr('height', size)
      .attr('role', 'img')
      .attr('aria-label', 'Ribbon circle of removed, added and moved verses');
    const g = svg
      .append('g')
      .attr('transform', `translate(${w / 2},${size / 2})`);
    const tip = vz.tip(el);
    // chapter track
    const arc = d3
      .arc()
      .innerRadius(Rin)
      .outerRadius(Rin + 10);
    const bi = new Map(books.map((b, i) => [b.book, i]));
    g.append('g')
      .selectAll('path')
      .data(chs)
      .join('path')
      .attr('d', (c) =>
        arc({
          startAngle: ang(pos.get(c.chapter)) + 0.002,
          endAngle: ang(pos.get(c.chapter) + 1) - 0.002
        })
      )
      .style('fill', (c) =>
        picked === 'ch:' + c.chapter
          ? 'var(--color-fg)'
          : bi.get(c.book) % 2
            ? 'var(--cds-chart-muted)'
            : 'var(--cds-chart-grid)'
      )
      .style('cursor', 'pointer')
      .on('pointermove', (ev, c) =>
        tip.show(ev, [
          c.chapter,
          `${c.removedVerses} verse numbers removed, ${c.addedVerses} added (in 5+ or 3+ Bibles)`,
          'Click for details'
        ])
      )
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, c) => pick('ch:' + c.chapter));
    // bars: removed (inner track) and added (outer track), height by the number of Bibles
    const maxB = d3.max(chs, (c) => Math.max(+c.removed, +c.added)) || 1;
    const hgt = d3.scaleSqrt().domain([0, maxB]).range([0, 22]);
    [
      ['removed', Rin + 14],
      ['added', Rin + 40]
    ].forEach(([k, r0]) => {
      g.append('g')
        .selectAll('path')
        .data(chs.filter((c) => +c[k] > 0))
        .join('path')
        .attr('d', (c) =>
          d3
            .arc()
            .innerRadius(r0)
            .outerRadius(r0 + Math.max(2, hgt(+c[k])))({
            startAngle: ang(pos.get(c.chapter)) + 0.003,
            endAngle: ang(pos.get(c.chapter) + 1) - 0.003
          })
        )
        .style('fill', KC(k))
        .style('cursor', 'pointer')
        .on('pointermove', (ev, c) =>
          tip.show(ev, [
            c.chapter,
            `${k === 'removed' ? 'Verses removed' : 'Verses added'}: ${c[k + 'Verses']} numbers, ${vz.fmt(c[k])} times in all Bibles`,
            'Click for details'
          ])
        )
        .on('pointerleave', () => tip.hide())
        .on('click', (ev, c) => pick('ch:' + c.chapter));
    });
    // book labels
    g.append('g')
      .selectAll('text')
      .data(books)
      .join('text')
      .attr('transform', (b) => {
        const a = ang((b.start + b.end) / 2);
        const deg = (a * 180) / Math.PI - 90;
        const r = Rin + 70;
        const flip = a > Math.PI;
        return `rotate(${deg}) translate(${r},0) rotate(${flip ? 180 : 0})`;
      })
      .attr('text-anchor', (b) =>
        ang((b.start + b.end) / 2) > Math.PI ? 'end' : 'start'
      )
      .attr('dy', 4)
      .style('pointer-events', 'none')
      .text((b) => b.book);
    // ribbons between chapters; a dot inside the circle for a shift inside one chapter
    const wid = d3
      .scaleSqrt()
      .domain([0, d3.max(L.data, (l) => +l.bibles) || 1])
      .range([0.15, 0.95]);
    const cross = L.data.filter(
      (l) => l.from !== l.to && pos.has(l.from) && pos.has(l.to)
    );
    const self = L.data.filter((l) => l.from === l.to && pos.has(l.from));
    const sideOf = (k, l) => {
      const half = (span * wid(+l.bibles)) / 2;
      return { startAngle: mid(k) - half, endAngle: mid(k) + half };
    };
    // a ribbon bends toward the center by how far apart its two chapters are, so near chapters make a small loop
    const P = (a, r) => [
      r * Math.cos(a - Math.PI / 2),
      r * Math.sin(a - Math.PI / 2)
    ];
    const ribbon = ({ source: s, target: t }) => {
      const r = Rin - 2,
        a1 = (s.startAngle + s.endAngle) / 2,
        a2 = (t.startAngle + t.endAngle) / 2;
      let d = Math.abs(a1 - a2);
      if (d > Math.PI) d = 2 * Math.PI - d;
      const f = 0.82 * (1 - d / Math.PI),
        am =
          Math.abs(a1 - a2) > Math.PI ? (a1 + a2) / 2 + Math.PI : (a1 + a2) / 2;
      const [cx, cy] = P(am, r * f);
      const p = (a) => P(a, r).join(',');
      return `M${p(s.startAngle)}A${r},${r} 0 0 1 ${p(s.endAngle)}Q${cx},${cy} ${p(t.startAngle)}A${r},${r} 0 0 1 ${p(t.endAngle)}Q${cx},${cy} ${p(s.startAngle)}Z`;
    };
    const lit = (l) =>
      picked === 'link:' + l.link ||
      picked === 'ch:' + l.from ||
      picked === 'ch:' + l.to;
    g.append('g')
      .selectAll('path')
      .data(cross)
      .join('path')
      .attr('d', (l) =>
        ribbon({ source: sideOf(l.from, l), target: sideOf(l.to, l) })
      )
      .style('fill', KC('moved'))
      .style('stroke', KC('moved'))
      .style('opacity', (l) => (picked == null ? 0.55 : lit(l) ? 0.9 : 0.12))
      .style('cursor', 'pointer')
      .on('pointermove', (ev, l) =>
        tip.show(ev, [
          l.place,
          `${vz.fmt(l.bibles)} Bibles, ${vz.fmt(l.verses)} verses`,
          'Click for the Bibles and the text'
        ])
      )
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, l) => pick('link:' + l.link));
    const dotR = d3
      .scaleSqrt()
      .domain([0, d3.max(L.data, (l) => +l.bibles) || 1])
      .range([1.5, 6]);
    g.append('g')
      .selectAll('circle')
      .data(self)
      .join('circle')
      .attr('transform', (l) => {
        const a = mid(l.from) - Math.PI / 2;
        return `translate(${(Rin - 12) * Math.cos(a)},${(Rin - 12) * Math.sin(a)})`;
      })
      .attr('r', (l) => dotR(+l.bibles))
      .style('fill', KC('moved'))
      .style('opacity', (l) => (picked == null || lit(l) ? 0.85 : 0.2))
      .style('cursor', 'pointer')
      .on('pointermove', (ev, l) =>
        tip.show(ev, [
          l.place,
          `${vz.fmt(l.bibles)} Bibles, ${vz.fmt(l.verses)} verses move inside ${l.from}`,
          'Click for the Bibles and the text'
        ])
      )
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, l) => pick('link:' + l.link));
  });

  dash.draw('circ-panel', (el) => {
    const picked = sel();
    document.querySelectorAll('[data-circ-hint]').forEach((h) => {
      h.hidden = picked != null;
    });
    el.replaceChildren();
    if (picked == null) return;
    const S = [
      'circLinks',
      'circLinkBibles',
      'circTexts',
      'circChapters',
      'circVerses',
      'circVerseBibles',
      'bibles'
    ].map((id) => dash.data(id));
    if (S.some((s) => s.status !== 'ok')) {
      el.textContent = '—';
      return;
    }
    const [L, LB, TX, C, V, VB, BB] = S.map((s) => s.data);
    const bib = new Map(BB.map((b) => [b.id, b]));
    const add = (tag, text, cls, parent) => {
      const e = document.createElement(tag);
      if (text != null) e.textContent = text;
      if (cls) e.className = cls;
      (parent || el).appendChild(e);
      return e;
    };
    const head = add('div', null, 'tp-head');
    add(
      'b',
      picked.startsWith('link:') ? 'Text under another number' : 'One chapter',
      null,
      head
    );
    const x = add('button', '×', 'tp-close', head);
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.onclick = () => dash.setParams({ circSel: null });
    const bibleTable = (ids, extra) => {
      const rows = ids
        .map((i) => ({ id: i, b: bib.get(i) || {} }))
        .sort(
          (a, b) =>
            String(a.b.language).localeCompare(String(b.b.language)) ||
            String(a.b.title).localeCompare(String(b.b.title))
        );
      const wrap = add('div', null, 'tp-scroll');
      const tb = add('table', null, null, wrap);
      const hr = tb.createTHead().insertRow();
      for (const h of ['Language', 'Bible', ...(extra ? [extra.label] : [])]) {
        const th = document.createElement('th');
        th.textContent = h;
        hr.appendChild(th);
      }
      const body = tb.createTBody();
      for (const r of rows.slice(0, 500)) {
        const tr = body.insertRow();
        tr.insertCell().textContent = r.b.language || r.b.lang || '';
        tr.insertCell().textContent = r.b.title || r.id;
        if (extra) tr.insertCell().textContent = extra.value(r.id);
      }
      if (rows.length > 500)
        add(
          'p',
          `The list shows 500 of ${vz.fmt(rows.length)} Bibles.`,
          'muted'
        );
    };
    if (picked.startsWith('link:')) {
      const id = picked.slice(5),
        l = L.find((r) => r.link === id);
      if (!l) return;
      add('p', l.place);
      add(
        'p',
        `${vz.fmt(l.bibles)} Bibles put ${vz.fmt(l.verses)} verses under other numbers than the World English Bible. Sonnet read ${l.sonnetRead} samples and found the move in ${l.sonnetMoved}.`,
        'muted'
      );
      const tx = TX.filter(
        (t, i, a) =>
          t.link === id &&
          a.findIndex((u) => u.link === id && u.text === t.text) === i
      ).slice(0, 4);
      if (tx.length) add('b', 'Examples that Sonnet read', 'tp-sub');
      for (const t of tx) {
        const ex = add('div', null, 'ex');
        const a = add('div', null, null, ex);
        add('b', `${t.language}, ${t.labels}`, null, a);
        a.appendChild(document.createTextNode(t.text));
        add('p', vz.credit(bib.get(t.bible)), 'muted', a);
        const b = add('div', null, null, ex);
        add('b', `World English Bible ${t.webVerse}`, null, b);
        b.appendChild(document.createTextNode(t.webText));
      }
      const vv = new Map(
        LB.filter((r) => r.link === id).map((r) => [r.id, r.verses])
      );
      add('b', `Bibles (${vz.fmt(vv.size)})`, 'tp-sub');
      bibleTable([...vv.keys()], { label: 'Verses', value: (i) => vv.get(i) });
      return;
    }
    const ch = picked.slice(3),
      c = C.find((r) => r.chapter === ch);
    if (!c) return;
    add('p', ch);
    for (const k of ['removed', 'added']) {
      const rows = V.filter((v) => v.chapter === ch && v.kind === k);
      add(
        'b',
        rows.length
          ? `${k === 'removed' ? 'Verses removed' : 'Verses added'} (${rows.length})`
          : `No verse ${k} in ${k === 'removed' ? 5 : 3} or more Bibles`,
        'tp-sub'
      );
      for (const v of rows) {
        const d = add('details');
        add('summary', `${ch}:${v.verse}, ${vz.fmt(v.bibles)} Bibles`, null, d);
        const ids = VB.filter(
          (r) => r.chapter === ch && r.kind === k && +r.verse === +v.verse
        ).map((r) => r.id);
        const keep = el;
        el = d;
        bibleTable(ids);
        el = keep;
      }
    }
    const moves = L.filter((l) => l.from === ch || l.to === ch);
    add(
      'b',
      moves.length ? `Text that moves (${moves.length})` : 'No text moves here',
      'tp-sub'
    );
    for (const l of moves) {
      const bt = add(
        'button',
        `${l.place} (${vz.fmt(l.bibles)} Bibles)`,
        'tp-link'
      );
      bt.type = 'button';
      bt.onclick = () => dash.setParams({ circSel: 'link:' + l.link });
    }
  });
})();
