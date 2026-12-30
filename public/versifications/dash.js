// A small stand-in for the runtime of the Claude artifact that this page comes from.
// a.js, b.js, c.js and d.js are the artifact's own files. They ask this object for data
// and tell it how to draw each element that has a data-draw attribute.
(function () {
  const store = new Map(); // data set or calculation -> { status, data }
  const calcs = new Map();
  const draws = new Map(); // data-draw name -> function
  const views = new Map(); // element -> { reads, near, width, drawn }
  let reading = null;
  let queued = false;

  // The page's own state (the place, the row, the dot) lives after the # of the address, so a link keeps it.
  let params = {};
  const readHash = () => {
    params = {};
    for (const [k, v] of new URLSearchParams(location.hash.slice(1))) {
      try {
        params[k] = JSON.parse(v);
      } catch {
        params[k] = v;
      }
    }
  };
  readHash();

  const css = (name) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  // Data files hold { columns, rows } with each row as a list, so that they stay small.
  const unpack = (file) =>
    file.rows.map((row) => {
      const out = {};
      file.columns.forEach((c, i) => {
        if (row[i] !== undefined && row[i] !== null) out[c] = row[i];
        else if (row[i] === null) out[c] = null;
      });
      return out;
    });

  const load = (id) => {
    const state = { status: 'loading', data: null };
    store.set(id, state);
    fetch(`/versifications/data/${id}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`${id}: ${r.status}`);
        return r.json();
      })
      .then((file) => {
        state.status = 'ok';
        state.data = unpack(file);
      })
      .catch((e) => {
        console.error(e);
        state.status = 'error';
      })
      .finally(() => changed(id));
    return state;
  };

  const data = (id) => {
    if (reading) reading.add(id);
    const calc = calcs.get(id);
    if (!calc) return store.get(id) || load(id);
    const inputs = calc.inputs.map((i) => data(i));
    const waits = inputs.find((s) => s.status !== 'ok');
    if (waits) return { status: waits.status, data: null };
    if (!store.has(id))
      store.set(id, {
        status: 'ok',
        data: calc.fn(...inputs.map((s) => s.data))
      });
    return store.get(id);
  };

  const redraw = (el) => {
    const view = views.get(el);
    const fn = draws.get(el.dataset.draw);
    if (!view || !fn || !view.near) return;
    const before = reading;
    reading = view.reads = new Set();
    view.stale = false;
    view.width = el.clientWidth;
    try {
      fn(el);
    } catch (e) {
      console.error(el.dataset.draw, e);
    } finally {
      reading = before;
    }
  };

  const flush = () => {
    queued = false;
    // The order of the page: a later panel uses what an earlier picture worked out.
    for (const el of document.querySelectorAll('[data-draw]'))
      if (views.get(el)?.stale) redraw(el);
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(flush);
  };
  const changed = (id) => {
    for (const view of views.values())
      if (!id || view.reads.has(id)) view.stale = true;
    queue();
  };

  window.dash = {
    data,
    calc: (id, spec) => calcs.set(id, spec),
    draw: (name, fn) => draws.set(name, fn),
    params: () => {
      if (reading) reading.add('#params');
      return params;
    },
    setParams: (next) => {
      for (const [k, v] of Object.entries(next)) {
        if (v === null || v === undefined) delete params[k];
        else params[k] = v;
      }
      const hash = new URLSearchParams(
        Object.entries(params).map(([k, v]) => [k, JSON.stringify(v)])
      ).toString();
      history.replaceState(
        null,
        '',
        hash ? `#${hash}` : location.pathname + location.search
      );
      changed('#params');
    },
    get colors() {
      return [1, 2, 3, 4, 5, 6, 7, 8].map((i) =>
        css(`--cds-chart-categorical-${i}`)
      );
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    // Draw a picture, and load its data, only when it is near the window.
    const near = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          near.unobserve(e.target);
          const view = views.get(e.target);
          view.near = view.stale = true;
          queue();
        }
      },
      { rootMargin: '800px 0px' }
    );
    const resized = new ResizeObserver((entries) => {
      for (const { target } of entries) {
        const view = views.get(target);
        if (view.near && Math.abs(target.clientWidth - view.width) > 1) {
          view.stale = true;
          queue();
        }
      }
    });
    for (const el of document.querySelectorAll('[data-draw]')) {
      views.set(el, { reads: new Set(), near: false, stale: false, width: 0 });
      near.observe(el);
      if (el.classList.contains('chart')) resized.observe(el);
    }
    window.addEventListener('hashchange', () => {
      readHash();
      changed('#params');
    });
  });
})();
