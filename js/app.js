/* Perfect Setting – interfaccia (JavaScript puro, nessuna dipendenza). */
(function () {
  'use strict';
  const D = window.PS_DATA;
  const E = window.PS_ENGINE;
  const app = document.getElementById('app');

  // ---- Memoria locale (solo sul telefono) -------------------------------------
  const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* memoria piena o non disponibile */ } };

  function defaultDraft() {
    const i = D.bikeInfo('KTM', '300 EXC', 2025);
    return {
      brand: 'KTM', model: i.model.name, year: 2025, fork: i.fork, shock: i.shock,
      tires: { same: false, front: { model: D.TIRES[0], wear: 0 }, rear: { model: D.TIRES[3], wear: 0 } },
      inner: 0, mousseWear: 1, kg: 80, level: 1, place: null, ground: [], grip: null, pace: null, springs: { fork: null, shock: null }
    };
  }
  let draft = Object.assign(defaultDraft(), load('ps.draft', {}));
  const FK = (id) => D.FORKS[id] || D.FORKS['custom-fork'];
  const SH = (id) => D.SHOCKS[id] || D.SHOCKS['custom-shock'];
  if (!D.BRANDS[draft.brand]) draft = defaultDraft();
  if (!Array.isArray(draft.ground)) draft.ground = draft.ground ? [draft.ground] : [];
  if (!draft.springs) draft.springs = { fork: null, shock: null };
  if (!FK(draft.fork) || !SH(draft.shock)) { const i = D.bikeInfo(draft.brand, draft.model, draft.year); draft.model = i.model.name; draft.fork = i.fork; draft.shock = i.shock; }
  let saved = load('ps.saved', []);
  let overrides = load('ps.overrides', {});
  // v1.8.1: il mono 'wp-trax' (XACT PRO 7750) ha le comp. alte a CLICK (standard 30), prima erano a giri.
  // 1 click ≈ ¼ di giro, come nel motore. I setting salvati vengono convertiti una volta sola.
  (function migrateTrax() {
    let ch = false;
    saved.forEach((s) => {
      const v = s.values && s.values.shock, st = s.stock && s.stock.shock;
      if (!s.draft || s.draft.shock !== 'wp-trax' || !v || v.hscc !== undefined || v.hsc === undefined) return;
      const old = st && st.hsc !== undefined ? st.hsc : 1.5;
      const clicks = Math.round((v.hsc - old) / 0.25);
      v.hscc = Math.min(D.ADJ.hscc.max, Math.max(0, D.SHOCKS['wp-trax'].stock.hscc + clicks)); delete v.hsc;
      if (st) { st.hscc = D.SHOCKS['wp-trax'].stock.hscc; delete st.hsc; }
      (s.history = s.history || []).push({ date: new Date().toLocaleDateString('it-IT'), text: 'Mono aggiornato a WP XACT PRO 7750: comp. alte ora a click (' + String(v.hscc) + ' click)' });
      ch = true;
    });
    Object.keys(overrides).forEach((k) => { const o = overrides[k]; if (k.split('|')[4] === 'wp-trax' && o.shock && o.shock.hsc !== undefined) { delete o.shock.hsc; ch = true; } });
    if (ch) { store('ps.saved', saved); store('ps.overrides', overrides); }
  })();
  const saveDraft = () => store('ps.draft', draft);
  const saveAll = () => store('ps.saved', saved);
  // Manutenzione: una scheda per moto (marca|modello|anno) con ore, interventi fatti e promemoria
  let maint = load('ps.maint', { bikes: {} });
  if (!maint || typeof maint.bikes !== 'object') maint = { bikes: {} };
  const saveMaint = () => store('ps.maint', maint);

  const S = { screen: 'home', tStep: 0, tEdit: false, result: null, viewId: null, editing: false, sens: { end: 0, sym: 0, amt: 1, target: null, last: null }, sheet: null, query: '', mBike: null, mEdit: null, mPrefill: null };

  // ---- Utilità ----------------------------------------------------------------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => String(v).replace('.', ',');
  const today = () => new Date().toLocaleDateString('it-IT');
  const ids = (v) => (Array.isArray(v) ? v : v ? [v] : []);
  const findO = (key, id) => { const s = D.TERRAIN.find((x) => x.key === key); return s && s.opts.find((x) => x.id === id); };
  const optName = (key, v) => ids(v).map((id) => { const o = findO(key, id); return o ? o.name : ''; }).filter(Boolean).join(' + ');
  const optD = (key, v) => { const o = findO(key, ids(v)[0]); return o ? o.d : ''; };
  const answered = (s) => ids(draft[s.key]).length > 0;
  const terrainNames = (d) => D.TERRAIN.map((s) => optName(s.key, d[s.key])).filter(Boolean);
  const bikeName = (d) => d.brand + ' ' + d.model;
  const brandColor = (b) => (D.BRANDS[b] || D.BRANDS.KTM).color;
  const curSaved = () => saved.find((s) => s.id === S.viewId);
  const isCustomModel = () => !(D.BRANDS[draft.brand].models.some((m) => m.name === draft.model));
  const compOf = (tt) => (tt && tt.comp != null ? tt.comp : D.compoundOf(tt && tt.model));

  function setAccent(brand) {
    S.brand = D.BRANDS[brand] ? brand : null;
    const c = brandColor(brand);
    document.documentElement.style.setProperty('--accent', c);
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.setAttribute('content', '#14161A');
  }

  // ---- Icone (SVG a tratto) -----------------------------------------------------
  const ic = (d, w) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const I = {
    back: ic('M15 5l-7 7 7 7', 2.4),
    home: ic('M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5', 2.2),
    bookmark: ic('M6 3h12v18l-6-4-6 4z'),
    plus: ic('M12 7v10M7 12h10M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20'),
    sliders: ic('M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6'),
    search: ic('M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M20 20l-4-4', 2.2),
    wrench: ic('M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z'),
    bike: '<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7" cy="22" r="5"/><circle cx="25" cy="22" r="5"/><path d="M7 22l6-9h7l5 9M13 13l-2-4h-3M20 13l2-5h3"/></svg>',
    fork: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M8 2v14M16 2v14M6 16h4M14 16h4M8 19v3M16 19v3"/></svg>',
    shock: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v4M8 6h8v4H8zM9 10l6 2-6 2 6 2-6 2M10 20h4v2h-4z"/></svg>'
  };
  const terrSvg = (d) => '<svg viewBox="0 0 48 48" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const tread = (h) => '<svg width="30" height="16" viewBox="0 0 30 16" aria-hidden="true">' + [1, 12, 23].map((x) => '<rect x="' + x + '" y="' + (15 - h) + '" width="6" height="' + h + '" rx="1" fill="currentColor"/>').join('') + '</svg>';

  const header = (title, kicker) =>
    '<div class="top"><button class="icon-btn" data-a="back" aria-label="Indietro">' + I.back + '</button>' +
    '<div class="topmid">' + (S.brand ? '<span class="brandchip">' + esc(S.brand) + '</span>' : '') + '</div>' +
    '<button class="icon-btn" data-a="home" aria-label="Torna alla home">' + I.home + '</button></div>' +
    '<div class="titles">' + (kicker ? '<div class="kicker">' + esc(kicker) + '</div>' : '') + '<h1>' + esc(title) + '</h1></div>';
  const progress = (n) => '<div class="progress" aria-label="Passo ' + n + ' di 4">' + [1, 2, 3, 4].map((i) => '<i class="' + (i <= n ? 'on' : '') + '"></i>').join('') + '</div>';

  // ---- Schermate ------------------------------------------------------------------
  const V = {};

  V.home = () => {
    setAccent(draft.brand);
    const last = saved[0];
    return '<div class="screen">' +
      '<div class="row"><div class="logo fill">PERFECT<span> SETTING</span></div>' +
      '<button class="icon-btn" data-a="go" data-v="salvati" aria-label="I miei setting">' + I.bookmark + '</button></div>' +
      '<button class="card row" data-a="go" data-v="moto" style="text-align:left;flex-direction:row">' +
        '<span class="bike-ico">' + I.bike + '</span><span class="fill"><span class="kicker">La mia moto</span><br>' +
        '<b style="font-size:17px">' + esc(bikeName(draft)) + ' · ' + draft.year + '</b><br>' +
        '<span class="small">' + esc(FK(draft.fork).name) + ' · ' + esc(SH(draft.shock).name) + '</span></span></button>' +
      '<button class="tile main" data-a="new">' + I.plus + '<span><span class="t">Nuovo setting</span><span class="d" style="display:block">Moto, gomme, peso, terreno → click consigliati</span></span></button>' +
      '<button class="tile outline" data-a="go" data-v="sensazioni"><span style="color:var(--accent)">' + I.sliders + '</span><span><span class="t">Cosa senti?</span><span class="d" style="display:block">Descrivi il comportamento, ti dico quanti click</span></span></button>' +
      '<button class="tile" data-a="go" data-v="salvati">' + I.bookmark + '<span><span class="t">I miei setting</span><span class="d" style="display:block">' +
        (saved.length ? saved.length + (saved.length === 1 ? ' salvato' : ' salvati') + ' · ultimo: “' + esc(last.name) + '”' : 'Nessun setting salvato') + '</span></span></button>' +
      maintTile() +
      '<div class="grow"></div><div class="small" style="text-align:center">Valori indicativi: parti sempre dal setting di serie e verifica il SAG.<br>Database modelli: ' + D.DB_DATE + ' · app v' + D.APP_VERSION + '</div>' +
    '</div>';
  };

  V.moto = () => {
    setAccent(draft.brand);
    const B = D.BRANDS[draft.brand];
    const st = E.stockFor(draft, overrides);
    const isCustom = isCustomModel();
    return '<div class="screen">' + header('Moto e sospensioni', 'Passo 1 di 4') + progress(1) +
      '<div class="label">Marca</div><div class="grid3">' +
        Object.keys(D.BRANDS).map((b) => '<button class="opt' + (b === draft.brand ? ' on' : '') + '" data-a="brand" data-v="' + b + '">' + b + '</button>').join('') +
      '</div>' +
      '<label class="label" for="modello">Modello e anno</label><div class="row">' +
        '<select id="modello" class="field fill" data-f="model">' + B.models.map((m) => '<option' + (m.name === draft.model ? ' selected' : '') + '>' + esc(m.name) + '</option>').join('') +
          '<option value="__altro"' + (isCustom ? ' selected' : '') + '>Altro modello…</option></select>' +
        '<select class="field" style="width:112px" aria-label="Anno" data-f="year">' + D.YEARS.map((y) => '<option' + (y === draft.year ? ' selected' : '') + '>' + y + '</option>').join('') + '</select></div>' +
      (isCustom ? '<label class="small" for="nomemod">Nome del modello (non ancora in elenco)</label><input id="nomemod" class="field" data-f="customName" maxlength="30" value="' + esc(draft.model) + '">' +
        '<div class="hint" style="margin-top:-6px">Scegli qui sotto forcella e mono e inserisci i click di serie dal libretto.</div>' : '') +
      '<div class="card"><div class="row"><div class="label fill">Sospensioni</div>' + statusBadge(st.status) + '</div>' +
        '<div class="row">' + I.fork + '<div class="fill"><div class="small">Forcella</div><b>' + esc(FK(draft.fork).name) + '</b></div><button class="btn" data-a="sheet" data-v="fork">Cambia</button></div>' +
        springRow('fork') +
        '<div class="row">' + I.shock + '<div class="fill"><div class="small">Mono</div><b>' + esc(SH(draft.shock).name) + '</b></div><button class="btn" data-a="sheet" data-v="shock">Cambia</button></div>' +
        springRow('shock') +
        '<button class="btn" data-a="sheet" data-v="stock">Valori di serie (click dal libretto)</button>' +
        '<div class="hint">' + statusText(st) + '</div></div>' +
      '<div class="grow"></div><button class="cta" data-a="go" data-v="gomme">Avanti · Pneumatici</button></div>';
  };

  V.gomme = () => {
    setAccent(draft.brand);
    const t = draft.tires;
    const block = (label, end) => {
      const tt = t[end];
      return '<div class="card" style="gap:10px;padding:12px 14px"><div class="row">' +
        '<div style="font-family:var(--display);font-weight:800;font-size:18px;color:var(--accent);width:76px">' + label + '</div>' +
        '<select class="field sm fill" aria-label="Modello pneumatico ' + label + '" data-f="tire" data-end="' + end + '">' + D.TIRES.map((n) => '<option' + (n === tt.model ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></div>' +
        '<div class="small">Usura</div>' +
        '<div class="grid4">' + D.WEAR.map((w, i) => '<button class="opt sm' + (tt.wear === i ? ' on' : '') + '" data-a="wear" data-end="' + end + '" data-v="' + i + '">' + tread([14, 10, 6, 3][i]) + '<span>' + w + '</span></button>').join('') + '</div>' +
        '<div class="small">Mescola</div>' +
        '<div class="grid4">' + D.COMPOUNDS.map((c, i) => '<button class="opt sm' + (compOf(tt) === i ? ' on' : '') + '" style="min-height:44px;font-size:12px" data-a="cpd" data-end="' + end + '" data-v="' + i + '">' + c + '</button>').join('') + '</div></div>';
    };
    return '<div class="screen" style="gap:12px">' + header('Pneumatici', 'Passo 2 di 4') + progress(2) +
      '<button class="toggle" data-a="same" aria-pressed="' + t.same + '"><span>Stessa gomma anteriore e posteriore</span><span class="switch' + (t.same ? ' on' : '') + '"><b></b></span></button>' +
      (t.same ? block('ANT + POST', 'front') : block('ANTERIORE', 'front') + block('POSTERIORE', 'rear')) +
      '<div class="label" style="margin-top:4px">Dentro la gomma</div><div class="grid3">' +
        D.INNER.map((n, i) => '<button class="opt' + (draft.inner === i ? ' on' : '') + '" data-a="inner" data-v="' + i + '">' + n + '</button>').join('') + '</div>' +
      (draft.inner === 0 ? '<div class="stack" style="gap:6px"><div class="small">Stato mousse</div><div class="grid4">' +
        D.WEAR.map((n, i) => '<button class="opt sm' + (draft.mousseWear === i ? ' on' : '') + '" style="min-height:44px;font-size:12px" data-a="mw" data-v="' + i + '">' + n + '</button>').join('') + '</div></div>' : '') +
      '<div class="grow"></div><button class="cta" data-a="go" data-v="pilota">Avanti · Pilota</button></div>';
  };

  V.pilota = () => {
    setAccent(draft.brand);
    return '<div class="screen">' + header('Pilota', 'Passo 3 di 4') + progress(3) +
      '<div class="card" style="align-items:center;padding:20px 16px;gap:14px;border-radius:20px"><div class="label">Peso pilota equipaggiato</div>' +
        '<div class="weight"><button class="round" data-a="kg" data-v="-1" aria-label="Meno 1 kg">−</button>' +
        '<div><div class="kg">' + draft.kg + '</div><div style="text-align:center;font-weight:600;color:var(--muted)">kg</div></div>' +
        '<button class="round" data-a="kg" data-v="1" aria-label="Più 1 kg">+</button></div>' +
        '<div class="hint" style="text-align:center">Con casco, stivali, protezioni e zaino: in media +8/10 kg sul peso corporeo.</div></div>' +
      '<div class="label">Livello</div><div class="stack">' +
        D.LEVELS.map((l, i) => '<button class="opt wide' + (draft.level === i ? ' on' : '') + '" data-a="level" data-v="' + i + '"><span class="t">' + l[0] + '</span><span class="d">' + l[1] + '</span></button>').join('') + '</div>' +
      '<div class="grow"></div><button class="cta" data-a="toTerrain">Avanti · Terreno</button></div>';
  };

  V.terreno = () => {
    setAccent(draft.brand);
    const steps = D.TERRAIN;
    const done = S.tStep >= steps.length;
    // Percorso guidato: una domanda alla volta, modifiche solo dal riepilogo finale
    const crumbs = done ? '' :
      '<div class="row" style="gap:10px"><div class="qdots" aria-hidden="true">' + steps.map((st, i) => '<i class="' + (i < S.tStep ? 'done' : i === S.tStep ? 'on' : '') + '"></i>').join('') + '</div>' +
      '<div class="small">Domanda ' + (S.tStep + 1) + ' di ' + steps.length + (S.tEdit ? ' · modifica' : '') + '</div></div>';
    let body;
    if (!done) {
      const s = steps[S.tStep];
      const sel = ids(draft[s.key]);
      body = '<div class="q">' + s.q + '</div>' + (s.multi ? '<div class="hint" style="margin-top:-6px">Puoi sceglierne più di uno.</div>' : '') +
        (S.tEdit ? '<button class="btn" data-a="tdone" style="align-self:flex-start">Annulla modifica</button>' : '') +
        '<div class="grid2">' + s.opts.map((o) =>
        '<button class="ttile' + (sel.includes(o.id) ? ' on' : '') + '" aria-pressed="' + sel.includes(o.id) + '" data-a="tpick" data-v="' + o.id + '">' + terrSvg(o.d) + '<span style="text-align:center">' + o.name + (o.sub ? '<br><span class="small">' + o.sub + '</span>' : '') + '</span></button>').join('') + '</div>' +
        (s.multi ? '<div class="grow"></div><button class="cta" data-a="tnext"' + (sel.length ? '' : ' disabled') + '>Avanti</button>' : '');
    } else {
      body = '<div class="q">Il tuo percorso</div><div class="hint" style="margin-top:-6px">Controlla le scelte: tocca una voce per cambiarla.</div><div class="stack" style="gap:10px">' + steps.map((s, i) =>
        '<button class="card row sum" style="flex-direction:row;text-align:left" data-a="tedit" data-v="' + i + '">' + terrSvg(optD(s.key, draft[s.key])) +
        '<span class="fill"><span class="kicker">' + s.label + '</span><br><b style="font-size:17px">' + esc(optName(s.key, draft[s.key])) + '</b></span><span class="small">Cambia</span></button>').join('') + '</div>' +
        '<div class="grow"></div><button class="cta" data-a="calc">Calcola il setting</button>';
    }
    return '<div class="screen">' + header('Terreno', 'Passo 4 di 4') + progress(4) + crumbs + body + '</div>';
  };

  const kTxt = (k) => num(Number(k.toFixed(2))) + ' N/mm';
  function springClass(steps) { return !steps ? '' : steps > 0 ? ' hard' : ' soft'; }
  function springRow(end) {
    const sp = E.springFor(draft, end);
    if (sp.air) return '<div class="small" style="margin:-4px 0 0 40px">Forcella ad aria: niente molla, si regola la pressione.</div>';
    return '<button class="spring" data-a="sheet" data-v="spring-' + end + '"><span class="small">Molla</span> <b>' + kTxt(sp.k) + '</b>' +
      '<span class="badge' + springClass(sp.steps) + '">' + E.springLabel(sp.steps) + '</span><span class="small" style="margin-left:auto">Cambia ›</span></button>';
  }

  function statusBadge(status) {
    if (status === 'ok') return '<span class="badge soft">Verificato sul manuale</span>';
    if (status === 'partial') return '<span class="badge hard">Da confermare</span>';
    if (status === 'user') return '<span class="badge soft">Valori tuoi</span>';
    return '<span class="badge hard">Non verificato</span>';
  }
  function statusText(st) {
    if (st.status === 'ok') return 'Click di serie da: ' + st.src + '.';
    if (st.status === 'partial') return 'Click di un modello o anno gemello (' + st.src + '): confrontali con il tuo libretto.';
    if (st.status === 'user') return 'Stai usando i click di serie che hai inserito tu.';
    return 'Per questa moto/anno non ho trovato i click di serie su un manuale: tocca “Valori di serie” e copiali dal libretto, il calcolo parte da lì.';
  }

  function badge(key, delta, preDir) {
    if (Math.abs(delta) < 0.001) return '<span class="badge">=</span>';
    const sign = delta > 0 ? '+' : '−';
    const txt = sign + num(Math.abs(Number(delta.toFixed(2))));
    if (key === 'sag' || key === 'height') return '<span class="badge">' + txt + '</span>';
    const soft = key === 'air' || (key === 'pre' && preDir !== 'out') ? delta < 0 : delta > 0;
    return '<span class="badge ' + (soft ? 'soft' : 'hard') + '">' + txt + '</span>';
  }

  function springTxt(d, end) {
    const sp = E.springFor(Object.assign({ springs: {} }, d), end);
    return sp.air ? ' · aria' : ' · molla ' + kTxt(sp.k) + ' (' + E.springLabel(sp.steps).toLowerCase() + ')';
  }

  function resultData() {
    const s = curSaved();
    if (s) return { d: s.draft, values: s.values, stock: s.stock, why: s.why, notes: s.notes, pressure: s.pressure, saved: s };
    if (!S.result) return null;
    return { d: draft, values: S.result.values, stock: S.result.stock, why: S.result.why, notes: S.result.notes, pressure: S.result.pressure, saved: null };
  }

  V.risultato = () => {
    const r = resultData();
    if (!r) { S.screen = 'home'; return V.home(); }
    setAccent(r.d.brand);
    const rows = (end, keys) => keys.map((k) => {
      const meta = Object.assign({}, D.ADJ[k], { label: E.label(r.d, end, k) });
      const v = r.values[end][k];
      const st = r.stock[end][k] || 0;
      const unit = meta.unit;
      const shown = meta.rel ? (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v)) : num(v);
      return '<div class="vrow"><div class="n">' + meta.label + '</div>' + (S.editing || meta.rel ? '' : badge(k, v - st, FK(r.d.fork).preDir)) +
        (S.editing ? '<button class="step" data-a="tw" data-end="' + end + '" data-k="' + k + '" data-v="-1" aria-label="Diminuisci ' + meta.label + '">−</button>' : '') +
        '<div class="v">' + shown + '<small> ' + unit + '</small></div>' +
        (S.editing ? '<button class="step" data-a="tw" data-end="' + end + '" data-k="' + k + '" data-v="1" aria-label="Aumenta ' + meta.label + '">+</button>' : '') + '</div>';
    }).join('');
    const forkAdj = FK(r.d.fork).adj;
    const p = r.pressure;
    const press = p.mousse
      ? '<div class="row"><div class="mini"><div class="small">Mousse (' + esc(D.WEAR[r.d.mousseWear].toLowerCase()) + ')</div><div class="t">Nessuna pressione</div><div class="small">Sensazione ' + esc(p.feel) + '</div></div></div>'
      : '<div class="row"><div class="mini"><div class="small">Pressione ant.</div><div class="big">' + num(p.front) + ' <small style="font-size:14px">bar</small></div></div>' +
        '<div class="mini"><div class="small">Pressione post.</div><div class="big">' + num(p.rear) + ' <small style="font-size:14px">bar</small></div></div></div>';
    const kicker = bikeName(r.d) + ' · ' + r.d.kg + ' kg · ' + terrainNames(r.d).join(' · ');
    const hist = r.saved && r.saved.history && r.saved.history.length
      ? '<details class="card"><summary>Storico correzioni <span class="small">' + r.saved.history.length + '</span></summary><ul class="plain">' +
        r.saved.history.slice().reverse().map((h) => '<li>' + esc(h.date) + ' – ' + esc(h.text) + '</li>').join('') + '</ul></details>' : '';
    const sd = stockDiff(r, r.d);
    const stockBox = sd.length
      ? '<div class="note">Click di serie cambiati dopo il calcolo di questo setting: ' + esc(sd.map((x) => diffTxt(r.d, x)).join(', ')) + '.</div>' +
        '<button class="cta" style="min-height:56px;font-size:20px" data-a="restockOne">Aggiorna con i nuovi click di serie</button>'
      : '';
    const saveBox = r.saved
      ? '<div class="grid2"><button class="cta sec" style="font-size:20px" data-a="corr">Correggi</button><button class="cta sec" style="font-size:20px" data-a="sheet" data-v="del">Elimina</button></div>'
      : '<div class="stack"><label class="label" for="nome">Nome del setting</label><div class="row">' +
        '<input id="nome" class="field fill" maxlength="40" value="' + esc(suggestName(r.d)) + '">' +
        '<button class="cta" style="min-height:56px;font-size:22px;padding:0 18px" data-a="save">Salva</button></div></div>';
    return '<div class="screen" style="gap:12px">' + header(r.saved ? r.saved.name : 'Il tuo setting', kicker) +
      '<div class="card" style="gap:6px"><div><div class="group-title">FORCELLA</div><div class="small">' + esc(FK(r.d.fork).name) + springTxt(r.d, 'fork') + '</div></div>' + rows('fork', forkAdj.filter((k) => r.values.fork[k] !== undefined)) + '</div>' +
      '<div class="card" style="gap:6px"><div><div class="group-title">MONO</div><div class="small">' + esc(SH(r.d.shock).name) + springTxt(r.d, 'shock') + '</div></div>' + rows('shock', E.shockAdj(r.d.shock).filter((k) => r.values.shock[k] !== undefined)) + '</div>' +
      press +
      '<div class="small">Click contati da tutto chiuso (senso orario). Badge = scarto dal setting di serie: <b style="color:var(--soft)">verde più aperto/morbido</b>, <b style="color:var(--hard)">arancio più chiuso/duro</b>.</div>' +
      '<button class="btn" data-a="edit">' + (S.editing ? 'Fine ritocchi' : 'Ritocca a mano') + '</button>' +
      r.notes.map((n) => '<div class="note">' + esc(n) + '</div>').join('') +
      (r.why.length ? '<details class="card"><summary>Perché questi valori <span class="small">▾</span></summary><ul class="plain">' + r.why.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul></details>' : '') +
      stockBox + hist + saveBox + '</div>';
  };

  function suggestName(d) {
    const mese = new Date().toLocaleDateString('it-IT', { month: 'long' });
    const place = optName('place', d.place).replace(/ \(.*\)/, '').replace(/ \/ /g, ' ');
    const ground = (findO('ground', ids(d.ground)[0]) || {}).name || '';
    return [place, ground, mese].filter(Boolean).join(' ');
  }

  function sensTargets() {
    const list = saved.map((s) => ({ id: s.id, name: s.name, brand: s.draft.brand, values: s.values, draft: s.draft }));
    if (S.result && !S.viewId) list.unshift({ id: 'current', name: 'Setting appena calcolato (non salvato)', brand: draft.brand, values: S.result.values, draft: draft });
    return list;
  }

  V.sensazioni = () => {
    const targets = sensTargets();
    if (!targets.length) {
      setAccent(draft.brand);
      return '<div class="screen">' + header('Cosa senti?') + '<div class="empty">Per correggere un setting devi prima crearlo.<br>Imposta moto, gomme, peso e terreno: poi qui potrai dire cosa senti in sella.</div>' +
        '<button class="cta" data-a="new">Crea un setting</button></div>';
    }
    if (!targets.find((t) => t.id === S.sens.target)) S.sens.target = targets[0].id;
    const tg = targets.find((t) => t.id === S.sens.target);
    setAccent(tg.brand);
    const list = D.SYMPTOMS[S.sens.end ? 'rear' : 'front'];
    const sym = list[Math.min(S.sens.sym, list.length - 1)];
    const pv = E.correct(tg.values, sym, S.sens.amt, tg.draft).change;
    let dialN, dialU, verb, from;
    if (pv.key === 'height') { dialN = pv.n; dialU = 'mm'; verb = (pv.dir > 0 ? 'SFILA ' : 'RIENTRA ') + pv.n + ' MM'; from = 'steli da ' + (pv.from > 0 ? '+' : '') + pv.from + ' a ' + (pv.to > 0 ? '+' : '') + pv.to + ' mm rispetto alla posizione di serie'; }
    else if (pv.key === 'hsc') { dialN = pv.n + '/4'; dialU = 'giro'; verb = (pv.dir > 0 ? 'APRI ' : 'CHIUDI ') + (pv.n === 1 ? '¼' : '½') + ' DI GIRO'; from = 'da ' + num(pv.from) + ' a ' + num(pv.to) + ' giri da tutto chiuso'; }
    else if (pv.key === 'air') { dialN = num(pv.n / 10); dialU = 'bar'; verb = (pv.soft > 0 ? 'TOGLI ' : 'AGGIUNGI ') + num(pv.n / 10) + ' BAR D’ARIA'; from = 'da ' + num(pv.from) + ' a ' + num(pv.to) + ' bar'; }
    else if (pv.key === 'pre') { const fkx = FK(tg.draft.fork); dialN = pv.n; dialU = pv.n === 1 ? 'giro' : 'giri'; verb = (pv.soft > 0 ? 'TOGLI' : 'AGGIUNGI') + ' PRECARICO: ' + (pv.dir * (fkx.preDir === 'out' ? 1 : -1) > 0 ? 'SVITA ' : 'AVVITA ') + pv.n + (pv.n === 1 ? ' GIRO' : ' GIRI'); from = 'da ' + pv.from + ' a ' + pv.to + ' giri (' + (fkx.preNote || '') + '), su entrambi gli steli'; }
    else if (pv.key === 'sag') { dialN = pv.n; dialU = 'mm'; verb = (pv.dir > 0 ? 'AUMENTA' : 'RIDUCI') + ' SAG DI ' + pv.n + ' MM'; from = 'da ' + pv.from + ' a ' + pv.to + ' mm: ' + (pv.dir > 0 ? 'togli' : 'aggiungi') + ' precarico molla'; }
    else { dialN = pv.n; dialU = 'click'; verb = (pv.dir > 0 ? 'APRI ' : 'CHIUDI ') + pv.n + ' CLICK'; from = 'da ' + pv.from + ' a ' + pv.to + ' click da tutto chiuso'; }
    if (pv.atLimit) from = 'Il registro è già a fine corsa: serve una revisione o una molla diversa.';
    const where = (pv.end === 'fork' ? 'Forcella · ' : 'Mono · ') + E.label(tg.draft, pv.end, pv.key);
    return '<div class="screen" style="gap:12px">' + header('Cosa senti?') +
      '<select class="field sm" aria-label="Setting da correggere" data-f="target">' + targets.map((t) => '<option value="' + esc(t.id) + '"' + (t.id === S.sens.target ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</select>' +
      '<div class="grid2">' + ['Anteriore', 'Posteriore'].map((n, i) => '<button class="opt' + (S.sens.end === i ? ' on' : '') + '" style="min-height:56px;font-family:var(--display);font-weight:800;font-size:22px" data-a="send" data-v="' + i + '">' + n + '</button>').join('') + '</div>' +
      '<div class="stack" style="gap:6px">' + list.map((x, i) => '<button class="opt sym' + (S.sens.sym === i ? ' on' : '') + '" data-a="ssym" data-v="' + i + '">' + esc(x[0]) + '</button>').join('') + '</div>' +
      '<div class="row" style="gap:8px"><div class="label" style="flex:none">Quanto?</div>' + D.AMOUNTS.map((n, i) => '<button class="opt fill' + (S.sens.amt === i ? ' on' : '') + '" style="min-height:48px;white-space:nowrap;padding:6px 4px" data-a="samt" data-v="' + i + '">' + n.replace(/ /g, '\u00a0') + '</button>').join('') + '</div>' +
      '<div class="fix"><div class="dial"><b>' + dialN + '</b><span>' + dialU + '</span></div><div class="fill"><div class="kicker">' + esc(where) + '</div><div class="verb">' + verb + '</div><div class="hint" style="color:#C9CED6">' + esc(from) + '</div></div></div>' +
      (S.sens.last ? '<div class="small">Ultima modifica: ' + esc(S.sens.last) + '</div>' : '') +
      '<button class="cta" data-a="apply"' + (pv.atLimit ? ' disabled' : '') + '>Applica e aggiorna</button></div>';
  };

  function savedCards() {
    const q = S.query.trim().toLowerCase();
    const items = saved.filter((s) => !q || (s.name + ' ' + bikeName(s.draft) + ' ' + s.tags.join(' ')).toLowerCase().includes(q));
    if (!saved.length) return '<div class="empty">Non hai ancora salvato nessun setting.<br>Creane uno e dagli un nome: lo ritrovi qui.</div>';
    if (!items.length) return '<div class="empty">Nessun setting trovato.</div>';
    return items.map((s) => '<div class="card" style="gap:8px;padding:12px 16px">' +
      '<div class="row" style="align-items:flex-start"><div class="fill"><b style="font-size:17px">' + esc(s.name) + '</b><div class="small">' + esc(bikeName(s.draft)) + ' · ' + s.draft.kg + ' kg</div></div><div class="small">' + esc(s.date) + '</div></div>' +
      '<div class="tags">' + s.tags.map((t) => '<span class="tag">' + esc(t) + '</span>').join('') + '</div>' +
      '<div class="grid2" style="gap:8px"><button class="btn" style="background:' + brandColor(s.draft.brand) + ';color:var(--on-accent)" data-a="open" data-v="' + s.id + '">Apri</button>' +
      '<button class="btn" data-a="corrOf" data-v="' + s.id + '">Correggi</button></div></div>').join('');
  }

  V.salvati = () => {
    setAccent(draft.brand);
    return '<div class="screen">' + header('I miei setting') +
      (saved.length ? '<label class="search"><span style="color:var(--muted);width:20px;display:flex">' + I.search + '</span><span class="sr">Cerca setting</span><input id="cerca" placeholder="Cerca per nome, pista, moto…" value="' + esc(S.query) + '"></label>' : '') +
      '<div class="stack" id="list" style="gap:10px">' + savedCards() + '</div>' +
      '<div class="grow"></div><button class="cta" data-a="new">Nuovo setting</button></div>';
  };

  // ---- Manutenzione ---------------------------------------------------------------
  const MAINT_TYPES = ['Tagliando motore', 'Olio motore', 'Olio cambio', 'Filtro olio', 'Filtro aria', 'Candela', 'Pistone', 'Revisione forcella',
    'Revisione mono', 'Catena e pignoni', 'Pastiglie freni', 'Liquido freni', 'Liquido radiatore', 'Cuscinetti', 'Gomme', 'Mousse'];
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const isoOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const dateOf = (iso) => { const p = String(iso || '').split('-').map(Number); return p.length === 3 && p[0] ? new Date(p[0], p[1] - 1, p[2]) : null; };
  const fmtDate = (iso) => { const d = dateOf(iso); return d ? d.toLocaleDateString('it-IT') : ''; };
  const hTxt = (h) => num(Math.round(h * 10) / 10);
  const parseNum = (s) => { const t = String(s == null ? '' : s).trim().replace(',', '.'); if (!t) return null; const v = Number(t); return isFinite(v) && v >= 0 ? v : NaN; };
  const sameWhat = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  const bikeKey = (d) => d.brand + '|' + d.model + '|' + d.year;
  const mKey = () => (S.mBike && maint.bikes[S.mBike] ? S.mBike : bikeKey(draft));
  function mBike(create) {
    const k = mKey();
    if (maint.bikes[k]) return maint.bikes[k];
    const b = { name: bikeName(draft) + ' · ' + draft.year, brand: draft.brand, hours: null, hoursDate: null, jobs: [], plans: [] };
    if (create) maint.bikes[k] = b;
    return b;
  }
  const mid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  // Ultimo intervento dello stesso tipo (per data, poi per ore)
  function lastJob(b, what) {
    return b.jobs.filter((j) => sameWhat(j.what, what))
      .sort((x, y) => (y.date || '').localeCompare(x.date || '') || ((y.hours || 0) - (x.hours || 0)))[0] || null;
  }
  const LV = { none: 0, ok: 1, soon: 2, over: 3 };
  // Stato di un promemoria: vale la scadenza (ore o mesi) che arriva prima
  function planStatus(b, p) {
    const j = lastJob(b, p.what);
    if (!j) return { level: 'none', text: 'Mai registrato: tocca “Fatto” e segna quando l’hai fatto l’ultima volta', head: 'mai registrato', frac: 9 };
    const parts = []; let frac = 9;
    const add = (l, t) => parts.push({ l, t });
    if (p.everyH) {
      if (j.hours == null) add('none', 'mancano le ore dell’ultimo intervento');
      else if (b.hours == null) add('none', 'scade a ' + hTxt(j.hours + p.everyH) + ' h: inserisci le ore della moto');
      else {
        const rem = j.hours + p.everyH - b.hours;
        frac = Math.min(frac, rem / p.everyH);
        if (rem <= 0) add('over', rem === 0 ? 'da fare ora (' + hTxt(j.hours + p.everyH) + ' h)' : 'scaduto da ' + hTxt(-rem) + ' h');
        else add(rem <= Math.max(1, p.everyH * 0.2) ? 'soon' : 'ok', 'tra ' + hTxt(rem) + ' h (a ' + hTxt(j.hours + p.everyH) + ' h)');
      }
    }
    if (p.everyM && j.date) {
      const d0 = dateOf(j.date);
      const due = new Date(d0.getFullYear(), d0.getMonth() + p.everyM, d0.getDate());
      const t = new Date(); const t0 = new Date(t.getFullYear(), t.getMonth(), t.getDate());
      const days = Math.round((due - t0) / 864e5);
      frac = Math.min(frac, days / (p.everyM * 30.4));
      if (days < 0) add('over', 'scaduto dal ' + due.toLocaleDateString('it-IT'));
      else if (days === 0) add('over', 'scade oggi');
      else add(days <= 14 ? 'soon' : 'ok', 'entro il ' + due.toLocaleDateString('it-IT'));
    }
    // La voce più urgente decide colore e titolo dell'avviso
    const worst = parts.reduce((a, x) => (!a || LV[x.l] > LV[a.l] ? x : a), null) || { l: 'none', t: '' };
    return { level: worst.l, text: parts.map((x) => x.t).join(' · '), head: worst.t, frac, last: j };
  }
  const planEvery = (p) => 'Ogni ' + [p.everyH ? hTxt(p.everyH) + ' h' : '', p.everyM ? p.everyM + (p.everyM === 1 ? ' mese' : ' mesi') : ''].filter(Boolean).join(' o ');
  const sortedPlans = (b) => b.plans.map((p) => ({ p, st: planStatus(b, p) }))
    .sort((x, y) => (LV[y.st.level] - LV[x.st.level]) || (x.st.frac - y.st.frac));
  // Il promemoria più urgente fra tutte le moto (per la home e l'avviso all'apertura)
  function maintAlert() {
    let best = null; let nOver = 0;
    Object.keys(maint.bikes).forEach((k) => {
      const b = maint.bikes[k];
      sortedPlans(b).forEach((x) => {
        if (x.st.level === 'over') nOver++;
        if (x.st.level !== 'over' && x.st.level !== 'soon') return;
        if (!best || LV[x.st.level] > LV[best.st.level] || (x.st.level === best.st.level && x.st.frac < best.st.frac)) best = Object.assign({ bike: b, key: k }, x);
      });
    });
    return best ? Object.assign(best, { nOver }) : null;
  }
  const lvClass = (l) => (l === 'over' ? ' over' : l === 'soon' ? ' soon' : '');

  function maintTile() {
    const a = maintAlert();
    const b = maint.bikes[bikeKey(draft)];
    let d;
    if (a) d = '<b class="' + lvClass(a.st.level).trim() + '">' + (a.nOver > 1 ? a.nOver + ' interventi scaduti · ' : '') + esc(a.p.what) + ': ' + esc(a.st.head) + '</b>';
    else if (b && b.plans.length) { const n = sortedPlans(b)[0]; d = n.st.level === 'none' ? b.plans.length + (b.plans.length === 1 ? ' promemoria' : ' promemoria') + ' · nessuno in scadenza' : 'Prossimo: ' + esc(n.p.what) + ' ' + esc(n.st.head); }
    else d = 'Interventi fatti, ore moto e promemoria (es. tagliando ogni 15 ore)';
    if (b && b.hours != null && !a) d += '<br>Moto a ' + hTxt(b.hours) + ' h';
    return '<button class="tile' + (a ? lvClass(a.st.level) : '') + '" data-a="maint">' + I.wrench + '<span><span class="t">Manutenzione</span><span class="d" style="display:block">' + d + '</span></span></button>';
  }

  V.manutenzione = () => {
    const b = mBike(false);
    setAccent(b.brand || draft.brand);
    const keys = Object.keys(maint.bikes);
    if (!keys.includes(bikeKey(draft))) keys.unshift(bikeKey(draft));
    const bikeSel = keys.length > 1
      ? '<select class="field sm" aria-label="Moto" data-f="mbike">' + keys.map((k) => '<option value="' + esc(k) + '"' + (k === mKey() ? ' selected' : '') + '>' +
        esc(maint.bikes[k] ? maint.bikes[k].name : bikeName(draft) + ' · ' + draft.year) + '</option>').join('') + '</select>' : '';
    const hours = '<div class="card row" style="flex-direction:row;gap:14px"><div class="fill"><div class="label">Ore moto</div>' +
      '<div class="hours">' + (b.hours == null ? '—' : hTxt(b.hours)) + '<small> h</small></div>' +
      '<div class="small">' + (b.hoursDate ? 'Aggiornate il ' + fmtDate(b.hoursDate) : 'Leggi il contaore e inseriscile') + '</div></div>' +
      '<button class="btn acc" style="min-height:52px" data-a="sheet" data-v="mHours">Aggiorna ore</button></div>';
    const plans = sortedPlans(b);
    const planList = plans.length ? plans.map(({ p, st }) =>
      '<div class="card mplan' + lvClass(st.level) + '" style="gap:8px;padding:12px 16px"><div class="row" style="align-items:flex-start"><div class="fill"><b style="font-size:17px">' + esc(p.what) + '</b>' +
        '<div class="small">' + planEvery(p) + (st.last ? ' · ultimo ' + fmtDate(st.last.date) + (st.last.hours != null ? ' a ' + hTxt(st.last.hours) + ' h' : '') : '') + '</div></div></div>' +
        '<div class="mstat' + (st.level === 'none' ? ' none' : '') + '">' + esc(st.text) + '</div>' +
        '<div class="grid2" style="gap:8px"><button class="btn acc" data-a="mDone" data-v="' + p.id + '">Fatto</button><button class="btn" data-a="mPlanEdit" data-v="' + p.id + '">Modifica</button></div></div>').join('')
      : '<div class="hint">Nessun promemoria. Esempio: tagliando motore ogni 15 ore. Quando si avvicina la scadenza te lo dico qui e nella home.</div>';
    const jobs = b.jobs.slice().sort((x, y) => (y.date || '').localeCompare(x.date || '') || ((y.hours || 0) - (x.hours || 0)));
    const jobList = jobs.length ? '<div class="card" style="gap:0;padding:4px 0">' + jobs.map((j) =>
      '<button class="jrow" data-a="mJobEdit" data-v="' + j.id + '"><span class="jd">' + fmtDate(j.date) + (j.hours != null ? '<br><b>' + hTxt(j.hours) + ' h</b>' : '') + '</span>' +
        '<span class="fill"><b>' + esc(j.what) + '</b>' + (j.note ? '<br><span class="small">' + esc(j.note) + '</span>' : '') + '</span></button>').join('') + '</div>'
      : '<div class="hint">Nessun intervento registrato.</div>';
    return '<div class="screen" style="gap:12px">' + header('Manutenzione', b.name) + bikeSel + hours +
      '<div class="row"><div class="label fill">Promemoria</div><button class="btn" data-a="mPlanNew">+ Aggiungi</button></div>' + planList +
      '<div class="label" style="margin-top:6px">Interventi fatti</div>' + jobList +
      '<div class="small">Gli avvisi compaiono quando apri l’app: aggiorna le ore dopo ogni uscita.</div>' +
      '<div class="grow"></div><button class="cta" data-a="mJobNew">Registra intervento</button></div>';
  };

  const typeChips = (sel) => '<div class="chips">' + MAINT_TYPES.map((t) => '<button class="chip' + (sameWhat(t, sel || '') ? ' on' : '') + '" data-a="mPick" data-v="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>';
  function maintSheet(k) {
    const b = mBike(false);
    if (k === 'mHours') {
      return '<h2>Ore moto</h2><div class="hint">Leggi il contaore della moto. Puoi anche aggiungere le ore dell’uscita di oggi.</div>' +
        '<input id="m-hours" class="field big" inputmode="decimal" autocomplete="off" placeholder="es. 45,3" value="' + (b.hours == null ? '' : hTxt(b.hours)) + '">' +
        '<div class="grid4">' + [0.5, 1, 2, 3].map((h) => '<button class="opt" data-a="mAddH" data-v="' + h + '">+' + num(h) + ' h</button>').join('') + '</div>' +
        '<button class="cta" data-a="mSaveHours">Salva ore</button>';
    }
    if (k === 'mJob') {
      const j = S.mEdit ? b.jobs.find((x) => x.id === S.mEdit) : null;
      const v = j || Object.assign({ what: '', date: isoOf(new Date()), hours: b.hours, note: '' }, S.mPrefill || {});
      return '<h2>' + (j ? 'Modifica intervento' : 'Registra intervento') + '</h2>' +
        '<label class="label" for="m-what">Cosa hai fatto</label>' + typeChips(v.what) +
        '<input id="m-what" class="field" maxlength="40" placeholder="Oppure scrivi tu…" value="' + esc(v.what) + '">' +
        '<div class="grid2"><div class="stack" style="gap:4px"><label class="small" for="m-date">Data</label><input id="m-date" type="date" class="field" value="' + esc(v.date || '') + '"></div>' +
        '<div class="stack" style="gap:4px"><label class="small" for="m-jh">Ore moto</label><input id="m-jh" class="field" inputmode="decimal" autocomplete="off" placeholder="es. 45,3" value="' + (v.hours == null ? '' : hTxt(v.hours)) + '"></div></div>' +
        '<label class="small" for="m-note">Note (ricambi, olio usato, officina…)</label><input id="m-note" class="field" maxlength="80" value="' + esc(v.note || '') + '">' +
        '<button class="cta" data-a="mSaveJob">Salva</button>' +
        (j ? '<button class="btn danger" style="min-height:52px" data-a="mDelJob">Elimina intervento</button>' : '');
    }
    if (k === 'mPlan') {
      const p = S.mEdit ? b.plans.find((x) => x.id === S.mEdit) : null;
      const v = p || { what: '', everyH: 15, everyM: null };
      return '<h2>' + (p ? 'Modifica promemoria' : 'Nuovo promemoria') + '</h2>' +
        '<label class="label" for="m-what">Intervento</label>' + typeChips(v.what) +
        '<input id="m-what" class="field" maxlength="40" placeholder="Oppure scrivi tu…" value="' + esc(v.what) + '">' +
        '<div class="label">Ogni</div><div class="grid2">' +
        '<label class="unit"><input id="m-eh" class="field" inputmode="decimal" autocomplete="off" value="' + (v.everyH ? hTxt(v.everyH) : '') + '"><span>ore</span></label>' +
        '<label class="unit"><input id="m-em" class="field" inputmode="numeric" autocomplete="off" value="' + (v.everyM || '') + '"><span>mesi</span></label></div>' +
        '<div class="hint">Puoi usare le ore, i mesi o tutti e due: vale la scadenza che arriva prima. Gli intervalli giusti sono sul libretto della tua moto.</div>' +
        '<button class="cta" data-a="mSavePlan">Salva</button>' +
        (p ? '<button class="btn danger" style="min-height:52px" data-a="mDelPlan">Elimina promemoria</button>' : '');
    }
    return '';
  }
  const val = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
  // Avvisa quando un promemoria entra in scadenza dopo un cambio di ore o di interventi
  function maintNotify(b, before) {
    const now = sortedPlans(b).find((x) => LV[x.st.level] >= LV.soon && LV[x.st.level] > (before[x.p.id] || 0));
    if (now) setTimeout(() => toast((now.st.level === 'over' ? '⚠ ' : '') + now.p.what + ': ' + now.st.head), 2700);
  }
  const levels = (b) => { const o = {}; b.plans.forEach((p) => { o[p.id] = LV[planStatus(b, p).level]; }); return o; };

  // ---- Finestre dal basso ---------------------------------------------------------
  function sheetHtml() {
    const k = S.sheet;
    if (!k) return '';
    let inner = '';
    if (k === 'fork' || k === 'shock') {
      const src = k === 'fork' ? D.FORKS : D.SHOCKS;
      const oem = D.bikeInfo(draft.brand, draft.model, draft.year);
      const oemId = oem && oem[k];
      const item = (id) => '<button class="opt wide' + (draft[k] === id ? ' on' : '') + '" style="min-height:52px" data-a="pickSusp" data-k="' + k + '" data-v="' + id + '">' +
        '<span class="t" style="font-size:16px">' + esc(src[id].name) + '</span>' +
        (id === oemId ? '<span class="d"><b>Di serie sulla tua moto</b></span>' : src[id].note ? '<span class="d">' + esc(src[id].note) + '</span>' : '') + '</button>';
      inner = '<h2>' + (k === 'fork' ? 'Forcella' : 'Mono') + '</h2>' +
        '<div class="hint">Componenti di serie, Pro e after-market. Per quelli non di serie inserisci poi i click di partenza dal foglio del preparatore o del costruttore.</div>' +
        D.MAKERS.map((mk) => { const idsM = Object.keys(src).filter((id) => src[id].maker === mk); return idsM.length ? '<div class="label" style="margin-top:6px">' + esc(mk) + '</div><div class="stack">' + idsM.map(item).join('') + '</div>' : ''; }).join('');
    } else if (k === 'spring-fork' || k === 'spring-shock') {
      const end = k === 'spring-fork' ? 'fork' : 'shock';
      const sp = E.springFor(draft, end);
      const st = E.stockFor(draft, overrides);
      const [lo, hi] = st.kg;
      const out = draft.kg < lo ? draft.kg - lo : draft.kg > hi ? draft.kg - hi : 0;
      const rec = Math.round(out / 10);
      const opts = [-3, -2, -1, 0, 1, 2, 3].map((i) => {
        const kk = Number((sp.k0 + i * sp.step).toFixed(2));
        const on = Math.abs(kk - sp.k) < 0.001;
        return '<button class="opt wide' + (on ? ' on' : '') + '" style="min-height:58px" data-a="pickSpring" data-end="' + end + '" data-v="' + kk + '">' +
          '<span class="t" style="font-size:16px">' + kTxt(kk) + ' · ' + E.springLabel(i) + (i === 0 ? ' – di serie' : '') + '</span>' +
          '<span class="d">Pilota ' + (lo + 10 * i) + '–' + (hi + 10 * i) + ' kg' + (i === rec ? ' · <b>consigliata per i tuoi ' + draft.kg + ' kg</b>' : '') + '</span></button>';
      }).join('');
      inner = '<h2>Molla ' + (end === 'fork' ? 'forcella' : 'mono') + '</h2>' +
        '<div class="hint">' + (sp.ok ? 'Molla di serie: ' + esc(sp.src || '') + '.' : 'Molla di serie non verificata su un manuale: controlla il K stampato sulla molla o sul libretto.') +
        ' Ogni gradino corrisponde a circa 10 kg di peso del pilota.</div>' +
        '<div class="stack">' + opts + '</div>' +
        '<div class="label" style="margin-top:6px">Altro valore (K stampato sulla molla)</div>' +
        '<div class="vrow"><button class="step" data-a="springStep" data-end="' + end + '" data-v="-1" aria-label="Diminuisci">−</button>' +
        '<div class="v" style="flex:1;text-align:center">' + num(sp.k) + '<small> N/mm</small></div>' +
        '<button class="step" data-a="springStep" data-end="' + end + '" data-v="1" aria-label="Aumenta">+</button></div>' +
        '<div class="small" style="text-align:center">' + E.springLabel(sp.steps) + ' rispetto alla serie</div>';
    } else if (k === 'stock') {
      const st = E.stockFor(draft, overrides);
      const r = (end, key) => { const m = D.ADJ[key]; const lb = E.label(draft, end, key); return '<div class="vrow"><div class="n">' + (end === 'fork' ? 'Forc. ' : 'Mono ') + (key === 'sag' ? lb : lb.toLowerCase()) + '</div>' +
        '<button class="step" data-a="stk" data-end="' + end + '" data-k="' + key + '" data-v="-1" aria-label="Diminuisci">−</button><div class="v">' + num(st[end][key]) + '<small> ' + m.unit + '</small></div>' +
        '<button class="step" data-a="stk" data-end="' + end + '" data-k="' + key + '" data-v="1" aria-label="Aumenta">+</button></div>'; };
      inner = '<h2>Valori di serie</h2><div class="hint">' + esc(bikeName(draft)) + ' ' + draft.year + ' – copia i valori dal libretto d’uso. Click contati da tutto chiuso.</div>' +
        '<div class="small">' + esc(statusText(st)) + '</div>' +
        '<div class="card" style="gap:4px">' + FK(draft.fork).adj.filter((a) => !D.ADJ[a].rel).map((a) => r('fork', a)).join('') + E.shockAdj(draft.shock).map((a) => r('shock', a)).join('') + '</div>' +
        '<button class="btn" data-a="stkReset">Ripristina valori precaricati</button>' +
        (function () {
          const od = outdatedFor(draft);
          if (!od.n) return '';
          const names = od.list.map((x) => '“' + esc(x.name) + '”').concat(od.cur ? ['il setting appena calcolato'] : []).join(', ');
          return '<div class="note">I click di serie sono cambiati: ' + (od.n === 1 ? 'questo setting è stato calcolato' : 'questi ' + od.n + ' setting sono stati calcolati') + ' con quelli vecchi: ' + names +
            '.<br>Aggiornandoli, ogni valore si sposta della stessa differenza: le correzioni che hai fatto restano.</div>' +
            '<button class="cta" style="min-height:56px;font-size:20px" data-a="restockAll">Aggiorna ' + (od.n === 1 ? 'il setting' : od.n + ' setting') + '</button>';
        })();
    } else if (k === 'del') {
      inner = '<h2>Eliminare il setting?</h2><div class="hint">“' + esc(curSaved() ? curSaved().name : '') + '” verrà cancellato da questo telefono.</div>' +
        '<button class="btn danger" style="min-height:52px" data-a="delete">Elimina definitivamente</button>';
    } else if (k.charAt(0) === 'm') {
      inner = maintSheet(k);
    }
    return '<div class="sheet-bg" data-a="closeSheet"><div class="sheet" role="dialog" aria-modal="true">' +
      '<button class="icon-btn sheet-x" data-a="closeSheet" aria-label="Chiudi">✕</button>' + inner + '<button class="cta sec" style="font-size:20px;min-height:56px" data-a="closeSheet">Chiudi</button></div></div>';
  }

  // ---- Disegno e navigazione ------------------------------------------------------------
  function render() {
    app.innerHTML = (V[S.screen] || V.home)() + sheetHtml();
    fitText();
  }
  // Rimpicciolisce il testo che non entra nel suo riquadro (parole lunghe, schermi stretti, caratteri grandi)
  function fitText() {
    const over = (el) => el.scrollWidth > el.clientWidth + 1;
    app.querySelectorAll('*').forEach((el) => {
      if (el.closest('svg') || /^(INPUT|SELECT|OPTION|TEXTAREA)$/.test(el.tagName)) return;
      let txt = false;
      for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { txt = true; break; }
      if (!txt) return;
      el.style.fontSize = '';
      const box = el.clientWidth > 0 ? el : el.parentElement;
      if (!box || !over(box)) return;
      let fs = parseFloat(getComputedStyle(el).fontSize); const min = fs * 0.6;
      while (over(box) && fs > min) { fs -= 0.5; el.style.fontSize = fs + 'px'; }
    });
  }
  let fitT;
  window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fitText, 150); });
  let depth = 0;   // schermate aperte sopra la home (per il tasto home e il tasto indietro del telefono)
  function go(screen) {
    S.screen = screen; S.sheet = null;
    try { history.pushState({ s: screen }, ''); depth++; } catch (e) { /* anteprima */ }
    render(); window.scrollTo(0, 0);
  }
  window.addEventListener('popstate', (e) => {
    depth = Math.max(0, depth - 1);
    if (S.sheet) { S.sheet = null; }
    S.screen = (e.state && e.state.s) || 'home';
    render(); window.scrollTo(0, 0);
  });

  let toastT;
  function toast(msg) {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg; clearTimeout(toastT);
    toastT = setTimeout(() => el.remove(), 2600);
  }

  function setModel(name) {
    draft.springs = { fork: null, shock: null };
    if (name === '__altro') { draft.model = 'Nuovo modello'; draft.fork = 'custom-fork'; draft.shock = 'custom-shock'; return; }
    const info = D.bikeInfo(draft.brand, name || D.BRANDS[draft.brand].models[0].name, draft.year);
    draft.model = info.model.name; draft.fork = info.fork; draft.shock = info.shock;
  }
  function editOverride(fn) {
    const key = E.stockKey(draft);
    const cur = E.stockFor(draft, overrides);
    const o = overrides[key] || { fork: Object.assign({}, cur.fork), shock: Object.assign({}, cur.shock) };
    fn(o); overrides[key] = o; store('ps.overrides', overrides);
  }
  // Click di serie cambiati dopo il calcolo (es. corretti dal libretto): differenze tra i click di serie
  // con cui è stato calcolato il setting (r.stock) e quelli attuali, solo sui registri presenti.
  function stockDiff(r, d) {
    if (!r || !r.stock) return [];
    const cur = E.stockFor(d, overrides);
    const out = [];
    ['fork', 'shock'].forEach((end) => Object.keys(cur[end]).forEach((k) => {
      const a = r.stock[end] && r.stock[end][k], b = cur[end][k];
      if (D.ADJ[k] && !D.ADJ[k].rel && a !== undefined && b !== undefined && r.values[end][k] !== undefined && Math.abs(a - b) > 0.001) out.push({ end, k, from: a, to: b });
    }));
    return out;
  }
  const diffTxt = (d, x) => (x.end === 'fork' ? 'forcella ' : 'mono ') + E.label(d, x.end, x.k).toLowerCase() + ' ' + num(x.from) + ' → ' + num(x.to);
  // Sposta i valori del setting della stessa differenza dei click di serie: le correzioni fatte restano.
  function restock(r, d) {
    const diffs = stockDiff(r, d);
    if (!diffs.length) return null;
    diffs.forEach((x) => {
      const m = D.ADJ[x.k];
      const n = Math.min(m.max, Math.max(m.min, r.values[x.end][x.k] + (x.to - x.from)));
      r.values[x.end][x.k] = m.step < 1 ? Number(n.toFixed(2)) : n;
    });
    r.stock = JSON.parse(JSON.stringify(E.stockFor(d, overrides)));
    return 'Click di serie aggiornati: ' + diffs.map((x) => diffTxt(d, x)).join(', ');
  }
  // Setting (salvati e quello appena calcolato) della moto attuale con click di serie superati
  function outdatedFor(d) {
    const key = E.stockKey(d);
    const list = saved.filter((s) => s.draft && E.stockKey(s.draft) === key && stockDiff(s, s.draft).length);
    const cur = S.result && E.stockKey(draft) === key && stockDiff(S.result, draft).length ? 1 : 0;
    return { list, cur, n: list.length + cur };
  }
  const bump = (v, k, dir) => { const m = D.ADJ[k]; const n = Math.min(m.max, Math.max(m.min, v + dir * m.step)); return m.step < 1 ? Number(n.toFixed(2)) : n; };

  // ---- Azioni ----------------------------------------------------------------------------
  const A = {
    back: () => {
      if (S.screen === 'terreno') {   // nel percorso guidato "indietro" torna alla domanda precedente
        if (S.tEdit) { S.tEdit = false; S.tStep = D.TERRAIN.length; render(); return; }
        if (S.tStep > 0 && S.tStep < D.TERRAIN.length) { S.tStep--; render(); window.scrollTo(0, 0); return; }
      }
      if (history.state && history.state.s && history.length > 1 && S.screen !== 'home') history.back(); else go('home');
    },
    go: (el) => go(el.dataset.v),
    home: () => {
      if (S.screen === 'home') return;
      S.tEdit = false; S.sheet = null;
      if (depth > 0) { const n = depth; depth = 0; try { history.go(-n); return; } catch (e) { /* anteprima */ } }
      go('home');
    },
    new: () => { S.viewId = null; S.editing = false; go('moto'); },
    brand: (el) => { draft.brand = el.dataset.v; try { localStorage.setItem('ps.brand', draft.brand); } catch (e) {} setModel(null); saveDraft(); render(); },
    sheet: (el) => { S.sheet = el.dataset.v; render(); },
    closeSheet: (el, ev) => { if (el.classList.contains('sheet-bg') && ev.target !== el) return; S.sheet = null; render(); },
    pickSusp: (el) => { draft[el.dataset.k] = el.dataset.v; if (!draft.springs) draft.springs = {}; draft.springs[el.dataset.k] = null; saveDraft(); S.sheet = null; render(); },
    pickSpring: (el) => { const end = el.dataset.end; const sp = E.springFor(draft, end); const k = Number(el.dataset.v);
      draft.springs[end] = Math.abs(k - sp.k0) < 0.001 ? null : k; saveDraft(); S.sheet = null; render(); },
    springStep: (el) => { const end = el.dataset.end; const sp = E.springFor(draft, end);
      const k = Math.max(0.5, Number((sp.k + Number(el.dataset.v) * (sp.step / 2)).toFixed(2)));
      draft.springs[end] = Math.abs(k - sp.k0) < 0.001 ? null : k; saveDraft(); render(); },
    stk: (el) => { const { end, k } = el.dataset; editOverride((o) => { o[end][k] = bump(o[end][k], k, Number(el.dataset.v)); }); render(); },
    restockOne: () => {
      const s = curSaved();
      if (s) { const t = restock(s, s.draft); if (t) { s.history.push({ date: today(), text: t }); saveAll(); toast('Setting aggiornato'); } }
      else if (S.result && restock(S.result, draft)) toast('Setting aggiornato');
      render();
    },
    restockAll: () => {
      const od = outdatedFor(draft);
      od.list.forEach((s) => { const t = restock(s, s.draft); if (t) s.history.push({ date: today(), text: t }); });
      if (od.cur) restock(S.result, draft);
      saveAll(); toast(od.n === 1 ? 'Setting aggiornato' : od.n + ' setting aggiornati'); render();
    },
    stkReset: () => { delete overrides[E.stockKey(draft)]; store('ps.overrides', overrides); render(); },
    same: () => { draft.tires.same = !draft.tires.same; saveDraft(); render(); },
    cpd: (el) => { const v = Number(el.dataset.v); draft.tires[el.dataset.end].comp = v; if (draft.tires.same) draft.tires.rear.comp = v; saveDraft(); render(); },
    wear: (el) => { draft.tires[el.dataset.end].wear = Number(el.dataset.v); if (draft.tires.same) draft.tires.rear.wear = Number(el.dataset.v); saveDraft(); render(); },
    inner: (el) => { draft.inner = Number(el.dataset.v); saveDraft(); render(); },
    mw: (el) => { draft.mousseWear = Number(el.dataset.v); saveDraft(); render(); },
    kg: (el) => { draft.kg = Math.min(150, Math.max(40, draft.kg + Number(el.dataset.v))); saveDraft(); render(); },
    level: (el) => { draft.level = Number(el.dataset.v); saveDraft(); render(); },
    toTerrain: () => { S.tEdit = false; S.tStep = D.TERRAIN.every(answered) ? D.TERRAIN.length : 0; go('terreno'); },
    tedit: (el) => { S.tEdit = true; S.tStep = Number(el.dataset.v); render(); window.scrollTo(0, 0); },
    tdone: () => { S.tEdit = false; S.tStep = D.TERRAIN.length; render(); window.scrollTo(0, 0); },
    tnext: () => { S.tStep = S.tEdit ? D.TERRAIN.length : S.tStep + 1; S.tEdit = false; render(); window.scrollTo(0, 0); },
    tpick: (el) => {
      const st = D.TERRAIN[S.tStep];
      if (st.multi) {
        const cur = ids(draft[st.key]); const v = el.dataset.v;
        draft[st.key] = cur.includes(v) ? cur.filter((x) => x !== v) : cur.concat(v);
        saveDraft(); render(); return;
      }
      draft[st.key] = el.dataset.v; saveDraft();
      S.tStep = S.tEdit ? D.TERRAIN.length : S.tStep + 1; S.tEdit = false; render(); window.scrollTo(0, 0);
    },
    calc: () => {
      if (draft.tires.same) draft.tires.rear = Object.assign({}, draft.tires.front);
      S.result = E.compute(draft, overrides); S.viewId = null; S.editing = false; go('risultato');
    },
    edit: () => { S.editing = !S.editing; render(); },
    tw: (el) => {
      const { end, k } = el.dataset; const dir = Number(el.dataset.v);
      const s = curSaved();
      const vals = s ? s.values : S.result.values;
      const from = vals[end][k];
      vals[end][k] = bump(from, k, dir);
      if (s && vals[end][k] !== from) { s.history.push({ date: today(), text: 'Ritocco a mano: ' + (end === 'fork' ? 'forcella ' : 'mono ') + E.label(s.draft, end, k).toLowerCase() + ' ' + num(from) + ' → ' + num(vals[end][k]) }); saveAll(); }
      render();
    },
    save: () => {
      const input = document.getElementById('nome');
      const name = (input && input.value.trim()) || suggestName(draft);
      const d = JSON.parse(JSON.stringify(draft));
      const s = {
        id: 's' + Date.now().toString(36), name, date: today(), draft: d,
        values: JSON.parse(JSON.stringify(S.result.values)), stock: S.result.stock,
        why: S.result.why, notes: S.result.notes, pressure: S.result.pressure, history: [],
        tags: D.TERRAIN.flatMap((st) => ids(d[st.key]).map((id) => (findO(st.key, id) || {}).name)).concat(D.INNER[d.inner]).filter(Boolean)
      };
      saved.unshift(s); saveAll();
      S.viewId = s.id; S.editing = false; S.result = null;
      render(); toast('Setting “' + name + '” salvato');
    },
    open: (el) => { S.viewId = el.dataset.v; S.editing = false; go('risultato'); },
    corr: () => { S.sens.target = S.viewId; S.sens.last = null; go('sensazioni'); },
    corrOf: (el) => { S.sens.target = el.dataset.v; S.sens.last = null; go('sensazioni'); },
    delete: () => { saved = saved.filter((s) => s.id !== S.viewId); saveAll(); S.viewId = null; S.sheet = null; toast('Setting eliminato'); go('salvati'); },
    send: (el) => { S.sens.end = Number(el.dataset.v); S.sens.sym = 0; render(); },
    ssym: (el) => { S.sens.sym = Number(el.dataset.v); render(); },
    samt: (el) => { S.sens.amt = Number(el.dataset.v); render(); },
    apply: () => {
      const tg = sensTargets().find((t) => t.id === S.sens.target);
      if (!tg) return;
      const list = D.SYMPTOMS[S.sens.end ? 'rear' : 'front'];
      const sym = list[S.sens.sym];
      const res = E.correct(tg.values, sym, S.sens.amt, tg.draft);
      const c = res.change;
      const label = (c.end === 'fork' ? 'Forcella ' : 'Mono ') + E.label(tg.draft, c.end, c.key).toLowerCase() + ': ' + num(c.from) + ' → ' + num(c.to);
      if (tg.id === 'current') { S.result.values = res.values; }
      else {
        const s = saved.find((x) => x.id === tg.id);
        s.values = res.values;
        s.history.push({ date: today(), text: sym[0] + ' (' + D.AMOUNTS[S.sens.amt].toLowerCase() + ') → ' + label });
        saveAll();
      }
      S.sens.last = label; render(); toast(label);
    },

    // Manutenzione
    maint: () => { S.mBike = null; go('manutenzione'); },
    mPick: (el) => {   // sceglie un tipo di intervento senza ridisegnare (non perde quello già scritto)
      const inp = document.getElementById('m-what'); if (inp) inp.value = el.dataset.v;
      el.parentElement.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === el));
    },
    mAddH: (el) => {
      const inp = document.getElementById('m-hours'); if (!inp) return;
      const cur = parseNum(inp.value); const base = cur == null || isNaN(cur) ? (mBike(false).hours || 0) : cur;
      inp.value = hTxt(base + Number(el.dataset.v));
    },
    mSaveHours: () => {
      const h = parseNum(val('m-hours'));
      if (h == null || isNaN(h)) { toast('Scrivi le ore, per esempio 45,3'); return; }
      const b = mBike(true); const before = levels(b);
      b.hours = Math.round(h * 10) / 10; b.hoursDate = isoOf(new Date());
      saveMaint(); S.sheet = null; render(); toast('Ore moto: ' + hTxt(b.hours) + ' h'); maintNotify(b, before);
    },
    mJobNew: () => { S.mEdit = null; S.mPrefill = null; S.sheet = 'mJob'; render(); },
    mJobEdit: (el) => { S.mEdit = el.dataset.v; S.mPrefill = null; S.sheet = 'mJob'; render(); },
    mDone: (el) => {
      const p = mBike(false).plans.find((x) => x.id === el.dataset.v); if (!p) return;
      S.mEdit = null; S.mPrefill = { what: p.what }; S.sheet = 'mJob'; render();
    },
    mSaveJob: () => {
      const what = val('m-what').trim();
      const date = val('m-date') || isoOf(new Date());
      const h = parseNum(val('m-jh'));
      if (!what) { toast('Scegli o scrivi cosa hai fatto'); return; }
      if (isNaN(h)) { toast('Ore non valide: scrivi per esempio 45,3'); return; }
      const b = mBike(true); const before = levels(b);
      const data = { what, date, hours: h == null ? null : Math.round(h * 10) / 10, note: val('m-note').trim() };
      const j = S.mEdit ? b.jobs.find((x) => x.id === S.mEdit) : null;
      if (j) Object.assign(j, data); else b.jobs.push(Object.assign({ id: mid('j') }, data));
      if (data.hours != null && (b.hours == null || data.hours > b.hours)) { b.hours = data.hours; b.hoursDate = date > (b.hoursDate || '') ? date : b.hoursDate || date; }
      saveMaint(); S.sheet = null; S.mEdit = null; S.mPrefill = null; render();
      toast(j ? 'Intervento aggiornato' : '“' + what + '” registrato'); maintNotify(b, before);
    },
    mDelJob: () => {
      const b = mBike(true); b.jobs = b.jobs.filter((x) => x.id !== S.mEdit);
      saveMaint(); S.sheet = null; S.mEdit = null; render(); toast('Intervento eliminato');
    },
    mPlanNew: () => { S.mEdit = null; S.sheet = 'mPlan'; render(); },
    mPlanEdit: (el) => { S.mEdit = el.dataset.v; S.sheet = 'mPlan'; render(); },
    mSavePlan: () => {
      const what = val('m-what').trim();
      const h = parseNum(val('m-eh')); const m = parseNum(val('m-em'));
      if (!what) { toast('Scegli o scrivi l’intervento'); return; }
      if (isNaN(h) || isNaN(m) || (m != null && m !== Math.round(m))) { toast('Scrivi le ore e/o i mesi in numeri'); return; }
      if (!h && !m) { toast('Indica ogni quante ore o ogni quanti mesi'); return; }
      const b = mBike(true);
      const data = { what, everyH: h ? Math.round(h * 10) / 10 : null, everyM: m || null };
      const p = S.mEdit ? b.plans.find((x) => x.id === S.mEdit) : null;
      if (p) Object.assign(p, data); else b.plans.push(Object.assign({ id: mid('p') }, data));
      saveMaint(); S.sheet = null; S.mEdit = null; render();
      toast(p ? 'Promemoria aggiornato' : 'Promemoria: ' + what + ' · ' + planEvery(data).toLowerCase());
    },
    mDelPlan: () => {
      const b = mBike(true); b.plans = b.plans.filter((x) => x.id !== S.mEdit);
      saveMaint(); S.sheet = null; S.mEdit = null; render(); toast('Promemoria eliminato');
    }
  };

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-a]');
    if (!el || !app.contains(el)) return;
    const fn = A[el.dataset.a];
    if (fn) fn(el, ev);
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target;
    const f = el.dataset && el.dataset.f;
    if (!f) return;
    if (f === 'model') { setModel(el.value); saveDraft(); render(); }
    else if (f === 'year') { draft.year = Number(el.value); if (!isCustomModel()) setModel(draft.model); saveDraft(); render(); }
    else if (f === 'customName') { draft.model = el.value.trim() || 'Nuovo modello'; saveDraft(); }
    else if (f === 'tire') {
      const tt = draft.tires[el.dataset.end]; tt.model = el.value; tt.comp = D.compoundOf(el.value);
      if (draft.tires.same) draft.tires.rear = Object.assign({}, tt);
      saveDraft(); render();
    }
    else if (f === 'target') { S.sens.target = el.value; S.sens.last = null; render(); }
    else if (f === 'mbike') { S.mBike = el.value; render(); }
  });
  document.addEventListener('input', (ev) => {
    if (ev.target.id === 'cerca') { S.query = ev.target.value; const l = document.getElementById('list'); if (l) l.innerHTML = savedCards(); }
  });

  // Blocca lo zoom con il doppio tocco anche dove il browser ignora le impostazioni
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

  // ---- Avvio --------------------------------------------------------------------------
  try { history.replaceState({ s: 'home' }, ''); } catch (e) { /* anteprima */ }
  render();

  // Promemoria manutenzione: all'apertura, al massimo una volta al giorno per ciascun intervento in scadenza
  (function maintReminder() {
    const a = maintAlert(); if (!a) return;
    const tag = isoOf(new Date()) + '|' + a.key + '|' + a.p.id + '|' + a.st.level;
    if (load('ps.maintSeen', '') === tag) return;
    store('ps.maintSeen', tag);
    setTimeout(() => toast((a.st.level === 'over' ? '⚠ ' : '🔧 ') + a.p.what + ': ' + a.st.head), 600);
  })();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    // Quando arriva una versione nuova, ricarica una volta la pagina per mostrarla subito
    const hadSw = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSw && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
  }
})();
