/* Perfect Setting – motore di calcolo.
 * Parte dai click di serie e somma degli scarti dovuti a peso, livello,
 * terreno, gomme e sistema antiforatura. Tutto è espresso come "morbidezza":
 * + = più aperto/morbido/veloce, − = più chiuso/duro/lento.
 */
(function () {
  'use strict';
  const D = window.PS_DATA;

  const round = (v, step) => Math.round(v / step) * step;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const fix = (v, step) => (step < 1 ? Number(round(v, step).toFixed(2)) : Math.round(v));

  // Massimo scarto applicato rispetto al valore di serie
  const CAP = { fc: 6, fr: 6, sl: 6, sr: 6, sh: 4, sag: 8, fa: 1.0, fh: 5, fp: 2, shr: 4 };

  const shockAdj = (id) => (D.SHOCKS[id] && D.SHOCKS[id].adj) || D.SHOCK_ADJ;
  const forkOf = (d) => D.FORKS[d && d.fork] || D.FORKS['custom-fork'];
  const shockOf = (d) => D.SHOCKS[d && d.shock] || D.SHOCKS['custom-shock'];
  /** Nome del registro per quella sospensione (es. sui Supertrax "Est. basse velocità"). */
  function label(draft, end, key) {
    const c = end === 'fork' ? forkOf(draft) : shockOf(draft);
    return (c.lbl && c.lbl[key]) || D.ADJ[key].label;
  }
  /** Verso reale del registro rispetto alla "morbidezza" (+1 = più aperto/morbido). */
  function rawDir(draft, end, key) {
    if (key === 'air') return -1;                     // meno aria = più morbida
    if (key === 'pre') return forkOf(draft).preDir === 'out' ? 1 : -1; // vedi ADJ.pre
    return 1;
  }

  /** Click di serie della moto, con fonte e stato di verifica.
   *  status: 'ok' verificato sul documento del costruttore, 'partial' valori del
   *  modello gemello, 'none' generici non verificati, 'user' inseriti dall'utente. */
  function stockFor(draft, overrides) {
    const fork = D.FORKS[draft.fork] || D.FORKS['custom-fork'];
    const shock = D.SHOCKS[draft.shock] || D.SHOCKS['custom-shock'];
    const info = D.bikeInfo(draft.brand, draft.model, draft.year);
    const gen = info && info.gen;
    const fs = Object.assign({}, fork.stock);
    const ss = Object.assign({}, shock.stock);
    let status = 'none';
    let src = null;
    if (gen && gen.fv && gen.fork === draft.fork && gen.shock === draft.shock) {
      Object.assign(fs, gen.fv); Object.assign(ss, gen.sv);
      status = gen.partial ? 'partial' : 'ok'; src = gen.src;
    }
    const o = (overrides && overrides[stockKey(draft)]) || {};
    if (o.fork || o.shock) { Object.assign(fs, o.fork || {}); Object.assign(ss, o.shock || {}); status = 'user'; }
    return { fork: fs, shock: ss, status, src, edited: status === 'user', kg: (gen && gen.kg) || D.KG_RANGE };
  }
  const stockKey = (d) => [d.brand, d.model, d.year, d.fork, d.shock].join('|');

  /** Molla montata (forcella o mono) e classificazione rispetto a quella di serie.
   *  steps: 0 = standard, +1 = un gradino più dura (~10 kg in più di peso), −1 = più morbida. */
  function springFor(draft, end) {
    const fork = D.FORKS[draft.fork] || D.FORKS['custom-fork'];
    if (end === 'fork' && fork.adj.includes('air')) return { air: true };
    const info = D.bikeInfo(draft.brand, draft.model, draft.year);
    const gen = info && info.gen;
    const same = gen && gen.sp && gen.fork === draft.fork && gen.shock === draft.shock;
    let base = same ? gen.sp[end] : null;
    if (!base) base = end === 'fork' ? { k: 4.4, step: 0.2, ok: false } : { k: 50, step: 2, ok: false };
    const ok = base.ok && !(gen && gen.partial);
    const set = draft.springs && draft.springs[end];
    const k = set != null ? set : base.k;
    const steps = Math.round((k - base.k) / base.step);
    return { k, k0: base.k, step: base.step, steps, ok, src: same ? gen.sp.src : null, custom: set != null };
  }
  function springLabel(steps) {
    if (!steps) return 'Standard';
    const n = Math.abs(steps);
    return (steps > 0 ? 'Più dura' : 'Più morbida') + ' (' + (steps > 0 ? '+' : '−') + n + ')';
  }


  const ids = (v) => (Array.isArray(v) ? v : v ? [v] : []);

  function findOpt(stepKey, id) {
    const step = D.TERRAIN.find((s) => s.key === stepKey);
    return step && step.opts.find((o) => o.id === id);
  }

  /** Calcola il setting consigliato. */
  function compute(draft, overrides) {
    const stock = stockFor(draft, overrides);
    const fork = D.FORKS[draft.fork] || D.FORKS['custom-fork'];
    const isAir = fork.adj.includes('air');
    const fx = { fc: 0, fr: 0, fa: 0, sl: 0, sh: 0, sr: 0, sag: 0, fh: 0, fp: 0, shr: 0 };
    const why = [];
    const notes = [];
    const add = (o, reason) => {
      let any = false;
      Object.keys(o || {}).forEach((k) => { if (o[k]) { fx[k] += o[k]; any = true; } });
      if (any && reason) why.push(reason);
    };

    // Peso pilota: le molle di serie sono tarate per un intervallo (es. KTM/Sherco 75-85 kg).
    // Ogni gradino di molla più dura sposta l'intervallo di ~10 kg (tabelle dei costruttori).
    const [lo, hi] = stock.kg;
    const kg = draft.kg || lo;
    const spF = springFor(draft, 'fork'), spS = springFor(draft, 'shock');
    const out = (w) => (w < lo ? w - lo : w > hi ? w - hi : 0);
    const diff = out(kg);
    const diffF = spF.air ? diff : out(kg - 10 * spF.steps);
    const diffS = out(kg - 10 * spS.steps);
    const stF = diffF / 5, stS = diffS / 5;
    if (diffF !== 0) add(isAir ? { fa: 0.1 * stF, fr: -stF * 0.5 } : { fc: -stF, fr: -stF * 0.5 },
      'Forcella: peso ' + kg + ' kg ' + (diffF > 0 ? 'oltre' : 'sotto') + ' la fascia della molla montata');
    if (diffS !== 0) add({ sl: -stS, sr: -stS * 0.5, sh: -stS * 0.5 },
      'Mono: peso ' + kg + ' kg ' + (diffS > 0 ? 'oltre' : 'sotto') + ' la fascia della molla montata');
    const adviseSpring = (end, sp, d) => {
      if (Math.abs(d) <= 5 || sp.air) return;
      const s2 = Math.round(d / 10);
      const k2 = Number((sp.k + s2 * sp.step).toFixed(2));
      notes.push((end === 'fork' ? 'Forcella' : 'Mono') + ': per ' + kg + ' kg serve una molla ' + (s2 > 0 ? 'più dura' : 'più morbida') +
        ' (circa ' + String(k2).replace('.', ',') + ' N/mm, ' + springLabel(sp.steps + s2).toLowerCase() + ' rispetto alla serie). Le regolazioni compensano solo in parte.');
    };
    adviseSpring('fork', spF, diffF);
    adviseSpring('shock', spS, diffS);
    if (spF.air && Math.abs(diff) > 10) notes.push('Forcella ad aria: adegua la pressione al tuo peso, come indicato sopra.');
    else if ((diffF !== 0 && Math.abs(diffF) <= 5) || (diffS !== 0 && Math.abs(diffS) <= 5)) notes.push('Piccola differenza di peso: il costruttore indica di compensarla con il precarico molla (SAG).');
    if (stock.status === 'none') notes.unshift('I click di serie di questa moto/anno NON sono verificati su un manuale: inseriscili dal libretto in Moto › Valori di serie, poi ricalcola.');
    else if (stock.status === 'partial') notes.unshift('Click di serie presi da un modello o anno gemello (' + stock.src + '): confrontali con il tuo libretto.');

    // Livello
    if (draft.level === 0) add({ fc: 2, sl: 2, sh: 1 }, 'Livello amatoriale: più comfort e grip');
    if (draft.level === 2) add({ fc: -2, sl: -2, sh: -1, fr: 1, sr: 1, fp: -1 }, 'Livello agonista: più sostegno');

    // Terreno
    // Terreno: con più scelte (es. fondo misto) gli effetti si fanno in media
    D.TERRAIN.forEach((s) => {
      const opts = ids(draft[s.key]).map((id) => findOpt(s.key, id)).filter(Boolean);
      if (!opts.length) return;
      const avg = {};
      opts.forEach((o) => Object.keys(o.fx).forEach((k) => { avg[k] = (avg[k] || 0) + o.fx[k] / opts.length; }));
      add(avg, s.label + ': ' + opts.map((o) => o.name).join(' + '));
    });

    // Precarico forcella (solo forcelle con il registro): piccole differenze di peso e salti
    const hasPre = fork.adj.includes('pre');
    if (hasPre && diffF !== 0) add({ fp: diffF > 0 ? -1 : 1 }, 'Precarico forcella adeguato al peso');
    if (hasPre && draft.pace === 'salti') add({ fp: -1 }, 'Salti: più precarico in forcella');
    // Estensione alte velocità (Supertrax/TXN): segue l'estensione, più aperta su buche in serie,
    // più chiusa su sassi e radici che fanno scalciare
    const hasHsr = shockAdj(draft.shock).includes('hsr');
    if (hasHsr) {
      const gs = ids(draft.ground);
      if (draft.pace === 'bucato') add({ shr: 1 }, 'Buche in serie: estensione alte velocità più aperta (ruota a terra prima)');
      if (gs.includes('sassi') || gs.includes('radici')) add({ shr: -1 }, 'Sassi/radici: estensione alte velocità più chiusa (meno scalcio)');
    }

    // Gomme
    const t = draft.tires || {};
    const wf = t.front ? t.front.wear : 0;
    const wr = t.same ? wf : (t.rear ? t.rear.wear : 0);
    if (wf >= 2) add({ fc: wf - 1 }, 'Gomma anteriore ' + D.WEAR[wf].toLowerCase() + ': meno grip');
    if (wr >= 2) add({ sl: wr - 1 }, 'Gomma posteriore ' + D.WEAR[wr].toLowerCase() + ': meno grip');
    if (wf === 3 || wr === 3) notes.push('Una gomma è molto usata: la regolazione compensa solo in parte, valuta la sostituzione.');

    // Mescola (regola pratica, non da manuale): la mescola dura ha meno grip sul bagnato
    // e sui sassi, si compensa con compressione un po' più aperta su quella ruota.
    const cpd = (end) => { const x = end === 'rear' && t.same ? t.front : t[end]; return x && x.comp != null ? x.comp : D.compoundOf(x && x.model); };
    const cf = cpd('front'), cr = cpd('rear');
    if (cf === 3) add({ fc: 1 }, 'Mescola dura anteriore: meno grip');
    if (cr === 3) add({ sl: 1 }, 'Mescola dura posteriore: meno grip');
    const grounds = ids(draft.ground);
    const wet = grounds.some((g) => ['fango', 'radici', 'erba', 'sassi'].includes(g)) || draft.place === 'hard' || ['g1', 'g2'].includes(draft.grip);
    const fast = grounds.includes('dura') || ['cross', 'linea'].includes(draft.place) || draft.pace === 'veloce';
    if ((cf === 3 || cr === 3) && wet) notes.push('Mescola dura su fondo bagnato/sassoso/radici: poco grip, meglio una soft o extra soft.');
    if ((cf === 0 || cr === 0) && fast) notes.push('Mescola extra soft su fondo duro e veloce: si consuma in fretta e i tasselli si muovono, meglio medium o hard.');

    // Mousse / camera
    let pressure = null;
    if (draft.inner === 0) {
      const mw = draft.mousseWear || 0;
      if (mw === 0) add({ fc: 1, sl: 1 }, 'Mousse nuove: gomma rigida');
      if (mw === 3) add({ fc: -1, sl: -1 }, 'Mousse molto usate: gomma morbida');
      const feel = ['≈ 1,0', '≈ 0,9', '≈ 0,8', '≈ 0,7'][mw];
      pressure = { mousse: true, feel: feel + ' bar' };
      if (mw === 3) notes.push('Mousse molto usate: rischi di stallonare e di danneggiare il cerchio, valuta la sostituzione.');
    } else {
      pressure = tirePressure(draft, diff);
      if (pressure.limited) notes.push('Con camera d’aria normale non scendere oltre: rischi di pizzicarla. Con la camera rinforzata puoi andare più basso.');
    }

    // Applica gli scarti ai valori di serie
    Object.keys(CAP).forEach((k) => { fx[k] = clamp(fx[k], -CAP[k], CAP[k]); });
    const val = { fork: {}, shock: {} };
    const A = D.ADJ;
    const setv = (end, key, delta) => {
      const meta = A[key];
      val[end][key] = fix(clamp(stock[end][key] + delta, meta.min, meta.max), meta.step);
    };
    setv('fork', 'comp', fx.fc);
    setv('fork', 'reb', fx.fr);
    if (isAir) setv('fork', 'air', fx.fa); // più peso = più aria
    setv('fork', 'height', round(fx.fh, 1));
    if (hasPre) {
      setv('fork', 'pre', round(fx.fp, 1) * rawDir(draft, 'fork', 'pre'));
      if (val.fork.pre !== stock.fork.pre) notes.push('Precarico forcella: ' + fork.preNote + '. Fai lo stesso su entrambi gli steli.');
    }
    if (val.fork.height !== 0) {
      notes.push('Sfilamento forcella ' + (val.fork.height > 0 ? '+' : '') + val.fork.height + ' mm rispetto alla posizione di serie' +
        (D.FH_NOTE[draft.brand] ? ' (' + D.FH_NOTE[draft.brand] + ')' : '') +
        ': stringi le viti delle piastre alla coppia del libretto e controlla che a forcella tutta compressa la ruota non tocchi il parafango.');
    }
    const sAdj = shockAdj(draft.shock);
    setv('shock', 'lsc', fx.sl);
    if (sAdj.includes('hscc')) setv('shock', 'hscc', round(fx.sh, 1)); // registro a click (es. ZF)
    else setv('shock', 'hsc', round(fx.sh, 1) * 0.25);               // registro a giri
    setv('shock', 'reb', fx.sr);
    if (sAdj.includes('hsr')) setv('shock', 'hsr', round(fx.sr / 2 + fx.shr, 1)); // registro TXN
    setv('shock', 'sag', round(fx.sag, 1));

    if (val.shock.sag !== stock.shock.sag || diff !== 0) {
      notes.push('Regola il precarico della molla del mono fino a ottenere un SAG in sella di ' + val.shock.sag + ' mm.');
    }

    return { values: val, stock, isAir, why, notes, pressure, springs: { fork: spF, shock: spS } };
  }

  /** Pressione gomme consigliata (solo con camera d'aria). */
  function tirePressure(draft, diff) {
    const base = { motorally: [1.0, 0.95], linea: [0.95, 0.85], cross: [0.95, 0.9], pistaenduro: [0.95, 0.9], fettucciato: [0.9, 0.85], bosco: [0.9, 0.8], hard: [0.7, 0.6], dune: [1.0, 0.9] };
    const g = { fresato: 0, canali: 0, fango: -0.05, sassi: -0.05, radici: -0.1, erba: -0.05, dura: 0.05, sabbia: 0 };
    let [f, r] = base[draft.place] || [0.9, 0.8];
    const gs = ids(draft.ground);
    const gripOpt = findOpt('grip', draft.grip);
    const gd = (gs.length ? gs.reduce((a, x) => a + (g[x] || 0), 0) / gs.length : 0) + ((gripOpt && gripOpt.press) || 0);
    f += gd; r += gd;
    const w = Math.max(-0.1, Math.min(0.1, (diff / 10) * 0.05));
    f += w; r += w;
    const reinforced = draft.inner === 2;
    const minF = reinforced ? 0.6 : 0.8;
    const minR = reinforced ? 0.5 : 0.75;
    const limited = !reinforced && (f < minF || r < minR);
    f = Math.max(minF, f); r = Math.max(minR, r);
    const q = (v) => Number((Math.round(v * 20) / 20).toFixed(2));
    return { mousse: false, front: q(f), rear: q(r), limited };
  }

  /** Quanto cambiare per Poco (0) / Un po' (1) / Tanto (2). */
  function amountN(key, base, amount) {
    const a = Math.max(0, Math.min(2, amount || 0));
    if (key === 'hsc') return [1, 2, 3][a];          // quarti di giro
    if (key === 'sag') return [2, 4, 6][a];          // mm
    if (key === 'air') return [1, 2, 3][a];          // decimi di bar
    if (key === 'pre') return [1, 1, 2][a];          // giri interi
    const b = Math.max(2, base);
    return [1, b, b + 2][a];                         // click (o mm di sfilamento)
  }

  /** Regolatore realmente usato: quello della sensazione se la sospensione ce l'ha, altrimenti la riserva. */
  function symptomKey(values, symptom, draft) {
    const [, end, key0, , , alt] = symptom;
    let key = key0;
    const avail = (k) => values[end][k] !== undefined && (!draft || (end === 'fork' ? forkOf(draft).adj : shockAdj(draft.shock)).includes(k));
    if (!avail(key) && alt) key = alt;
    // registro alte velocità a click (ZF, WP 8950) invece che a giri
    if (end === 'shock' && key === 'hsc' && values.shock.hsc === undefined && values.shock.hscc !== undefined) key = 'hscc';
    return key;
  }

  /** Correzione da sensazione: restituisce i nuovi valori e la modifica fatta.
   *  amount: 0 poco, 1 un po', 2 tanto. draft: moto/sospensioni del setting (per i registri extra). */
  function correct(values, symptom, amount, draft) {
    const [, end, , dir, base] = symptom;
    const key = symptomKey(values, symptom, draft);
    const meta = D.ADJ[key];
    const n = amountN(key, base, amount);
    const stepDelta = key === 'hsc' ? n * 0.25 : key === 'air' ? n * 0.1 : n;
    const rd = dir * rawDir(draft, end, key);
    const from = values[end][key] !== undefined ? values[end][key] : 0; // sfilamento assente nei setting vecchi = posizione di serie
    const to = fix(clamp(from + rd * stepDelta, meta.min, meta.max), meta.step);
    const next = JSON.parse(JSON.stringify(values));
    next[end][key] = to;
    return { values: next, change: { end, key, dir: rd, soft: dir, n, from, to, atLimit: to === from } };
  }

  window.PS_ENGINE = { compute, correct, stockFor, stockKey, shockAdj, springFor, springLabel, label };
})();
