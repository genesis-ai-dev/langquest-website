// Shared helpers, the numbers the page works out, the painting and the Manhattan plot.
(function () {
  const vz = (window.vz = {});
  const probe = document.createElement('span');
  vz.css = (v) => {
    probe.style.color = v;
    document.body.appendChild(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  };
  vz.fmt = d3.format(',');
  // whose text it is, and under which license this page may show it
  vz.credit = (b) => {
    if (!b) return '';
    const cc = /^cc/.test(b.license || '')
      ? b.license
          .toUpperCase()
          .replace(/^CC(0?)-/, 'CC$1 ')
          .replace(/-(?=[\d.]+$)/, ' ')
      : b.license;
    return [String(b.copyright || '').replace(/\.+$/, ''), cc]
      .filter(
        (x, i, a) =>
          x &&
          a.findIndex((y) => String(y).toLowerCase() === x.toLowerCase()) === i
      )
      .join('. ');
  };
  vz.HIDDEN = '(The license of this Bible does not let us show its text.)';
  vz.FAM = [
    { k: 'E', name: 'English', color: () => dash.colors[0] },
    { k: 'H', name: 'Hebrew', color: () => dash.colors[1] },
    { k: 'G', name: 'Greek', color: () => dash.colors[2] },
    { k: 'L', name: 'Latin', color: () => dash.colors[3] },
    { k: 'R', name: 'Russian', color: () => dash.colors[4] }
  ];
  vz.famColor = (name) => {
    const n = String(name || '');
    const f = vz.FAM.find((x) => n.startsWith(x.name));
    return f
      ? f.color()
      : n === 'German'
        ? dash.colors[0]
        : 'var(--cds-chart-muted)';
  };
  vz.tip = (el) => {
    let t = el.querySelector(':scope > .tip');
    if (!t) {
      t = document.createElement('div');
      t.className = 'tip';
      el.appendChild(t);
    }
    return {
      show(ev, lines) {
        t.replaceChildren(
          ...lines.map((l, i) => {
            const d = document.createElement('div');
            d.textContent = l;
            if (i === 0) d.style.fontWeight = '600';
            return d;
          })
        );
        t.style.display = 'block';
        const r = el.getBoundingClientRect();
        let x = ev.clientX - r.left + 12,
          y = ev.clientY - r.top + 12;
        if (x + 300 > r.width) x = Math.max(0, ev.clientX - r.left - 310);
        t.style.left = x + 'px';
        t.style.top = y + 'px';
      },
      hide() {
        t.style.display = 'none';
      }
    };
  };
  vz.bad = (el, s) => {
    if (s.status === 'error') {
      el.replaceChildren();
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'This chart did not load.';
      el.appendChild(p);
      return true;
    }
    if (s.status !== 'ok') return true;
    return false;
  };
  // horizontal bar chart: rows -> {label, value, title}
  vz.hbars = (el, rows, opt = {}) => {
    el.replaceChildren();
    const w = el.clientWidth || 360,
      bh = 20,
      m = { l: opt.left || 110, r: 46, t: 4, b: 4 };
    const h = m.t + m.b + rows.length * bh;
    el.style.minHeight = h + 'px';
    const x = d3
      .scaleLinear()
      .domain([0, d3.max(rows, (d) => d.value) || 1])
      .range([0, Math.max(40, w - m.l - m.r)]);
    const svg = d3
      .select(el)
      .append('svg')
      .attr('width', w)
      .attr('height', h)
      .attr('role', 'img')
      .attr('aria-label', opt.label || 'bar chart');
    const tip = vz.tip(el);
    const g = svg
      .selectAll('g')
      .data(rows)
      .join('g')
      .attr('transform', (d, i) => `translate(0,${m.t + i * bh})`);
    g.append('text')
      .attr('x', m.l - 6)
      .attr('y', bh / 2 + 4)
      .attr('text-anchor', 'end')
      .text((d) => d.label);
    g.append('rect')
      .attr('x', m.l)
      .attr('y', 3)
      .attr('height', bh - 6)
      .attr('width', (d) => x(d.value))
      .attr('rx', 2)
      .style('fill', opt.color || dash.colors[0]);
    g.append('text')
      .attr('x', (d) => m.l + x(d.value) + 4)
      .attr('y', bh / 2 + 4)
      .text((d) => d.show || vz.fmt(d.value));
    g.on('pointermove', (ev, d) =>
      tip.show(ev, d.title || [d.label, vz.fmt(d.value)])
    ).on('pointerleave', () => tip.hide());
  };

  dash.calc('totals', {
    title: 'Totals over all Bibles read',
    description:
      'Counts from the per-Bible table, for the Bibles read in full (eBible and Aquifer): Bibles, languages, verse numbers, and Bibles that fit one standard in every chapter.',
    inputs: ['bibles'],
    fn: (all) => {
      const bibles = all.filter((b) => b.source !== 'biblebrain');
      const n = bibles.length;
      const exact = bibles.filter((b) => b.exact === true).length;
      return [
        {
          bibles: n,
          languages: new Set(bibles.map((b) => b.lang)).size,
          verses: d3.sum(bibles, (b) => +b.verses),
          exact,
          exactPct: n ? Math.round((100 * exact) / n) + ' %' : '0 %'
        }
      ];
    }
  });
  dash.calc('placesConfirmed', {
    title: 'Places Sonnet confirmed',
    description:
      'Places in the catalog where Sonnet found the content under another verse number.',
    inputs: ['catalog'],
    fn: (catalog) => catalog.filter((r) => r.status === 'confirmed').length
  });
  dash.calc('numberings', {
    title: 'Different numberings',
    description: 'Leaves of the family tree that hold at least one Bible.',
    inputs: ['tree'],
    fn: (tree) => tree.filter((r) => +r.bibles > 0).length
  });
  dash.calc('sonnetByKind', {
    title: "Sonnet's verdicts by kind",
    description:
      'For each kind of difference the length match found, how Sonnet judged the sampled verses.',
    inputs: ['sonnet'],
    fn: (sonnet) => {
      const kinds = [
        'control',
        'relabel',
        'merge',
        'split',
        'join-shifted',
        'many',
        'extra'
      ];
      return kinds.map((kind) => {
        const r = sonnet.filter((x) => x.kind === kind);
        const c = (v) => r.filter((x) => x.verdict === v).length;
        const same = c('same-number');
        return {
          kind,
          total: r.length,
          same,
          moved: c('moved'),
          overlap: c('overlap'),
          extra: c('extra'),
          unknown: c('unknown'),
          pctSame: r.length ? Math.round((100 * same) / r.length) + ' %' : '—'
        };
      });
    }
  });

  const word = (id, field, f) =>
    dash.draw(id, (el) => {
      const s = dash.data(
        id.startsWith('t-conf') ? 'placesConfirmed' : 'totals'
      );
      if (s.status !== 'ok' || s.data == null) {
        el.textContent = '—';
        return;
      }
      el.classList.remove('dash-skeleton');
      const v = id.startsWith('t-conf') ? s.data : s.data[0][field];
      el.textContent = f ? f(v) : v;
    });
  word('t-bibles', 'bibles', vz.fmt);
  word('t-langs', 'languages', vz.fmt);
  word('t-exact', 'exact', vz.fmt);
  word('t-conf', null, vz.fmt);
  word('k-bibles', 'bibles', vz.fmt);
  word('k-verses', 'verses', d3.format('.3s'));
  word('k-exactpct', 'exactPct');
  dash.draw('k-nums', (el) => {
    const s = dash.data('numberings');
    if (s.status !== 'ok' || s.data == null) {
      el.textContent = '—';
      return;
    }
    el.classList.remove('dash-skeleton');
    el.textContent = vz.fmt(s.data);
  });
  dash.draw('k-control', (el) => {
    const s = dash.data('sonnetByKind');
    if (s.status !== 'ok' || !s.data) {
      el.textContent = '—';
      return;
    }
    el.classList.remove('dash-skeleton');
    el.textContent = s.data.find((r) => r.kind === 'control').pctSame;
  });

  dash.draw('sources-body', (tb) => {
    const s = dash.data('sources');
    tb.replaceChildren();
    if (s.status !== 'ok') return;
    for (const r of s.data) {
      const tr = document.createElement('tr');
      for (const [k, cls] of [
        ['source'],
        ['bibles', 'n'],
        ['state'],
        ['note']
      ]) {
        const td = document.createElement('td');
        if (cls) td.className = cls;
        td.textContent = k === 'bibles' ? vz.fmt(r[k]) : r[k];
        tr.appendChild(td);
      }
      tb.appendChild(tr);
    }
  });

  // legend swatches
  const sw = {
    'sw-e': () => dash.colors[0],
    'sw-h': () => dash.colors[1],
    'sw-g': () => dash.colors[2],
    'sw-l': () => dash.colors[3],
    'sw-r': () => dash.colors[4],
    'sw-m': () => dash.colors[5] || 'var(--cds-chart-status-critical)',
    'sw-x': () => 'var(--cds-chart-status-critical)',
    'sw-q': () => 'var(--cds-chart-grid)'
  };
  for (const [k, f] of Object.entries(sw))
    dash.draw(k, (el) => {
      el.style.background = f();
    });

  // The painting: rows = Bibles, columns = chapters. Code: '.', '=', 'x' or chr(65 + mask), mask bits E1 H2 G4 L8 R16.
  vz.cellColor = () => {
    const c = {};
    const e = vz.css(dash.colors[0]),
      h = vz.css(dash.colors[1]),
      g = vz.css(dash.colors[2]),
      l = vz.css(dash.colors[3]),
      r = vz.css(dash.colors[4]);
    const m = vz.css(dash.colors[5] || 'var(--cds-chart-status-critical)'),
      x = vz.css('var(--cds-chart-status-critical)'),
      q = vz.css('var(--cds-chart-grid)');
    c['='] = q;
    c['x'] = x;
    for (let mask = 1; mask < 32; mask++) {
      const ch = String.fromCharCode(65 + mask);
      if (mask & 1) c[ch] = e;
      else if (mask === 2) c[ch] = h;
      else if (mask === 4) c[ch] = g;
      else if (mask === 8) c[ch] = l;
      else if (mask === 16) c[ch] = r;
      else c[ch] = m;
    }
    return c;
  };
  dash.draw('painting', (el) => {
    const P = dash.data('painting'),
      C = dash.data('chapters');
    if (vz.bad(el, P) || vz.bad(el, C)) return;
    const rows = P.data.slice().sort((a, b) => a.order - b.order),
      chs = C.data;
    const W = chs.length,
      H = rows.length;
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const ctx = off.getContext('2d');
    const img = ctx.createImageData(W, H);
    const col = vz.cellColor(),
      rgb = {};
    // paint each color once on the card's own color: a color can be part transparent, or in a form that d3 does not read
    const one = document.createElement('canvas');
    one.width = one.height = 1;
    const c1 = one.getContext('2d', { willReadFrequently: true }),
      under = vz.css('var(--color-panel)');
    for (const [k, v] of Object.entries(col)) {
      for (const f of [under, v]) {
        c1.fillStyle = f;
        c1.fillRect(0, 0, 1, 1);
      }
      rgb[k] = [...c1.getImageData(0, 0, 1, 1).data];
    }
    for (let y = 0; y < H; y++) {
      const s = rows[y].s;
      for (let x = 0; x < W; x++) {
        const ch = s[x],
          p = (y * W + x) * 4,
          c = rgb[ch];
        if (!c) {
          img.data[p + 3] = 0;
          continue;
        }
        img.data[p] = c[0];
        img.data[p + 1] = c[1];
        img.data[p + 2] = c[2];
        img.data[p + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    el.replaceChildren();
    const w = el.clientWidth || 800,
      top = 18,
      h = Math.max(420, Math.min(900, H * 0.45));
    const cv = document.createElement('canvas');
    const dpr = window.devicePixelRatio || 1;
    cv.width = w * dpr;
    cv.height = (h + top) * dpr;
    cv.style.height = h + top + 'px';
    const c2 = cv.getContext('2d');
    c2.scale(dpr, dpr);
    c2.imageSmoothingEnabled = true;
    c2.drawImage(off, 0, top, w, h);
    // book marks
    c2.fillStyle = vz.css('var(--cds-text-secondary)');
    c2.font = '10px sans-serif';
    const marks = [
      'GEN',
      'EXO',
      'JOS',
      '1SA',
      '1KI',
      '1CH',
      'JOB',
      'PSA',
      'PRO',
      'ISA',
      'JER',
      'EZK',
      'DAN',
      'HOS',
      'MAT',
      'JHN',
      'ACT',
      'ROM',
      'HEB',
      'REV',
      'TOB'
    ];
    let last = -99;
    chs.forEach((c, i) => {
      if (c.c === 1 && marks.includes(c.book)) {
        const x = (i / W) * w;
        if (x - last > 26) {
          c2.fillText(c.book, x + 1, 11);
          last = x;
        }
        c2.fillRect(x, 13, 1, 4);
      }
    });
    el.appendChild(cv);
    const tip = vz.tip(el);
    const names = {
      '=': 'all standards agree',
      x: 'fits no standard',
      '.': 'no chapter'
    };
    const code = (ch) => {
      if (names[ch]) return names[ch];
      const m = ch.charCodeAt(0) - 65;
      return vz.FAM.filter((f, i) => m & (1 << i))
        .map((f) => f.name)
        .join(', ');
    };
    cv.addEventListener('pointermove', (ev) => {
      const r = cv.getBoundingClientRect();
      const yy = ev.clientY - r.top - top;
      if (yy < 0) {
        tip.hide();
        return;
      }
      const x = Math.floor(((ev.clientX - r.left) / w) * W),
        y = Math.floor((yy / h) * H);
      if (x < 0 || x >= W || y < 0 || y >= H) {
        tip.hide();
        return;
      }
      const row = rows[y],
        c = chs[x];
      tip.show(ev, [
        row.id
          .replace(/^ebible\./, 'eBible ')
          .replace(/^aquifer\./, 'Aquifer ')
          .replace(/^biblebrain\./, 'Bible Brain '),
        `${c.book} ${c.c}: ${code(row.s[x])}`,
        `nearest standard overall: ${row.family}`
      ]);
    });
    cv.addEventListener('pointerleave', () => tip.hide());
  });

  dash.draw('manhattan', (el) => {
    const s = dash.data('manhattan');
    if (vz.bad(el, s)) return;
    el.replaceChildren();
    const rows = s.data.filter((r) => +r.bibles >= 10);
    const w = el.clientWidth || 800,
      h = 320,
      m = { l: 40, r: 10, t: 14, b: 28 };
    const x = d3
      .scaleLinear()
      .domain([0, d3.max(s.data, (d) => +d.i)])
      .range([m.l, w - m.r]);
    const y = d3
      .scaleLinear()
      .domain([0, 100])
      .range([h - m.b, m.t]);
    const svg = d3
      .select(el)
      .append('svg')
      .attr('width', w)
      .attr('height', h)
      .attr('role', 'img')
      .attr('aria-label', 'Manhattan plot of chapters');
    svg
      .append('g')
      .attr('class', 'axis')
      .attr('transform', `translate(${m.l},0)`)
      .call(
        d3
          .axisLeft(y)
          .ticks(5)
          .tickFormat((d) => d + ' %')
      );
    const books = [];
    let prev = null;
    let k = 0;
    for (const r of s.data)
      if (r.book !== prev) {
        books.push({ book: r.book, i: +r.i, k: k++ });
        prev = r.book;
      }
    const bk = new Map(books.map((b) => [b.book, b.k]));
    const tip = vz.tip(el);
    svg
      .append('g')
      .selectAll('circle')
      .data(rows)
      .join('circle')
      .attr('cx', (d) => x(+d.i))
      .attr('cy', (d) => y(+d.pct))
      .attr('r', (d) => (+d.pct > 5 ? 3 : 2))
      .style('fill', (d) =>
        bk.get(d.book) % 2 ? dash.colors[0] : dash.colors[1]
      )
      .style('opacity', 0.85)
      .on('pointermove', (ev, d) =>
        tip.show(ev, [
          `${d.book} ${d.c}`,
          `${d.pct} % of ${vz.fmt(d.bibles)} Bibles differ from English (${d.english} verses)`,
          `last verse numbers seen: ${d.top}`
        ])
      )
      .on('pointerleave', () => tip.hide());
    const lab = [
      'GEN',
      'EXO',
      'NUM',
      '1SA',
      '1KI',
      'JOB',
      'PSA',
      'ISA',
      'JER',
      'HOS',
      'MAT',
      'ACT',
      'ROM',
      'REV'
    ];
    // labels: keep only those with room, so that no two overlap
    let lastX = -1e9;
    const bookLabs = books
      .filter((b) => lab.includes(b.book))
      .filter((b) => {
        const px = x(b.i);
        if (px - lastX < 34) return false;
        lastX = px;
        return true;
      });
    svg
      .append('g')
      .selectAll('text')
      .data(bookLabs)
      .join('text')
      .attr('x', (d) => x(d.i))
      .attr('y', h - 8)
      .text((d) => d.book);
    const placed = [];
    const peaks = rows
      .slice()
      .sort((a, b) => b.pct - a.pct)
      .filter((d, i, a) => a.findIndex((z) => z.book === d.book) === i)
      .slice(0, 12)
      .filter((d) => {
        const px = x(+d.i) + 4,
          py = y(+d.pct) - 4;
        if (
          px + 56 > w ||
          py < 10 ||
          placed.some(
            (p) => Math.abs(p[0] - px) < 60 && Math.abs(p[1] - py) < 13
          )
        )
          return false;
        placed.push([px, py]);
        return true;
      })
      .slice(0, 7);
    svg
      .append('g')
      .selectAll('text')
      .data(peaks)
      .join('text')
      .attr('x', (d) => x(+d.i) + 4)
      .attr('y', (d) => y(+d.pct) - 4)
      .text((d) => `${d.book} ${d.c}`);
  });
})();
