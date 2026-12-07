# Perfect Setting – web app (PWA) per Android e iPhone

App per il setting delle sospensioni di moto da enduro e cross.
È un'unica web app che funziona **senza internet** una volta aperta la prima volta
e salva tutto **solo sul telefono** (nessun account, nessun server).

- **iPhone** → si usa come web app: Safari › Condividi › *Aggiungi alla schermata Home*.
- **Android** → si impacchetta come **APK** partendo dall'indirizzo web dell'app (vedi sotto).

## Struttura

```
index.html              pagina unica dell'app
manifest.webmanifest    nome, colori e icone per l'installazione
sw.js                   funzionamento offline (cache dei file)
css/styles.css          grafica
js/data.js              DATABASE: marche, modelli, sospensioni, click di serie, terreni, sensazioni
js/engine.js            MOTORE: calcolo dei click consigliati e correzioni da sensazioni
js/app.js               schermate e salvataggio
icons/                  icone app (Android, iPhone)
fonts/                  caratteri inclusi (licenza SIL OFL), niente download esterni
```

## 1. Pubblicare l'app (serve un indirizzo https)

Carica **tutta la cartella** su un hosting statico con HTTPS, lo stesso che usi per l'app dei frantoi
oppure, gratis: Netlify (trascina la cartella su app.netlify.com/drop), GitHub Pages, Cloudflare Pages.
Non serve nessun server o database.

Per provarla sul computer: `python3 -m http.server 8000` dentro la cartella, poi apri http://localhost:8000

## 2. iPhone (web app)

1. Apri l'indirizzo dell'app con **Safari**.
2. Tocca **Condividi** › **Aggiungi alla schermata Home**.
3. Si apre a tutto schermo con la sua icona e funziona anche senza campo.

## 3. Android (APK)

Con l'app già pubblicata in https:

1. Vai su **pwabuilder.com**, incolla l'indirizzo dell'app e premi *Start*.
2. *Package for stores* › **Android** › *Generate Package*.
3. Scarichi uno zip con l'**APK** (da installare direttamente sui telefoni) e l'**AAB** (per il Play Store).
4. **Conserva il file `signing.keystore` e le password** che trovi nello zip: servono per pubblicare gli aggiornamenti.

L'APK apre l'app dal tuo indirizzo: quando aggiorni i file sull'hosting, si aggiorna anche l'app Android,
senza rifare l'APK.

## Aggiornare l'app

1. Modifica i file.
2. In `sw.js` cambia `VERSION` (es. `ps-v1.0.1`): così i telefoni scaricano la versione nuova.
3. Ricarica i file sull'hosting.

## Il database (js/data.js)

- `BRANDS`: marche con **colore principale** dell'app e modelli (`m(nome, forcella, mono, tipo, generazioni)`).
- `G` / `SRC`: **click di serie verificati** per modello e anni, con la fonte (vedi `VERIFICA.md`).
- `FORKS` / `SHOCKS`: tipi di sospensione con valori generici, usati solo se il modello non è verificato.
- `TERRAIN`: le tre domande grafiche del terreno; ogni scelta ha un'icona (`d`) e i suoi effetti (`fx`).
- `SYMPTOMS`: le sensazioni del pilota e quale registro correggere.

Convenzione: click contati **da tutto chiuso**; numero più alto = più aperto/morbido.
Negli effetti `fx`: `+` = più morbido/veloce, `−` = più duro/lento
(`fc` forc. compressione, `fr` forc. estensione, `fa` aria in bar, `sl` mono basse vel.,
`sh` mono alte vel. in quarti di giro, `sr` mono estensione, `sag` in mm).

I modelli verificati mostrano "Verificato sul manuale" e la fonte; gli altri "Non verificato":
l'utente inserisce i click dal libretto (Moto › *Valori di serie*) e il calcolo parte da lì.
Per aggiungere un modello verificato: crea una voce in `G` (anni, forcella, mono, `fv`, `sv`, `kg`, `src`) e collegala al modello.

## Dati salvati sul telefono

`localStorage` del browser: `ps.saved` (setting con nome e storico correzioni), `ps.draft` (ultime scelte),
`ps.overrides` (click di serie corretti dall'utente). Cancellando i dati del browser/app si perdono.
