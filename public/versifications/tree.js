// The family tree, the catalog, Sonnet's verdicts and the small charts.
(function () {
  const vz = window.vz;
  vz.KINDS = [
    {
      k: 'removed',
      label: 'verses removed',
      color: () => 'var(--cds-chart-status-critical)'
    },
    {
      k: 'added',
      label: 'verses added',
      color: () => 'var(--cds-chart-status-good)'
    },
    {
      k: 'moved',
      label: 'verses moved to another number',
      color: () => 'var(--cds-chart-categorical-4)'
    }
  ];
  for (const k of vz.KINDS)
    for (const p of ['kr-', 'kr2-'])
      dash.draw(p + k.k, (el) => {
        el.style.background = k.color();
      });
  const nice = (t) =>
    String(t || '')
      .replace(/paratext:/g, 'Paratext ')
      .replace(/sword:/g, 'SWORD ');
  dash.draw('tree', (el) => {
    const s = dash.data('tree');
    if (vz.bad(el, s)) return;
    el.replaceChildren();
    const root = d3
      .stratify()
      .id((d) => String(d.node))
      .parentId((d) =>
        d.parent === null || d.parent === '' || d.parent === undefined
          ? null
          : String(d.parent)
      )(s.data);
    const w = el.clientWidth || 760,
      size = Math.min(w, 900),
      R = size / 2 - 95;
    d3
      .cluster()
      .size([2 * Math.PI, R])
      .separation((a, b) => (a.parent === b.parent ? 1 : 1.4))(root);
    const picked =
      dash.params().treeNode == null ? null : String(dash.params().treeNode);
    const pickedNode =
      picked == null ? null : root.descendants().find((d) => d.id === picked);
    const inPick = new Set(
      pickedNode ? pickedNode.descendants().map((d) => d.id) : []
    );
    const pick = (d) =>
      dash.setParams({ treeNode: picked === d.id ? null : +d.id });
    const svg = d3
      .select(el)
      .append('svg')
      .attr('width', w)
      .attr('height', size)
      .attr('role', 'img')
      .attr('aria-label', 'Family tree of numberings');
    const g = svg
      .append('g')
      .attr('transform', `translate(${w / 2},${size / 2})`);
    const pt = (a, r) => [
      r * Math.cos(a - Math.PI / 2),
      r * Math.sin(a - Math.PI / 2)
    ];
    const linkPath = (l) => {
      const [x0, y0] = pt(l.source.x, l.source.y);
      const [x1, y1] = pt(l.target.x, l.source.y);
      const [x2, y2] = pt(l.target.x, l.target.y);
      const sweep = l.target.x > l.source.x ? 1 : 0;
      return `M${x0},${y0}A${l.source.y},${l.source.y} 0 0 ${sweep} ${x1},${y1}L${x2},${y2}`;
    };
    const tip = vz.tip(el);
    const branchTip = (d) => [
      `${vz.fmt(+d.data.total || 0)} Bibles in ${vz.fmt(+d.data.languages || 0)} languages below this branch`,
      `${vz.fmt(+d.data.changesFromTop || 0)} chapters differ from the top of the tree, ${vz.fmt(+d.data.changes || 0)} from the branch above`,
      'Click to see them'
    ];
    const links = root.links();
    g.append('g')
      .selectAll('path')
      .data(links)
      .join('path')
      .attr('d', linkPath)
      .attr('fill', 'none')
      .style('stroke', (l) =>
        inPick.has(l.target.id) ? dash.colors[0] : 'var(--cds-chart-grid)'
      )
      .attr('stroke-width', (l) => (inPick.has(l.target.id) ? 2 : 1));
    // wide, clear paths on top: easier to click a branch
    g.append('g')
      .selectAll('path')
      .data(links)
      .join('path')
      .attr('d', linkPath)
      .attr('fill', 'none')
      .style('stroke', 'transparent')
      .attr('stroke-width', 9)
      .style('cursor', 'pointer')
      .on('pointermove', (ev, l) => tip.show(ev, branchTip(l.target)))
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, l) => pick(l.target));
    g.append('g')
      .selectAll('circle')
      .data(root.descendants().filter((d) => d.children))
      .join('circle')
      .attr('transform', (d) => {
        const [x, y] = pt(d.x, d.y);
        return `translate(${x},${y})`;
      })
      .attr('r', (d) => (d.id === picked ? 5 : 1.8))
      .style('fill', (d) =>
        d.id === picked ? dash.colors[0] : 'var(--cds-chart-muted)'
      )
      .style('opacity', (d) => (d.id === picked ? 1 : 0.55))
      .style('cursor', 'pointer')
      .on('pointermove', (ev, d) => tip.show(ev, branchTip(d)))
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, d) => pick(d));
    const leaves = root.leaves();
    const r = d3
      .scaleSqrt()
      .domain([0, d3.max(leaves, (d) => +d.data.bibles || 0) || 1])
      .range([1.5, 16]);
    g.append('g')
      .selectAll('circle')
      .data(leaves)
      .join('circle')
      .attr('transform', (d) => {
        const [x, y] = pt(d.x, d.y);
        return `translate(${x},${y})`;
      })
      .attr('r', (d) =>
        Math.max(
          3,
          d.data.standards && !+d.data.bibles ? 3 : r(+d.data.bibles || 0)
        )
      )
      .style('fill', (d) =>
        +d.data.bibles ? vz.famColor(d.data.family) : 'none'
      )
      .style('stroke', (d) =>
        d.id === picked
          ? dash.colors[0]
          : d.data.standards
            ? 'var(--color-fg)'
            : 'none'
      )
      .attr('stroke-width', (d) => (d.id === picked ? 3 : 1.2))
      .style('opacity', (d) =>
        picked == null || inPick.has(d.id) ? 0.9 : 0.35
      )
      .style('cursor', 'pointer')
      .on('pointermove', (ev, d) =>
        tip.show(
          ev,
          [
            +d.data.bibles
              ? `${vz.fmt(d.data.bibles)} Bible${+d.data.bibles === 1 ? '' : 's'} in ${vz.fmt(+d.data.languages || 0)} language${+d.data.languages === 1 ? '' : 's'}`
              : 'a standard only',
            d.data.standards
              ? `standards: ${nice(d.data.standards)}`
              : 'no standard has exactly this numbering',
            `nearest standard of most: ${d.data.family || '—'}`,
            'Click to list the Bibles'
          ].filter(Boolean)
        )
      )
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, d) => pick(d));
    // three rings outside the dots: the share of the dot's Bibles that remove, add or move verses
    const sorted = leaves.slice().sort((a, b) => a.x - b.x);
    const half = new Map(
      sorted.map((d, i) => {
        const prev = sorted[(i - 1 + sorted.length) % sorted.length],
          next = sorted[(i + 1) % sorted.length];
        const gap = (a, b) => (b - a + 2 * Math.PI) % (2 * Math.PI);
        return [
          d.id,
          [
            Math.min(gap(prev.x, d.x) / 2, 0.02),
            Math.min(gap(d.x, next.x) / 2, 0.02)
          ]
        ];
      })
    );
    vz.KINDS.forEach((k, ki) => {
      const field = 'pct' + k.k[0].toUpperCase() + k.k.slice(1);
      const arc = d3
        .arc()
        .innerRadius(R + 6 + ki * 6)
        .outerRadius(R + 10 + ki * 6);
      g.append('g')
        .selectAll('path')
        .data(leaves.filter((d) => +d.data[field] > 0))
        .join('path')
        .attr('d', (d) =>
          arc({
            startAngle: d.x - half.get(d.id)[0],
            endAngle: d.x + half.get(d.id)[1]
          })
        )
        .style('fill', k.color())
        .style('opacity', (d) => 0.25 + 0.75 * (+d.data[field] / 100))
        .style('cursor', 'pointer')
        .on('pointermove', (ev, d) =>
          tip.show(ev, [
            `${d.data[field]} % of the Bibles in this dot have ${k.label}`,
            'Click to list the Bibles'
          ])
        )
        .on('pointerleave', () => tip.hide())
        .on('click', (ev, d) => pick(d));
    });
    g.append('g')
      .selectAll('text')
      .data(leaves.filter((d) => d.data.standards))
      .join('text')
      .attr('transform', (d) => {
        const [x, y] = pt(d.x, d.y + 30);
        const deg = (d.x * 180) / Math.PI - 90;
        const flip = d.x > Math.PI;
        return `translate(${x},${y}) rotate(${flip ? deg + 180 : deg})`;
      })
      .attr('text-anchor', (d) => (d.x > Math.PI ? 'end' : 'start'))
      .attr('dy', 4)
      .style('pointer-events', 'none')
      .text((d) => nice(d.data.standards));
  });

  // The panel beside the tree: the Bibles under the dot or branch that was clicked, and how it differs from the branch above.
  dash.draw('tree-panel', (el) => {
    const T = dash.data('tree'),
      B = dash.data('treeBibles'),
      D = dash.data('treeDiffs'),
      K = dash.data('kinds');
    const picked = dash.params().treeNode;
    document.querySelectorAll('[data-tree-hint]').forEach((h) => {
      h.hidden = picked != null;
    });
    el.replaceChildren();
    if (picked == null) return;
    if (
      T.status !== 'ok' ||
      B.status !== 'ok' ||
      D.status !== 'ok' ||
      K.status !== 'ok'
    ) {
      el.textContent = '—';
      return;
    }
    const kind = new Map(K.data.map((r) => [r.id, r]));
    const byId = new Map(T.data.map((r) => [String(r.node), r]));
    const node = byId.get(String(picked));
    if (!node) return;
    const kids = d3.group(T.data, (r) => String(r.parent));
    const below = [];
    const stack = [String(picked)];
    while (stack.length) {
      const id = stack.pop();
      below.push(id);
      for (const k of kids.get(id) || []) stack.push(String(k.node));
    }
    const belowSet = new Set(below);
    const isLeaf = !kids.has(String(picked));
    const add = (tag, text, cls) => {
      const e = document.createElement(tag);
      if (text != null) e.textContent = text;
      if (cls) e.className = cls;
      el.appendChild(e);
      return e;
    };
    const head = add('div', null, 'tp-head');
    const t = document.createElement('b');
    t.textContent = isLeaf ? 'One numbering' : 'One branch';
    head.appendChild(t);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'tp-close';
    x.textContent = '×';
    x.setAttribute('aria-label', 'Close');
    x.onclick = () => dash.setParams({ treeNode: null });
    head.appendChild(x);
    add(
      'p',
      `${vz.fmt(+node.total || 0)} Bibles in ${vz.fmt(+node.languages || 0)} languages.`
    );
    const std = isLeaf ? node.standards : node.standardsBelow;
    add(
      'p',
      std
        ? `${isLeaf ? 'Same numbering as' : 'Standards in this branch'}: ${nice(std)}`
        : isLeaf
          ? 'No standard has exactly this numbering.'
          : 'No standard is in this branch.',
      'muted'
    );
    // differences from the top of the tree, and from the branch above
    const diffTable = (rows, title, none, other) => {
      add(
        'b',
        rows.length
          ? `${rows.length} chapters differ from ${title}`
          : `No chapter differs from ${title}`,
        'tp-sub'
      );
      if (!rows.length) return;
      add(
        'p',
        `Last verse number of each chapter: the most common number here, and in ${title}.`,
        'muted'
      );
      const wrap = add('div', null, 'tp-scroll');
      const tb = document.createElement('table');
      wrap.appendChild(tb);
      const hr = tb.createTHead().insertRow();
      for (const [h, c] of [
        ['Chapter'],
        ['Here', 'n'],
        [other, 'n'],
        ['Bibles here with it', 'n']
      ]) {
        const th = document.createElement('th');
        th.textContent = h;
        if (c) th.className = c;
        hr.appendChild(th);
      }
      const body = tb.createTBody();
      for (const r of rows) {
        const tr = body.insertRow();
        for (const [v, c] of [
          [r.ref],
          [r.here, 'n'],
          [r.above, 'n'],
          [r.share + ' %', 'n']
        ]) {
          const td = tr.insertCell();
          td.textContent = v;
          if (c) td.className = c;
        }
      }
    };
    if (node.parent === null || node.parent === undefined || node.parent === '')
      add('p', 'This is the top of the tree. No branch is above it.', 'muted');
    else {
      const mine = D.data.filter((r) => String(r.node) === String(picked));
      diffTable(
        mine.filter((r) => r.vs === 'top'),
        'the top of the tree',
        '',
        'Top'
      );
      diffTable(
        mine.filter((r) => r.vs === 'above'),
        'the branch above',
        '',
        'Above'
      );
    }
    // the Bibles
    const bibles = B.data
      .filter((r) => belowSet.has(String(r.node)))
      .sort(
        (a, b) =>
          String(a.language).localeCompare(String(b.language)) ||
          String(a.title).localeCompare(String(b.title))
      );
    add('b', `Bibles (${vz.fmt(bibles.length)})`, 'tp-sub');
    if (bibles.length) {
      const has = (k) =>
        bibles.filter((r) => +(kind.get(r.id) || {})[k] > 0).length;
      add(
        'p',
        `${has('removed')} remove verses, ${has('added')} add verses, ${has('moved')} move verses to another number. The columns count the verses in each Bible.`,
        'muted'
      );
    }
    if (!bibles.length) {
      add('p', 'No Bible has this numbering. Only a standard has it.', 'muted');
      return;
    }
    const wrap = add('div', null, 'tp-scroll');
    const tb = document.createElement('table');
    wrap.appendChild(tb);
    const hr = tb.createTHead().insertRow();
    for (const [h, c] of [
      ['Language'],
      ['Bible'],
      ['Removed', 'n'],
      ['Added', 'n'],
      ['Moved', 'n']
    ]) {
      const th = document.createElement('th');
      th.textContent = h;
      if (c) th.className = c;
      hr.appendChild(th);
    }
    const body = tb.createTBody();
    for (const r of bibles.slice(0, 500)) {
      const tr = body.insertRow();
      const kr = kind.get(r.id) || {};
      for (const [v, c] of [
        [r.language || r.lang],
        [r.title],
        [kr.removed || '', 'n'],
        [kr.added || '', 'n'],
        [kr.moved || '', 'n']
      ]) {
        const td = tr.insertCell();
        td.textContent = v;
        if (c) td.className = c;
      }
    }
    if (bibles.length > 500)
      add(
        'p',
        `The list shows 500 of ${vz.fmt(bibles.length)} Bibles. Click a smaller branch to see the rest.`,
        'muted'
      );
  });

  dash.draw('catalog-body', (tb) => {
    const s = dash.data('catalog');
    tb.replaceChildren();
    if (s.status !== 'ok') return;
    for (const r of s.data.slice(0, 60)) {
      const tr = document.createElement('tr');
      for (const [k, cls] of [
        ['place'],
        ['book'],
        ['bibles', 'n'],
        ['verses', 'n'],
        ['sonnetChecked', 'n'],
        ['status']
      ]) {
        const td = document.createElement('td');
        if (cls) td.className = cls;
        if (k === 'status') {
          const sp = document.createElement('span');
          sp.className = 'chip ' + r.status;
          sp.textContent = r.status;
          td.appendChild(sp);
        } else td.textContent = cls ? vz.fmt(r[k]) : r[k];
        tr.appendChild(td);
      }
      tb.appendChild(tr);
    }
  });

  const VER = [
    {
      k: 'same',
      label: 'same number, same content',
      color: () => 'var(--cds-chart-muted)'
    },
    { k: 'moved', label: 'under another number', color: () => dash.colors[1] },
    {
      k: 'overlap',
      label: 'own verse and part of another',
      color: () => dash.colors[2]
    },
    {
      k: 'extra',
      label: 'not in the English verses near it',
      color: () => dash.colors[3]
    },
    {
      k: 'unknown',
      label: 'could not tell',
      color: () => 'var(--cds-chart-grid)'
    }
  ];
  for (const v of VER)
    dash.draw('sv-' + v.k, (el) => {
      el.style.background = v.color();
    });
  const KIND = {
    control: 'controls (machine: same)',
    relabel: 'machine: other number',
    merge: 'machine: two verses in one',
    split: 'machine: one verse in two',
    'join-shifted': 'machine: join that moved',
    many: 'machine: several to several',
    extra: 'machine: not in English'
  };
  dash.draw('sonnet-bars', (el) => {
    const s = dash.data('sonnetByKind');
    if (s.status !== 'ok' || !s.data) {
      if (s.status === 'error') el.textContent = 'This chart did not load.';
      return;
    }
    el.replaceChildren();
    const rows = s.data,
      w = el.clientWidth || 600,
      bh = 28,
      m = { l: 190, r: 20, t: 6, b: 6 },
      h = m.t + m.b + rows.length * bh;
    el.style.minHeight = h + 'px';
    const x = d3
      .scaleLinear()
      .domain([0, 1])
      .range([m.l, w - m.r]);
    const svg = d3
      .select(el)
      .append('svg')
      .attr('width', w)
      .attr('height', h)
      .attr('role', 'img')
      .attr('aria-label', 'Sonnet verdicts by kind');
    const tip = vz.tip(el);
    rows.forEach((r, i) => {
      const y = m.t + i * bh;
      let acc = 0;
      svg
        .append('text')
        .attr('x', m.l - 8)
        .attr('y', y + bh / 2 + 4)
        .attr('text-anchor', 'end')
        .text(`${KIND[r.kind] || r.kind} (${r.total})`);
      for (const v of VER) {
        const n = +r[v.k] || 0;
        if (!n) continue;
        const f = n / (r.total || 1);
        svg
          .append('rect')
          .attr('x', x(acc))
          .attr('y', y + 4)
          .attr('height', bh - 8)
          .attr('width', Math.max(0, x(acc + f) - x(acc)))
          .style('fill', v.color())
          .on('pointermove', (ev) =>
            tip.show(ev, [
              KIND[r.kind] || r.kind,
              `${v.label}: ${n} of ${r.total} (${Math.round(100 * f)} %)`
            ])
          )
          .on('pointerleave', () => tip.hide());
        if (f > 0.08)
          svg
            .append('text')
            .attr('x', x(acc) + 4)
            .attr('y', y + bh / 2 + 4)
            .text(Math.round(100 * f) + ' %')
            .style('pointer-events', 'none');
        acc += f;
      }
    });
  });

  dash.draw('sonnet-examples', (el) => {
    const s = dash.data('sonnet'),
      BB = dash.data('bibles');
    el.replaceChildren();
    if (s.status !== 'ok' || BB.status !== 'ok') return;
    const want = ['JOL', 'MAL', 'PSA', 'JON', 'GEN', 'ROM', '1KI', 'HOS'];
    const picks = [];
    for (const b of want) {
      const r = s.data.find(
        (x) =>
          x.book === b &&
          x.verdict === 'moved' &&
          x.confidence === 'high' &&
          x.textShown !== false &&
          [
            'eng',
            'fra',
            'spa',
            'deu',
            'por',
            'ind',
            'swh',
            'rus',
            'nld'
          ].includes(x.lang) &&
          !picks.includes(x)
      );
      if (r) picks.push(r);
    }
    for (const r of picks.slice(0, 6)) {
      const card = document.createElement('div');
      card.className = 'card';
      const h = document.createElement('b');
      h.textContent = `${r.book} ${r.labels} in ${r.language} (${r.bible.replace(/^\w+\./, '')})`;
      card.appendChild(h);
      const ex = document.createElement('div');
      ex.className = 'ex';
      const a = document.createElement('div');
      const ab = document.createElement('b');
      ab.textContent = 'This Bible';
      a.append(ab, document.createTextNode(r.text));
      const c = document.createElement('div');
      const cb = document.createElement('b');
      cb.textContent = `World English Bible ${r.sonnet}`;
      c.append(cb, document.createTextNode(r.webMatched));
      ex.append(a, c);
      card.appendChild(ex);
      const n = document.createElement('p');
      n.className = 'muted';
      n.textContent = `WEB ${r.labels} says: ${r.webSame || '(no verse with this number)'}`;
      card.appendChild(n);
      const cr = document.createElement('p');
      cr.className = 'muted';
      cr.textContent = vz.credit(BB.data.find((x) => x.id === r.bible));
      card.appendChild(cr);
      el.appendChild(card);
    }
  });

  dash.draw('skips-chart', (el) => {
    const s = dash.data('skips');
    if (vz.bad(el, s)) return;
    vz.hbars(
      el,
      s.data.slice(0, 16).map((r) => ({
        label: r.ref,
        value: +r.bibles,
        title: [
          r.ref,
          `${r.bibles} of ${r.of} Bibles with this chapter skip it`
        ]
      })),
      { label: 'Most skipped verse numbers', color: dash.colors[3] }
    );
  });
  dash.draw('joins-chart', (el) => {
    const s = dash.data('joins');
    if (vz.bad(el, s)) return;
    vz.hbars(
      el,
      s.data.slice(0, 16).map((r) => ({ label: r.ref, value: +r.bibles })),
      { label: 'Most joined verses', color: dash.colors[2] }
    );
  });
  dash.draw('psalm-chart', (el) => {
    const s = dash.data('psalmTitles');
    if (vz.bad(el, s)) return;
    vz.hbars(
      el,
      s.data.map((r) => ({ label: r.kind, value: +r.bibles })),
      {
        label: 'How Bibles number the title of Psalm 51',
        left: 190,
        color: dash.colors[1]
      }
    );
  });
  dash.draw('books-chart', (el) => {
    const s = dash.data('books');
    if (vz.bad(el, s)) return;
    const NT =
      'MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL'.split(
        ' '
      );
    vz.hbars(
      el,
      s.data
        .filter((r) => !NT.includes(r.book))
        .slice(0, 18)
        .map((r) => ({ label: r.book, value: +r.bibles })),
      { label: 'Books beyond the 66', left: 60, color: dash.colors[4] }
    );
  });
})();
