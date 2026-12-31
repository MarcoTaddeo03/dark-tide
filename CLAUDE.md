# Black Tide

Gioco di ruoli nascosti (5-10 giocatori) a tema pirati, in rete locale. Il **PC** avvia il server ed è il
**tavolo**: schermo condiviso che tutti guardano, configura e fa avanzare la partita, non mostra mai segreti.
I **telefoni** si collegano all'indirizzo LAN e sono i giocatori. Testi e commenti in italiano.

## Comandi
- `npm run dev` — server (porta 3030, con riavvio automatico) + Vite. Aprire l'indirizzo stampato da Vite.
  In sviluppo il tasto **F** sul tavolo aggiunge un pirata finto; `?telefono` nell'URL prova la vista telefono dal PC.
- `npm start` — compila e serve tutto dalla porta 3030 (serata vera). `PORT=…` per cambiarla.
- `npm test` — test delle regole (`server/game.test.js`). Da lanciare a ogni modifica di `server/`.

## Struttura
- `server/rules.js` — tabelle e funzioni pure (dimensioni spedizioni, composizione del mazzo).
- `server/game.js` — stato e regole: `createGame()` → `join / act / view`. Nessuna rete. `view()` è l'unico
  punto da cui escono dati: i segreti si filtrano lì.
- `server/index.js` — HTTP + Server-Sent Events + file statici. Il tavolo è chi chiama da questo computer (`isLocal`).
- `src/net/useGame.js` — stato `S` dal server e `send(type, extra)` per le azioni.
- `src/table/` — vista PC. `src/phone/` — vista telefono. `src/shared/` — ciò che usano entrambe.
- `src/styles/` — `base.css` (font, colori), `table.css`, `phone.css`. CSS semplice, niente framework.
- `public/assets/` — poster dei ruoli (senza scritte: il testo lo aggiunge `Poster.jsx`) e font.

## Numeri del tavolo
Default in `server/rules.js` (`recommendedRoles`, `defaultTrips`). Il tavolo li cambia in cabina: ruoli dai manifesti,
Culto / scialuppe / sabotaggi dalla pergamena `TripsSheet` (`settings.cult`, `.sizes`, `.fails`, `.customTrips`).

