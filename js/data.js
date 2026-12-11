/* Perfect Setting – database.
 * I valori di serie dei modelli/anni in G sono presi dai documenti dei costruttori
 * (fonte in SRC). Gli altri sono GENERICI e l'app li segnala come "non verificati":
 * l'utente li corregge da Moto › "Valori di serie" con il libretto della moto.
 *
 * Convenzione click: si contano da TUTTO CHIUSO (senso orario) verso l'aperto.
 * Numero più alto = più aperto = più morbido / più veloce.
 */
(function () {
  'use strict';

  // ---- Regolatori -----------------------------------------------------------
  // step: incremento minimo; unit: etichetta; min/max: limiti fisici.
  const ADJ = {
    comp:  { label: 'Compressione',          unit: 'click', step: 1,    min: 0,   max: 30 },
    reb:   { label: 'Estensione',            unit: 'click', step: 1,    min: 0,   max: 30 },
    air:   { label: 'Pressione aria',        unit: 'bar',   step: 0.1,  min: 7,   max: 12 },
    lsc:   { label: 'Comp. basse velocità',  unit: 'click', step: 1,    min: 0,   max: 30 },
    hsc:   { label: 'Comp. alte velocità',   unit: 'giri',  step: 0.25, min: 0,   max: 3 },
    hscc:  { label: 'Comp. alte velocità',   unit: 'click', step: 1,    min: 0,   max: 40 }, // WP Trax/XACT PRO 7750: standard 30 click
    sag:   { label: 'SAG in sella',          unit: 'mm',    step: 1,    min: 90,  max: 120 },
    // Sfilamento degli steli sopra la piastra superiore, in mm RISPETTO ALLA POSIZIONE DI SERIE
    // (+ = steli più sfilati: anteriore più basso, sterzo più rapido; − = più stabilità)
    height: { label: 'Sfilamento forcella',  unit: 'mm',    step: 1,    min: -5,  max: 10, rel: true },
    // Precarico molla forcella (registro sul tappo). Il verso di conteggio dipende dalla forcella:
    // preDir 'add' = giri aggiunti da tutto svitato (numero alto = più duro, es. WP XPLOR);
    // preDir 'out' = giri svitati da tutto avvitato (numero alto = più morbido, es. Sachs ZF SHC).
    pre:    { label: 'Precarico molla', unit: 'giri', step: 1, min: 0, max: 15 },
    // Estensione alte velocità (WP Supertrax: registro TXN). Sui mono con questo registro
    // "reb" diventa l'estensione basse velocità.
    hsr:    { label: 'Est. alte velocità', unit: 'click', step: 1, min: 0, max: 30 }
  };

  // ---- Forcelle ---------------------------------------------------------------
  // "stock" = valori generici usati SOLO quando il modello/anno non è verificato.
  // maker = marca del componente (per raggruppare la lista); note = descrizione breve
  const fk = (maker, name, adj, stock, note, x) => Object.assign({ maker, name, adj, stock, note }, x || {});
  // Forcelle con registro del precarico molla
  const PRE_ADD = { preDir: 'add', preNote: 'giri contati da tutto svitato (senso antiorario), poi avvita: più giri = più precarico' };
  const PRE_OUT = { preDir: 'out', preNote: 'giri contati da tutto avvitato (senso orario), poi svita: più giri = meno precarico' };
  const FORKS = {
    // WP – di serie
    'wp-xact-48-cc': fk('WP', 'WP XACT 48 a molla (closed cartridge)', ['comp', 'reb'], { comp: 15, reb: 17 }, 'Di serie KTM/Husqvarna enduro dal 2024'),
    'wp-xplor-48':   fk('WP', 'WP XPLOR 48 (open cartridge)', ['comp', 'reb', 'pre'], { comp: 15, reb: 15, pre: 0 }, 'Di serie GasGas EC e KTM/Husqvarna enduro fino al 2023 · con precarico a mano', PRE_ADD),
    'wp-xact-48':    fk('WP', 'WP XACT 48 AER ad aria', ['comp', 'reb', 'air'], { comp: 12, reb: 12, air: 10.4 }, 'Di serie sulle cross KTM/Husqvarna/GasGas'),
    // WP Pro Components
    'wp-xact-pro-7548':  fk('WP', 'WP XACT PRO 7548 Cone Valve (molla)', ['comp', 'reb', 'pre'], { comp: 12, reb: 12, pre: 0 }, 'Pro Components, cross/enduro · con precarico', PRE_ADD),
    'wp-xplor-pro-7548': fk('WP', 'WP XPLOR PRO 7548 Cone Valve (molla)', ['comp', 'reb', 'pre'], { comp: 12, reb: 12, pre: 0 }, 'Pro Components enduro · con precarico', PRE_ADD),
    'wp-xact-pro-7448':  fk('WP', 'WP XACT PRO 7448 Cone Valve AER (aria)', ['comp', 'reb', 'air'], { comp: 12, reb: 12, air: 10.4 }, 'Pro Components cross'),
    'wp-xplor-pro-6500': fk('WP', 'WP XPLOR PRO 6500 Cartridge', ['comp', 'reb'], { comp: 15, reb: 15 }, 'Kit cartuccia chiusa per XPLOR'),
    // Dal Soggio
    'ds-sphere':  fk('Dal Soggio', 'Dal Soggio Sphere (cartuccia idraulica)', ['comp', 'reb'], { comp: 12, reb: 12 }, 'Kit cartuccia chiusa'),
    'ds-xp-one':  fk('Dal Soggio', 'Dal Soggio XP-One (kit per XPLOR)', ['comp', 'reb'], { comp: 12, reb: 12 }, 'Kit per forcelle WP XPLOR'),
    'ds-fsr48':   fk('Dal Soggio', 'Dal Soggio FSR-48 (forcella completa)', ['comp', 'reb'], { comp: 12, reb: 12 }, 'Forcella completa'),
    // KYB
    'kyb-48':      fk('KYB', 'KYB 48 a molla', ['comp', 'reb'], { comp: 12, reb: 12 }, 'Di serie Beta Race, Sherco, TM, Fantic'),
    'kyb-48-sss':  fk('KYB', 'KYB 48 SSS', ['comp', 'reb'], { comp: 12, reb: 12 }, 'Di serie Yamaha e Fantic'),
    'kyb-a-kit':   fk('KYB', 'KYB A-Kit 48', ['comp', 'reb'], { comp: 12, reb: 12 }, 'Kit da gara'),
    // Showa
    'showa-49':      fk('Showa', 'Showa 49 a molla', ['comp', 'reb'], { comp: 10, reb: 10 }, 'Di serie Honda e Kawasaki'),
    'showa-a-kit':   fk('Showa', 'Showa A-Kit 49', ['comp', 'reb'], { comp: 10, reb: 10 }, 'Kit da gara'),
    'showa-sff-air': fk('Showa', 'Showa SFF-Air TAC (aria)', ['comp', 'reb', 'air'], { comp: 10, reb: 10, air: 11 }, 'Forcella ad aria (Honda/Kawasaki 2015-2016)'),
    // Sachs ZF
    'zf-48':     fk('Sachs ZF', 'Sachs ZF 48', ['comp', 'reb'], { comp: 10, reb: 10 }, 'Di serie Beta RR 2023-24'),
    'zf-48-shc': fk('Sachs ZF', 'Sachs ZF 48 SHC', ['comp', 'reb', 'pre'], { comp: 11, reb: 11, pre: 7 }, 'Di serie Beta RR X-Pro dal 2025 · con precarico', PRE_OUT),
    // Öhlins
    'ohlins-ttx':     fk('Öhlins', 'Öhlins RXF 48 (molla)', ['comp', 'reb', 'pre'], { comp: 10, reb: 10, pre: 0 }, 'Forcella completa · con precarico', PRE_ADD),
    'ohlins-rxf-air': fk('Öhlins', 'Öhlins RXF 48 Air', ['comp', 'reb', 'air'], { comp: 10, reb: 10, air: 10 }, 'Forcella completa ad aria'),
    // Altri
    'andreani-mhs': fk('Andreani', 'Andreani cartuccia MHS', ['comp', 'reb'], { comp: 12, reb: 12 }, 'Kit cartuccia per WP/KYB/Showa'),
    'marzocchi-48': fk('Marzocchi', 'Marzocchi 48', ['comp', 'reb'], { comp: 12, reb: 12 }, ''),
    'custom-fork':  fk('Altro', 'Altra / revisionata', ['comp', 'reb'], { comp: 12, reb: 12 }, 'Qualsiasi forcella non in elenco')
  };

  // Tutte le forcelle hanno anche lo sfilamento (0 = posizione di serie)
  Object.keys(FORKS).forEach((k) => { FORKS[k].adj = FORKS[k].adj.concat('height'); FORKS[k].stock.height = 0; });
  const FH_NOTE = {
    KTM: 'posizione di serie KTM: 2ª scanalatura (dall’alto) a filo della piastra superiore',
    Husqvarna: 'posizione di serie: vedi libretto (sui modelli KTM-gruppo è la 2ª scanalatura a filo della piastra)',
    GasGas: 'posizione di serie: vedi libretto (sui modelli KTM-gruppo è la 2ª scanalatura a filo della piastra)'
  };

  // ---- Mono -----------------------------------------------------------------
  const SHOCK_ADJ = ['lsc', 'hsc', 'reb', 'sag'];
  const sk = (maker, name, stock, note, adj, x) => Object.assign(adj ? { maker, name, stock, note, adj } : { maker, name, stock, note }, x || {});
  // WP Supertrax: estensione divisa in basse velocità (reb) e alte velocità (hsr = registro TXN)
  const ST = { lbl: { reb: 'Est. basse velocità', hsr: 'Est. alte velocità (TXN)' } };
  const SUPERTRAX = ['lsc', 'hsc', 'reb', 'hsr', 'sag'];
  const SUPERTRAX_C = ['lsc', 'hscc', 'reb', 'hsr', 'sag']; // alte velocità compressione a click
  const SHOCKS = {
    // WP – di serie
    'wp-xplor-pds':  sk('WP', 'WP XPLOR PDS', { lsc: 15, hsc: 2, reb: 15, sag: 110 }, 'Di serie KTM EXC (senza leveraggio)'),
    'wp-xact-link':  sk('WP', 'WP XACT (leveraggio)', { lsc: 15, hsc: 1.5, reb: 15, sag: 105 }, 'Di serie Husqvarna, GasGas, KTM SX'),
    // WP Pro Components Supertrax: 4 registri idraulici (comp. basse/alte, est. basse/alte = TXN).
    // XACT PRO 8950: valori "Standard" dal manuale WP (comp. basse 15, alte 15 click, est. basse 25, TXN 10).
    'wp-xact-pro-8950':  sk('WP', 'WP XACT PRO 8950 Supertrax (leveraggio)', { lsc: 15, hscc: 15, reb: 25, hsr: 10, sag: 105 }, 'Pro Components · 4 registri: comp. e est. alte/basse (TXN)', SUPERTRAX_C, ST),
    'wp-xplor-pro-8950': sk('WP', 'WP XPLOR PRO 8950 Supertrax (enduro)', { lsc: 15, hsc: 2, reb: 15, hsr: 10, sag: 105 }, 'Pro Components enduro · 4 registri con TXN', SUPERTRAX, ST),
    'wp-xplor-pro-8946': sk('WP', 'WP XPLOR PRO 8946 Supertrax (PDS enduro)', { lsc: 15, hsc: 2, reb: 15, hsr: 10, sag: 110 }, 'Pro Components per KTM EXC · 4 registri con TXN', SUPERTRAX, ST),
    // XACT PRO 7750 Trax (leveraggio): comp. basse e alte con registri SEPARATI, entrambi a click,
    // estensione, precarico. La funzione Trax non è regolabile da fuori (niente TXN).
    // Valori standard dal manuale WP Trax link (comp. basse 15, comp. alte 30, est. 25 click; precarico 8 mm).
    // Chiave 'wp-trax' mantenuta per non perdere i setting già salvati.
    'wp-trax':           sk('WP', 'WP XACT PRO 7750 Trax (leveraggio)', { lsc: 15, hscc: 30, reb: 25, sag: 105 }, 'Pro Components · comp. alte/basse separate a click, Trax non regolabile', ['lsc', 'hscc', 'reb', 'sag']),
    // KYB / Showa
    'kyb':                sk('KYB', 'KYB', { lsc: 12, hsc: 1.5, reb: 12, sag: 103 }, 'Di serie Beta Race, Sherco, Yamaha, Fantic'),
    'kyb-a-kit-shock':    sk('KYB', 'KYB A-Kit', { lsc: 12, hsc: 1.5, reb: 12, sag: 103 }, 'Kit da gara'),
    'showa':              sk('Showa', 'Showa', { lsc: 12, hsc: 1.75, reb: 10, sag: 104 }, 'Di serie Honda e Kawasaki'),
    'showa-a-kit-shock':  sk('Showa', 'Showa A-Kit', { lsc: 12, hsc: 1.75, reb: 10, sag: 104 }, 'Kit da gara'),
    // Altri
    'zf':            sk('Sachs ZF', 'Sachs ZF 46', { lsc: 21, hscc: 19, reb: 17, sag: 105 }, 'Di serie Beta RR', ['lsc', 'hscc', 'reb', 'sag']),
    'ohlins-ttx-s':  sk('Öhlins', 'Öhlins TTX 44', { lsc: 12, hsc: 2, reb: 12, sag: 105 }, 'Mono completo'),
    'reiger':        sk('Reiger', 'Reiger (enduro/rally)', { lsc: 12, hsc: 2, reb: 12, sag: 105 }, 'Mono completo'),
    'tm':            sk('TM', 'TM', { lsc: 12, hsc: 1.5, reb: 12, sag: 105 }, 'Di serie TM'),
    'custom-shock':  sk('Altro', 'Altro / revisionato', { lsc: 12, hsc: 2, reb: 12, sag: 105 }, 'Qualsiasi mono non in elenco')
  };
  const MAKERS = ['WP', 'Dal Soggio', 'KYB', 'Showa', 'Sachs ZF', 'Öhlins', 'Andreani', 'Reiger', 'TM', 'Marzocchi', 'Altro'];

  // ---- Valori di serie VERIFICATI sui documenti dei costruttori ----------------
  // years: anni modello coperti; fork/shock: sospensioni montate in quegli anni;
  // fv/sv: click di serie ("Standard"/"Factory"); kg: peso pilota per cui sono
  // tarate le molle; partial: stessi valori del modello gemello, da confermare.
  const SRC = {
    ktmExc: 'Manuale d’uso KTM 2025 (250/300 EXC, 350 EXC-F) – valori "Standard"',
    ktmSxf: 'Manuale d’uso KTM 450 SX-F 2025 – valori "Standard"',
    betaZf2324: 'Beta – Sachs ZF Suspension Set Up 2023-24 (Standard Edition, factory)',
    betaZf25: 'Beta – Sachs ZF settings list 2025 (RR X-Pro, factory)',
    betaKyb25: 'Beta – KYB settings list 2025 (factory)',
    shercoSef24: 'Manuale d’uso Sherco 250-300 SEF 2024 (KYB Factory) – valori "Standard"'
  };
  const G = {
    ktmExc: { years: [2024, 2025], fork: 'wp-xact-48-cc', shock: 'wp-xplor-pds', fv: { comp: 15, reb: 17 }, sv: { lsc: 15, hsc: 2, reb: 15, sag: 110 }, kg: [75, 85], src: SRC.ktmExc },
    ktmSxf: { years: [2025, 2025], fork: 'wp-xact-48', shock: 'wp-xact-link', fv: { comp: 12, reb: 12, air: 10.4 }, sv: { lsc: 15, hsc: 1.5, reb: 15, sag: 105 }, kg: [75, 85], src: SRC.ktmSxf },
    betaZf2324: { years: [2023, 2024], fork: 'zf-48', shock: 'zf', fv: { comp: 10, reb: 10 }, sv: { lsc: 21, hscc: 19, reb: 17, sag: 107 }, src: SRC.betaZf2324 },
    betaZf25: { years: [2025, 2025], fork: 'zf-48-shc', shock: 'zf', fv: { comp: 11, reb: 11, pre: 7 }, sv: { lsc: 21, hscc: 19, reb: 17, sag: 103 }, src: SRC.betaZf25 },
    betaRace25: { years: [2025, 2025], fork: 'kyb-48', shock: 'kyb', fv: { comp: 14, reb: 14 }, sv: { lsc: 13, hsc: 1.5, reb: 13, sag: 103 }, src: SRC.betaKyb25 },
    betaRx300: { years: [2025, 2025], fork: 'kyb-48', shock: 'kyb', fv: { comp: 12, reb: 11 }, sv: { lsc: 14, hsc: 1.5, reb: 14, sag: 103 }, src: SRC.betaKyb25 },
    betaRx450: { years: [2025, 2025], fork: 'kyb-48', shock: 'kyb', fv: { comp: 10, reb: 14 }, sv: { lsc: 12, hsc: 1.5, reb: 12, sag: 103 }, src: SRC.betaKyb25 },
    shercoSef24: { years: [2024, 2024], fork: 'kyb-48', shock: 'kyb', fv: { comp: 12, reb: 12 }, sv: { lsc: 14, hsc: 1.5, reb: 13, sag: 98 }, kg: [75, 85], src: SRC.shercoSef24 },
    // Solo montaggio sospensioni confermato (schede ufficiali), click NON verificati:
    husq24: { years: [2024, 2027], fork: 'wp-xact-48-cc', shock: 'wp-xact-link' },
    ktmSxfFe27: { years: [2027, 2027], fork: 'wp-xact-48-cc', shock: 'wp-xact-link' },
    gasgasEc24: { years: [2024, 2026], fork: 'wp-xplor-48', shock: 'wp-xact-link' }
  };
  const twin = (g) => Object.assign({}, g, { partial: true });
  // ---- Molle di serie (K in N/mm) ------------------------------------------------
  // f/s = forcella/mono: k = rigidezza di serie, step = differenza tra una molla e la successiva
  // (nei manuali ogni gradino corrisponde a una fascia di ~10 kg di peso pilota), ok = dato dal costruttore.
  // Le molle Beta sono indicate in kg/mm dal costruttore e qui convertite in N/mm (× 9,81).
  const SP = (fk, fstep, sk, sstep, src, okF, okS) => ({
    fork: fk == null ? null : { k: fk, step: fstep, ok: okF !== false },
    shock: { k: sk, step: sstep, ok: okS !== false }, src });
  const W = (g, sp) => Object.assign({}, g, { sp });
  const SPS = {
    ktmExc2t: SP(4.4, 0.2, 69, 3, 'Manuale KTM 2025: mono 66/69/72 N/mm per 65-75/75-85/85-95 kg (forcella: valore non dal manuale)', false, true),
    ktmExc4t: SP(4.6, 0.2, 72, 3, 'Manuale KTM 350 EXC-F 2025: forcella 4,4/4,6/4,8 e mono 69/72/75 N/mm per 65-75/75-85/85-95 kg'),
    ktmSxf: SP(null, 0, 45, 3, 'Manuale KTM 450 SX-F 2025: mono 42/45/48 N/mm per 65-75/75-85/85-95 kg (forcella ad aria)'),
    beta2t2324: SP(4.1, 0.2, 51, 2, 'Beta 2023-24 Standard: forcella 0,42 kg/mm, mono 5,2 kg/mm'),
    beta4t2324: SP(4.7, 0.2, 53, 2, 'Beta 2023-24 4T: forcella 0,48 kg/mm, mono 5,4 kg/mm'),
    beta2t25: SP(8.2, 0.4, 51, 2, 'Beta 2025 RR X-Pro 2T: forcella monomolla 0,84 kg/mm, mono 5,2 kg/mm'),
    beta4t25: SP(9.4, 0.4, 53, 2, 'Beta 2025 RR X-Pro 4T: forcella monomolla 0,96 kg/mm, mono 5,4 kg/mm'),
    betaRace25: SP(4.4, 0.2, 52, 2, 'Beta 2025 RR Race (KYB): forcella 0,45 kg/mm, mono 5,3 kg/mm'),
    betaRx300: SP(4.3, 0.2, 52, 2, 'Beta 2025 RX 300: forcella 0,44 kg/mm, mono 5,3 kg/mm'),
    betaRx450: SP(4.9, 0.2, 54, 2, 'Beta 2025 RX 450: forcella 0,50 kg/mm, mono 5,5 kg/mm'),
    shercoSef24: SP(4.2, 0.2, 48, 2, 'Manuale Sherco SEF 2024: forcella 4,0/4,2/4,4 e mono 46/48/50 N/mm per 65-75/75-85/85-95 kg')
  };
  // Stessa piattaforma negli anni successivi (costruttore: cambiano solo le grafiche)
  const sameAs = (g, years, note) => Object.assign({}, g, { years, partial: true, src: g.src + ' – ' + note });
  const exc2627 = sameAs(G.ktmExc, [2026, 2027], 'gamma 2026-2027 con stessa ciclistica e sospensioni');
  const sxf2627 = sameAs(G.ktmSxf, [2026, 2027], 'stessa forcella XACT ad aria nel 2026-2027');

  // ---- Marche e modelli -------------------------------------------------------
  // color: colore principale dell'app quando è selezionata la marca.
  // m(nome, forcella, mono, tipo, generazioni verificate)
  const m = (name, fork, shock, type, gens) => ({ name, fork, shock, type, gens: gens || [] });
  const BRANDS = {
    KTM: { color: '#FF7A1A', models: [
      m('300 EXC', 'wp-xplor-48', 'wp-xplor-pds', 'enduro', [W(G.ktmExc, SPS.ktmExc2t), W(exc2627, SPS.ktmExc2t)]), m('250 EXC', 'wp-xplor-48', 'wp-xplor-pds', 'enduro', [W(G.ktmExc, SPS.ktmExc2t), W(exc2627, SPS.ktmExc2t)]),
      m('350 EXC-F', 'wp-xplor-48', 'wp-xplor-pds', 'enduro', [W(G.ktmExc, SPS.ktmExc4t), W(exc2627, SPS.ktmExc4t)]), m('250 EXC-F', 'wp-xplor-48', 'wp-xplor-pds', 'enduro', [W(twin(G.ktmExc), SPS.ktmExc4t), W(exc2627, SPS.ktmExc4t)]),
      m('450 EXC-F', 'wp-xplor-48', 'wp-xplor-pds', 'enduro', [W(twin(G.ktmExc), SPS.ktmExc4t), W(exc2627, SPS.ktmExc4t)]), m('500 EXC-F', 'wp-xplor-48', 'wp-xplor-pds', 'enduro', [W(twin(G.ktmExc), SPS.ktmExc4t), W(exc2627, SPS.ktmExc4t)]),
      m('450 SX-F', 'wp-xact-48', 'wp-xact-link', 'cross', [W(G.ktmSxf, SPS.ktmSxf), W(sxf2627, SPS.ktmSxf)]), m('450 SX-F Factory Ed.', 'wp-xact-48', 'wp-xact-link', 'cross', [G.ktmSxfFe27]),
      m('250 SX-F', 'wp-xact-48', 'wp-xact-link', 'cross', [W(twin(G.ktmSxf), SPS.ktmSxf), W(sxf2627, SPS.ktmSxf)]), m('125 SX', 'wp-xact-48', 'wp-xact-link', 'cross') ] },
    Husqvarna: { color: '#5AA9FF', models: [
      m('TE 300', 'wp-xplor-48', 'wp-xact-link', 'enduro', [G.husq24]), m('TE 250', 'wp-xplor-48', 'wp-xact-link', 'enduro', [G.husq24]),
      m('FE 250', 'wp-xplor-48', 'wp-xact-link', 'enduro', [G.husq24]), m('FE 350', 'wp-xplor-48', 'wp-xact-link', 'enduro', [G.husq24]),
      m('FE 450', 'wp-xplor-48', 'wp-xact-link', 'enduro', [G.husq24]), m('TC 125', 'wp-xact-48', 'wp-xact-link', 'cross'),
      m('FC 250', 'wp-xact-48', 'wp-xact-link', 'cross'), m('FC 450', 'wp-xact-48', 'wp-xact-link', 'cross') ] },
    GasGas: { color: '#FF4D4D', models: [
      m('EC 300', 'wp-xplor-48', 'wp-xact-link', 'enduro', [G.gasgasEc24]), m('EC 250F', 'wp-xplor-48', 'wp-xact-link', 'enduro', [G.gasgasEc24]),
      m('EC 350F', 'wp-xplor-48', 'wp-xact-link', 'enduro', [G.gasgasEc24]), m('MC 250F', 'wp-xact-48', 'wp-xact-link', 'cross'),
      m('MC 450F', 'wp-xact-48', 'wp-xact-link', 'cross') ] },
    Beta: { color: '#FF6B5E', models: [
      m('RR 300', 'zf-48', 'zf', 'enduro', [W(G.betaZf25, SPS.beta2t25), W(G.betaZf2324, SPS.beta2t2324)]), m('RR 250', 'zf-48', 'zf', 'enduro', [W(G.betaZf25, SPS.beta2t25), W(G.betaZf2324, SPS.beta2t2324)]),
      m('RR 350', 'zf-48', 'zf', 'enduro', [W(G.betaZf25, SPS.beta4t25), W(G.betaZf2324, SPS.beta4t2324)]), m('RR 390', 'zf-48', 'zf', 'enduro', [W(G.betaZf25, SPS.beta4t25), W(G.betaZf2324, SPS.beta4t2324)]),
      m('RR 430', 'zf-48', 'zf', 'enduro', [W(G.betaZf25, SPS.beta4t25), W(G.betaZf2324, SPS.beta4t2324)]), m('RR 480', 'zf-48', 'zf', 'enduro', [W(G.betaZf25, SPS.beta4t25), W(G.betaZf2324, SPS.beta4t2324)]),
      m('RR 300 Race', 'kyb-48', 'kyb', 'enduro', [W(G.betaRace25, SPS.betaRace25)]), m('RX 300', 'kyb-48', 'kyb', 'cross', [W(G.betaRx300, SPS.betaRx300)]),
      m('RX 450', 'kyb-48', 'kyb', 'cross', [W(G.betaRx450, SPS.betaRx450)]) ] },
    Sherco: { color: '#4F9BFF', models: [
      m('300 SEF Factory', 'kyb-48', 'kyb', 'enduro', [W(G.shercoSef24, SPS.shercoSef24)]), m('250 SEF Factory', 'kyb-48', 'kyb', 'enduro', [W(G.shercoSef24, SPS.shercoSef24)]),
      m('300 SE Factory', 'kyb-48', 'kyb', 'enduro'), m('250 SE Factory', 'kyb-48', 'kyb', 'enduro'), m('450 SEF Factory', 'kyb-48', 'kyb', 'enduro') ] },
    TM: { color: '#33B8FF', models: [
      m('EN 300', 'kyb-48', 'tm', 'enduro'), m('EN 250 Fi', 'kyb-48', 'tm', 'enduro'),
      m('MX 250', 'kyb-48', 'tm', 'cross'), m('MX 450 Fi', 'kyb-48', 'tm', 'cross') ] },
    Honda: { color: '#FF3B3B', models: [
      m('CRF 450RX', 'showa-49', 'showa', 'enduro'), m('CRF 250RX', 'showa-49', 'showa', 'enduro'),
      m('CRF 450R', 'showa-49', 'showa', 'cross'), m('CRF 250R', 'showa-49', 'showa', 'cross') ] },
    Yamaha: { color: '#5B8CFF', models: [
      m('YZ 250FX', 'kyb-48-sss', 'kyb', 'enduro'), m('YZ 450FX', 'kyb-48-sss', 'kyb', 'enduro'),
      m('WR 250F', 'kyb-48-sss', 'kyb', 'enduro'), m('YZ 250F', 'kyb-48-sss', 'kyb', 'cross'), m('YZ 450F', 'kyb-48-sss', 'kyb', 'cross') ] },
    Kawasaki: { color: '#6CD04A', models: [
      m('KX 450X', 'showa-49', 'showa', 'enduro'), m('KX 250X', 'showa-49', 'showa', 'enduro'),
      m('KX 450', 'showa-49', 'showa', 'cross'), m('KX 250', 'showa-49', 'showa', 'cross') ] },
    Fantic: { color: '#E9EEF5', models: [
      m('XE 300', 'kyb-48-sss', 'kyb', 'enduro'), m('XEF 250', 'kyb-48-sss', 'kyb', 'enduro'),
      m('XEF 450', 'kyb-48-sss', 'kyb', 'enduro'), m('XX 250', 'kyb-48-sss', 'kyb', 'cross') ] }
  };

  /** Modello e generazione (anni) che corrispondono alla scelta. */
  function bikeInfo(brand, model, year) {
    const B = BRANDS[brand];
    if (!B) return null;
    const mdl = B.models.find((x) => x.name === model);
    // Modello non in elenco (es. appena uscito): sospensioni da scegliere, valori dal libretto
    if (!mdl) return { model: { name: model || 'Altro modello', fork: 'custom-fork', shock: 'custom-shock', gens: [], custom: true }, gen: null, fork: 'custom-fork', shock: 'custom-shock' };
    const gen = mdl.gens.find((g) => year >= g.years[0] && year <= g.years[1]) || null;
    return { model: mdl, gen, fork: (gen && gen.fork) || mdl.fork, shock: (gen && gen.shock) || mdl.shock };
  }

  const YEARS = [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];

  const TIRES = [
    'Michelin Enduro Medium', 'Michelin Enduro Xtrem', 'Michelin StarCross 6 Medium Soft',
    'Metzeler 6 Days Extreme', 'Metzeler MC360 Mid Soft', 'Pirelli Scorpion MX32 Mid Soft',
    'Pirelli Scorpion XC Mid Hard', 'Pirelli Scorpion XC Mid Soft', 'Dunlop Geomax EN91', 'Dunlop Geomax MX34',
    'Mitas Terra Force-EF Super Light', 'Mitas Terra Force-EH (hard enduro)', 'Maxxis Maxxcross EN',
    'Michelin Enduro Hard', 'Metzeler 6 Days Extreme Soft', 'Altro'
  ];
  const WEAR = ['Nuova', 'Semi nuova', 'Usata', 'Molto usata'];
  // Mescole: dalla più morbida alla più dura
  const COMPOUNDS = ['Extra soft', 'Soft', 'Medium', 'Hard'];
  /** Mescola dedotta dal nome del pneumatico (l'utente può cambiarla). */
  function compoundOf(name) {
    const n = (name || '').toLowerCase();
    if (/xtrem|extreme|super ?soft|hard enduro|gummy/.test(n)) return 0;
    if (/mid ?hard|\bhard\b/.test(n)) return 3;
    if (/soft/.test(n)) return 1;
    return 2;
  }
  const INNER = ['Mousse', 'Camera d’aria', 'Camera rinforzata'];
  const LEVELS = [
    ['Amatoriale', 'Giro con gli amici, ritmo tranquillo'],
    ['Esperto', 'Ritmo sostenuto, qualche gara'],
    ['Agonista', 'Gare, spinge al limite']
  ];

  // ---- Percorso grafico del terreno ------------------------------------------------
  // d = path SVG (viewBox 48x48) dell'icona.
  // fx = effetti sulle regolazioni, in click "di morbidezza":
  //   fc forc. compressione, fr forc. estensione, fa aria (bar),
  //   sl mono basse vel., sh mono alte vel. (quarti di giro), sr mono estensione, sag (mm)
  //   + = più aperto / più morbido / più veloce;  − = più chiuso / più duro / più lento
  // Icona aderenza: tacche piene fino al livello scelto
  function bars(k) {
    return [8, 16, 24, 32, 40].map((x, i) => 'M' + x + ' 42V' + (i < k ? 34 - i * 6 : 40)).join('') + 'M4 42h40';
  }
  // Icona velocità: contachilometri con lancetta (angolo dal centro, gradi)
  function gauge(deg) {
    const a = (deg - 90) * Math.PI / 180;
    const x = (24 + 15 * Math.cos(a)).toFixed(1), y = (34 + 15 * Math.sin(a)).toFixed(1);
    return 'M6 34a18 18 0 0 1 36 0M24 34L' + x + ' ' + y + 'M10 22l3 2M24 14v3M38 22l-3 2M20 34a4 4 0 1 0 8 0';
  }
  const TERRAIN = [
    { key: 'place', label: 'Dove', q: 'Dove giri oggi?', opts: [
      { id: 'cross', name: 'Pista cross', d: 'M4 40h12l10-14 6 14h12M18 16c6-6 14-6 20 0', fx: { fc: -2, sl: -2, sh: -1, sag: -2 } },
      { id: 'pistaenduro', name: 'Pista da enduro', d: 'M12 38c-9 0-9-16 0-16h6l6-8h12c9 0 9 24 0 24zM30 14V4l7 3-7 3', fx: { fc: -1, sl: -1 } },
      { id: 'fettucciato', name: 'Fettucciato da gara', d: 'M6 42V12M24 42V12M42 42V12M6 17l18 6 18-6M6 27l18 6 18-6', fx: { fc: 1, sl: 1, sag: -3, fh: 3 } },
      { id: 'linea', name: 'Linea', sub: 'Bosco veloce cronometrato', d: 'M10 42V32M5 32l5-10 5 10zM22 42V30M16 30l6-12 6 12zM36 16a9 9 0 1 0 0.1 0M36 10v6l4 3M33 4h6', fx: { fc: -1, sl: -1, sh: -1, fh: -2 } },
      { id: 'motorally', name: 'Motorally', sub: 'Lungo, veloce, con roadbook', d: 'M4 42c6-8 2-16 10-22s14-8 14-16M28 20h16v22H28zM32 34l4-6 4 6M36 28v10', fx: { fc: -1, sh: -1, sag: 3, fh: -3 } },
      { id: 'bosco', name: 'Enduro / bosco', d: 'M12 40V30M6 30l6-12 6 12zM34 40V28M26 28l8-16 8 16zM4 40h40', fx: { fc: 1, sl: 1, sr: -1, fh: 1 } },
      { id: 'hard', name: 'Hard enduro', d: 'M4 40l10-18 8 8 8-16 14 26zM18 14l4-6', fx: { fc: 3, sl: 3, sh: 1, fr: -1, sr: -2, sag: 5, fh: 2 } },
      { id: 'dune', name: 'Sabbia / dune', d: 'M4 34c8-8 14-8 20 0s12 8 20 0M4 42c8-6 14-6 20 0s12 6 20 0M34 6a4 4 0 1 0 0.1 0', fx: { fc: -2, sl: -2, fr: -1, sr: -1, sag: 5, fh: -3 } }
    ] },
    { key: 'ground', label: 'Fondo', q: 'Com’è il fondo?', multi: true, opts: [
      { id: 'fango', name: 'Fango', d: 'M4 38c6-4 10 4 16 0s10-4 16 0 6 2 8 0M16 26c-3-4-3-8 0-12 3 4 3 8 0 12zM30 28c-3-4-3-8 0-12 3 4 3 8 0 12z', fx: { fc: -1, sl: -1, fr: -1, sr: -1, sag: -5 } },
      { id: 'dura', name: 'Terra dura', d: 'M4 40h40M8 40l6-8 6 4 6-10 6 6 6-4 4 12M14 32l2-6M26 26l-2-6', fx: { fc: 1, sl: 1 } },
      { id: 'sassi', name: 'Sassi e pietre', d: 'M6 40c0-6 4-10 10-10s8 4 8 10zM24 40c0-8 6-14 12-14s8 6 8 14zM14 24c0-4 3-6 6-6s5 2 5 6z', fx: { fc: 2, sl: 1, sh: 1, sr: -1 } },
      { id: 'radici', name: 'Radici', d: 'M24 4v16M24 20c-6 6-14 8-20 8M24 20c6 6 14 8 20 8M24 20v20M14 30c-2 4-2 8 0 10M34 30c2 4 2 8 0 10', fx: { fc: 2, sl: 2, fr: -1, sr: -2 } },
      { id: 'sabbia', name: 'Sabbia', d: 'M4 38c8-6 14-6 20 0s12 6 20 0M12 26h1M20 22h1M30 24h1M36 18h1M16 16h1', fx: { fc: -1, sl: -1, sr: -1, sag: 3, fh: -2 } },
      { id: 'canali', name: 'Canali', d: 'M4 42c6-10 10-26 12-36M14 42c4-10 6-26 6-36M30 42c-2-10-4-26-4-36M42 42c-4-10-8-26-10-36M10 30h10M28 30h10', fx: { fc: -1, sag: 2, fh: -1 } },
      { id: 'fresato', name: 'Fresato', sub: 'Molta aderenza (piste cross)', d: 'M4 42h40M6 35c4-3 8-3 12 0s8 3 12 0 8-3 12 0M6 27c4-3 8-3 12 0s8 3 12 0 8-3 12 0M14 19l2-5M24 17l2-5M34 19l2-5', fx: { fc: -1, sl: -1 } },
      { id: 'erba', name: 'Erba bagnata', d: 'M8 40c0-10 2-18 6-24M16 40c0-8 4-14 8-18M28 40c0-10-2-18-6-26M36 40c0-8 2-14 6-18M38 6c-2 3-2 6 0 8 2-2 2-5 0-8z', fx: { fc: 2, sl: 2, sr: -1 } }
    ] },
    { key: 'grip', label: 'Aderenza', q: 'Quanta aderenza c’è?', opts: [
      { id: 'g1', name: 'Molto bassa', d: bars(1), fx: { fc: 2, sl: 2, sr: -1 }, press: -0.1 },
      { id: 'g2', name: 'Bassa', d: bars(2), fx: { fc: 1, sl: 1 }, press: -0.05 },
      { id: 'g3', name: 'Buona', d: bars(3), fx: {} },
      { id: 'g4', name: 'Alta', d: bars(4), fx: { fc: -1, sl: -1 } },
      { id: 'g5', name: 'Molto alta', d: bars(5), fx: { fc: -1, sl: -2, sh: -1 } }
    ] },
    { key: 'pace', label: 'Ritmo', q: 'Com’è il tracciato?', opts: [
      { id: 'veloce', name: 'Veloce e aperto', d: 'M4 24h24M8 16h16M10 32h14M30 12l12 12-12 12', fx: { fc: -2, sl: -1, sh: -1, fh: -2 } },
      { id: 'misto', name: 'Misto', d: 'M4 36c8 0 8-24 16-24s8 24 16 24 6-12 8-12', fx: {} },
      { id: 'tecnico', name: 'Lento e tecnico', d: 'M8 42h28c6 0 6-10 0-10H14c-6 0-6-10 0-10h20c6 0 6-10 0-10H10', fx: { fc: 2, sl: 2, sr: -1, fh: 2 } },
      { id: 'bucato', name: 'Bucato senza salti', sub: 'Buche in serie, niente salti', d: 'M2 34c3-6 6-6 9 0s6 6 9 0 6-6 9 0 6 6 9 0 6-6 10 0M2 42h44', fx: { fc: 1, sl: 1, fr: 1, sr: 1 } },
      { id: 'salti', name: 'Salti e buche', d: 'M2 36c4-10 8-10 12 0s8 10 12 0 8-10 12 0 6-6 10-6', fx: { fc: -2, sl: -2, sh: -2, fr: 1, sr: 1, fh: -1 } }
    ] },
    { key: 'speed', label: 'Velocità', q: 'A che velocità vai?', opts: [
      { id: 'v1', name: 'Bassa', d: gauge(-60), fx: { fc: 1, sl: 1, fh: 1 } },
      { id: 'v2', name: 'Media', d: gauge(0), fx: {} },
      { id: 'v3', name: 'Alta', d: gauge(60), fx: { fc: -1, sl: -1, sh: -1, sag: 2, fh: -2 } }
    ] }
  ];

  // ---- Sensazioni del pilota -------------------------------------------------------
  // [testo, estremità, regolatore, direzione, quantità base, regolatore di riserva]
  // direzione in "morbidezza": +1 = più aperto/morbido, −1 = più chiuso/duro
  // (per aria e precarico il motore converte nel verso giusto del registro).
  // Il regolatore di riserva si usa se la sospensione montata non ha quello indicato.
  const SYMPTOMS = {
    front: [
      ['Affonda troppo in frenata e sui gradini', 'fork', 'comp', -1, 2],
      ['Dura sulle piccole asperità, mani stanche', 'fork', 'comp', 1, 2],
      ['Colpo secco sulle mani su sassi e gradini', 'fork', 'comp', 1, 2],
      ['Rimbalza dopo buche e radici', 'fork', 'reb', -1, 2],
      ['Si “impacca” nelle buche in serie', 'fork', 'reb', 1, 2],
      ['Saltella sulle buche piccole e ravvicinate', 'fork', 'reb', 1, 1],
      ['Va a fondo corsa sui salti', 'fork', 'comp', -1, 3],
      ['Non usa tutta la corsa, resta alta e rigida', 'fork', 'air', 1, 2, 'comp'],
      ['Si siede a metà corsa, poco sostegno in appoggio', 'fork', 'pre', -1, 1, 'comp'],
      ['L’anteriore allarga in curva (sottosterzo)', 'fork', 'comp', 1, 1],
      ['Esce dal solco / dal canale in curva', 'fork', 'comp', 1, 1],
      ['Gira male negli stretti, sterzo lento', 'fork', 'height', 1, 3],
      ['Instabile in velocità, lo sterzo sbacchetta', 'fork', 'height', -1, 3]
    ],
    rear: [
      ['Scalcia su gradini e radici', 'shock', 'reb', -1, 2],
      ['Rimbalza in alto all’atterraggio dei salti', 'shock', 'hsr', -1, 2, 'reb'],
      ['Nelle buche veloci la ruota resta in aria', 'shock', 'hsr', 1, 2, 'reb'],
      ['Perde trazione in salita', 'shock', 'lsc', 1, 2],
      ['In accelerazione si accuccia, l’anteriore si alza', 'shock', 'lsc', -1, 2],
      ['Si siede troppo, la moto allarga in curva', 'shock', 'lsc', -1, 2],
      ['Va a pacco sui salti', 'shock', 'hsc', -1, 1],
      ['Va a pacco nelle buche profonde e nelle compressioni', 'shock', 'hsc', -1, 2],
      ['Colpo secco su sassi e gradini', 'shock', 'hsc', 1, 1],
      ['Si “impacca” nelle buche in serie', 'shock', 'reb', 1, 2],
      ['Dura sulle piccole asperità, poco grip', 'shock', 'lsc', 1, 2],
      ['Il posteriore ondeggia / scodinzola', 'shock', 'reb', -1, 2],
      ['Posteriore basso: anteriore leggero, gira male', 'shock', 'sag', -1, 3],
      ['Instabile in velocità (sterzo leggero)', 'shock', 'sag', 1, 3]
    ]
  };
  // Quanto? Poco / Un po' / Tanto
  const AMOUNTS = ['Poco', 'Un po’', 'Tanto'];

  window.PS_DATA = { ADJ, FORKS, SHOCKS, SHOCK_ADJ, BRANDS, YEARS, TIRES, WEAR, INNER, LEVELS, TERRAIN, SYMPTOMS, AMOUNTS, KG_RANGE: [75, 85], bikeInfo, COMPOUNDS, compoundOf, FH_NOTE, MAKERS, DB_DATE: 'dicembre 2026', APP_VERSION: '1.8.1' };
})();