## Convenzioni
- Il tavolo è disegnato su un **palco fisso 1600×900** scalato con `--s`: in `table.css` le misure sono px del palco.
- Fazioni: `crew` (Equipaggio) / `cult` (Culto dell'Abisso). Carte spedizione: `success` / `fail`.
- Stile Sea of Thieves: tavolo visto **dall'alto**, legno "intagliato" a piani di colore pieni, forme tozze e un po'
  storte, **niente contorni neri, niente grana fine, niente sfumature lucide** (l'utente le trova "plasticose").
  La luce è solo nei livelli `.light-ambient` / `.light-glow`; le ombre cadono in basso a sinistra.
- Scala: un manifesto (150px) copre due o tre assi del tavolo. Il legno è dipinto da `paintTable.js` su canvas.
- Una nuova azione di gioco va in `tableActions` o `playerActions` di `game.js`, con un test.

## Il mare 3D (`src/sea/`, three.js)
Il tabellone di gioco: mare con onde, galeone al centro, cinque isole = le cinque spedizioni. Usato da tavolo
(tab "Mare" / tasto M in cabina, e sempre a partita iniziata) e telefono; `?mare` lo apre da solo.
- `scene.js` monta tutto e anima · `water.js` shader dell'acqua (già pronti `uRough` mare mosso, `uBlood` mare rosso)
- `waves.js` onde di Gerstner, stessi numeri per shader e JS (`waveHeight`: far galleggiare le barche)
- `islands.js` definizione delle isole (cerchi fusi → terreno + bassofondo nello shader) · `flora.js` rocce, palme, piante
- il galeone è il modello `public/assets/models/galleon.glb` (caricato e ristilizzato in `scene.js`; vele in `sails.js`)
- `rowboat.js` la scialuppa e tutta la scena della spedizione. Barca e pirati sono modelli (`rowboat.glb`,
  `pirate-a/b.glb`). `<Sea expedition={{ island, crew, cards, egg }} />`: con `cards` null aspetta accanto al galeone;
  con le carte parte e le scopre una alla volta (medaglioni anonimi in alto, in `Sea.jsx`), mentre il medaglione
  dell'isola si riempie dalla partenza. Tutte riuscite: approda, sparisce, torna, medaglione verde. Un sabotaggio:
  al momento in cui si scopre la barca salta, medaglione rosso, e una rete da pesca dal galeone recupera i pirati.
  `egg` (deciso dal server: `mission.egg`, due sabotaggi e un dado su cinque) aggiunge l'ospite `pirate-x.glb` col barile.
  I dati vengono da `missionTrip(S)` / `missionResults(S)` in `shared/roles.js`. Prove: `?mare`, `?mare&fallita`,
  `?mare&ospite` (toccare un'isola), tasto S sul tavolo.
- `seats.js` le postazioni dei giocatori a cavallo tra bordo e vetro (pergamena del ruolo, cartellino, oggetti di
  scena diversi per posto, pergamena grande del Capospedizione) · `props.js` gli oggetti (pergamene, candele,
  pistola, libro delle regole, dobloni, boccale). Clic: `canPick`/`onPick` di `<Sea>`; i fogli HTML che si aprono
  sono in `shared/sheets.jsx`
- `kraken.js` tentacoli procedurali; la sequenza (mare rosso, presa, affondamento) è in `scene.js`, parte con
  `<Sea kraken />` quando `S.winner === 'cult'`; per provarla: tasto K sul tavolo o `?mare=kraken`
- `table.js` il **tavolo di cristallo**: il mare sta dentro un tavolo col bordo di legno, sotto una lastra di vetro,
  in una stanza in penombra. `TABLE` dà centro e misure dello specchio d'acqua (lo shader taglia il mare lì).
  Il gioco (carte, segnalini) andrà sopra il bordo e sul vetro. `VIEW` in `scene.js` è l'inquadratura di partenza.
- `sky.js` cielo, isole lontane, gabbiani: non più in scena da quando c'è il tavolo
Tutto è costruito in codice; i modelli esterni (GLB) vanno in `public/assets/models/`. Stile: colori pieni e vivaci, forme sfaccettate.
Per vederlo senza GPU reale: Chrome headless con `--use-angle=metal`.

## Un tavolo solo, visto da ogni posto
I posti sono gli stessi per tutti (`layout` in `sea/seats.js`: i giocatori nell'ordine di `S.players`, girando attorno
al tavolo). Ogni schermo guarda dal lato a cui siede il suo giocatore: `quarter` 0-3. Il tavolo e la telecamera non
cambiano; ruotano i posti e la mappa (`applyView` in `scene.js`; `viewPoint` / `viewTurn` in `islands.js`, che ruotano
in coordinate normalizzate perché il tavolo sullo schermo resta più largo che alto). Chi guarda sta sempre al centro
del suo lato. Qualsiasi cosa abbia una posizione sulla mappa deve passare da `viewPoint`. Prova: tasto P (tavolo e `?mare`).

## Stanze
Ogni stanza è una partita a sé con un codice di 4 lettere (`server/rooms.js`). La prima nasce col server e il suo
tavolo è il computer del server; le altre le crea chi preme "Crea una stanza" da un altro schermo, che ne diventa
il tavolo (gettone `host` salvato nel browser). Con una sola stanza il codice non serve; con più stanze chi arriva
senza codice vede `phone/Landing.jsx`. Il QR della cabina contiene `?stanza=CODICE`. Lato client: `useGame`
(`createRoom`, `enterRoom`, `leaveRoom`), e `S.room` / `S.rooms`.

## Prove condivise
I tasti di prova sul tavolo sono nascosti: **T** li attiva e li mostra. In partita ↵ sul tavolo apre "Sblocca" (azione `force`).
Le prove lanciate dal tavolo fuori dalla partita (tasti S / X / Z per la scialuppa riuscita, con sabotaggio, easter egg;
K per il Kraken; 1 / 2 / 3 per i poteri di Culto, Veggente e Cartografo, 4 li toglie; 5 il colpo della Lama Nera, a tappe) non sono stato locale: passano dall'azione `preview` del server e arrivano in `S.preview`, così PC e
telefoni collegati vedono la stessa scena. `missionTrip(S)` e `krakenLoose(S)` in `shared/roles.js` decidono cosa
mostrare. `?mare` invece è una demo solo locale, senza server.

## Partita
- Apertura (fase `intro`): prima l'avviso di non mostrare il telefono (`warn`, tutti "Iniziamo"). Poi a ogni passo un
  pirata estratto legge la frase a tutto schermo (`introLine`, stage `read`) e preme Avanti; un secondo dopo succede
  ciò che dice (stage `act`) e tutti premono Pronto. Ciò che un ruolo sa degli altri (`me.knows`) arriva dal server
  solo in quel momento e sparisce col Pronto: non è nella carta. Poi `pickLeader`: un pirata estratto nomina il primo Capospedizione.
- Poteri nel rito (`sea/visions.js`, `setLore` in `seats.js`, `visionsOf` in `shared/roles.js`): al passo del Veggente
  tutti vedono mare mosso e occhi azzurri; chi scopre qualcosa vede, solo sul suo schermo, le pergamene di quei
  pirati accendersi e sollevarsi (il Cartografo: una rotta tratteggiata), i loro nomi comparire, e dei bigliettini
  coi nomi materializzarsi sul legno davanti a sé, finché non mette Pronto. Prova: `?mare&visione=cult|seer|chart`.
- Telefono: `phone/Play.jsx` apre da sola la pergamena del compito del momento (squadra, voto, carta della spedizione,
  colpo della Lama Nera), richiudibile con "Guarda il tavolo" e riapribile dal tasto in basso.
- Tavolo: fa avanzare la partita (`flow` in `Table.jsx`): ↵ dopo i ruoli, poi da solo dopo i voti e a fine scialuppa.
- Sul tavolo 3D (`tableExtras` in `shared/roles.js` → `dress` in `sea/seats.js`): nastri coi nomi della squadra
  proposta dalla pergamena del Capospedizione; a squadra approvata monete (quante il numero della spedizione,
  sacchetto alla quinta) e pergamenina a chi parte. Le carte si scoprono come pergamenine in alto (`Sea.jsx`).
- Lama Nera (`G.strike`): può colpire quando vuole dal tasto "Uccidi" nella sua pergamena (`strikeStart`), oppure a
  spedizioni vinte dall'Equipaggio (dove può anche rinunciare). Scena in `seats.strike` + `uGloom` + `.gloom` in Sea.jsx.
- Fine partita: ognuno vota se rigiocare (`replay`); tutti sì → ruoli nuovi e fase `pickLeader`, in cui un pirata
  estratto nomina il primo Capospedizione; un no → chi esce sbarca e si torna in cabina.
- In sviluppo i pirati finti giocano da soli (`botsPlay` in `game.js`).

## Stato
Fatto: regole, stanze, cabina, tavolo di cristallo con postazioni, partita completa da telefono, scialuppa, Kraken.
Da fare: disavventure diverse per numero di sabotaggi; rifiniture (timer della proposta, schermata finale con i ruoli).
