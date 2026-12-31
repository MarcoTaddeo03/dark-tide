# Black Tide

Gioco di ruoli nascosti a tema pirati, per 5-10 giocatori, da fare dal vivo sulla stessa rete Wi‑Fi.

Un computer avvia la partita e fa da **tavolo**: è lo schermo condiviso che tutti guardano, e non mostra mai
i segreti di nessuno. Ogni giocatore usa il proprio **telefono** per ricevere il ruolo, votare e giocare le carte.

L'Equipaggio deve portare a termine tre spedizioni. Il Culto del Kraken, nascosto tra i marinai, deve farne
fallire tre per evocare il Kraken.

## Cosa serve

- Un computer con [Node.js](https://nodejs.org) 22 o più recente.
- Uno schermo che tutti possano vedere (il computer stesso, o una TV collegata).
- Un telefono per ogni giocatore, collegato alla stessa rete Wi‑Fi del computer.

## Avviare la partita

La prima volta, dalla cartella del progetto:

```
npm install
```

Poi, ogni serata:

```
npm start
```

Il terminale stampa due indirizzi:

- **Tavolo**: `http://localhost:3030`. Aprilo nel browser del computer, meglio se a tutto schermo.
- **Telefoni**: qualcosa come `http://192.168.1.20:3030`. È l'indirizzo che useranno i giocatori.

Per usare un'altra porta: `PORT=4000 npm start`.

## Far salire i giocatori

Sul tavolo, la pergamena **La ciurma** mostra un codice QR e l'indirizzo.

1. Ogni giocatore inquadra il QR con il telefono, oppure scrive l'indirizzo nel browser.
2. Sceglie un nome e sale a bordo. Il nome compare sulla pergamena.

Se un telefono non si collega, quasi sempre è su un'altra rete (dati mobili, o la rete "ospiti" del Wi‑Fi).

Chi perde la connessione rientra aprendo di nuovo l'indirizzo e scrivendo **lo stesso nome** di prima.

Per togliere un giocatore, passa il mouse sul suo nome nella pergamena e premi la ✕.

## Configurare la partita

Tutto si imposta dal tavolo, in cabina, prima di distribuire le carte.

### Numero di pirati

Nel foglietto sotto la pergamena scegli quanti giocano, da 5 a 10. La partita parte solo quando i giocatori
saliti a bordo sono esattamente quel numero. Se sale un giocatore in più, il numero si adegua da solo.

### Tempo di scelta

È il tempo che il Capospedizione ha per formare la squadra a ogni proposta: da 1 a 10 minuti, oppure ∞ per
giocare senza limite.

### Ruoli in gioco

Sul tavolo c'è un manifesto per ogni carta del mazzo: l'Equipaggio in alto, il Culto in basso. Un manifesto
trafitto da un coltello è in gioco.

Veggente delle Maree e Lama Nera ci sono sempre. I ruoli facoltativi si mettono o si tolgono **cliccando il
loro manifesto**:

| Ruolo | Fazione | Cosa fa |
| --- | --- | --- |
| Cartografo | Equipaggio | Sa chi è il Veggente delle Maree. |
| Falso Oracolo | Culto | Al Cartografo appare identico al Veggente. Richiede il Cartografo. |
| Araldo del Kraken | Culto | Il Veggente non lo vede. |
| Naufrago | Culto | Non conosce il Culto, e il Culto non conosce lui. |

I posti rimasti si riempiono da soli con Marinai e Cultisti semplici. Se scegli più ruoli speciali del Culto
di quanti posti ci siano, il gioco ne toglie uno.

La scelta consigliata cambia con il numero di giocatori: Cartografo e Falso Oracolo sempre, l'Araldo da 8 in
su, il Naufrago a 7 e a 10. Per tornarci: **Ripristina i ruoli consigliati**.

### Culto, scialuppe e sabotaggi

Dal foglietto, il collegamento **Culto, scialuppe e sabotaggi** apre una pergamena con i numeri della partita:

- quanti membri ha il Culto (sempre meno della metà dei giocatori);
- per ognuna delle cinque spedizioni, quanti pirati salgono in scialuppa;
- per ognuna, quanti Sabotaggi servono a farla fallire.

I valori standard dipendono dal numero di giocatori:

| Giocatori | Culto | Pirati in scialuppa (I-V) |
| --- | --- | --- |
| 5 | 2 | 2 · 3 · 2 · 3 · 3 |
| 6 | 2 | 2 · 3 · 4 · 3 · 4 |
| 7 | 3 | 2 · 3 · 3 · 4 · 4 |
| 8 | 3 | 3 · 4 · 4 · 5 · 5 |
| 9 | 3 | 3 · 4 · 4 · 5 · 5 |
| 10 | 4 | 3 · 4 · 4 · 5 · 5 |

Basta un Sabotaggio per far fallire una spedizione; alla quarta, da 7 giocatori in su, ne servono due.

Se li cambi, **Ripristina i valori standard** li riporta a questi. Cambiando il numero di pirati tornano
standard da soli.

### Posti a tavola

L'ordine dei nomi sulla pergamena è l'ordine dei posti attorno al tavolo, ed è anche l'ordine in cui passa il
comando delle spedizioni. Conviene farlo coincidere con come siete seduti davvero: nella piantina **Posti al
tavolo**, sotto l'elenco, trascina un nome sul posto di un altro per scambiarli.

### Salpare

Quando la ciurma è al completo, premi **Distribuisci le carte** (o Invio). Ogni telefono riceve il suo ruolo
in segreto e il tavolo passa al mare.

Da quel momento le impostazioni non si cambiano più. A fine partita ognuno vota se rigiocare: se tutti dicono
sì si riparte con ruoli nuovi e le stesse impostazioni, altrimenti si torna in cabina.

## Tasti del tavolo

| Tasto | Azione |
| --- | --- |
| Invio | In cabina distribuisce le carte; in partita fa avanzare o sblocca una fase ferma |
| M | In cabina, guarda il mare e torna indietro |
| R | Apre e chiude le regole |

Le regole complete si leggono dal tavolo con **R**.

## Più partite insieme

Ogni partita è una **stanza** con un codice di quattro lettere, mostrato sulla pergamena della ciurma. La
prima stanza nasce con il server e il suo tavolo è il computer che l'ha avviato.

Per una seconda partita nella stessa casa, da un altro schermo apri l'indirizzo dei telefoni e scegli **Crea
una stanza**: quello schermo ne diventa il tavolo. Chi arriva senza passare dal QR, se le stanze sono più
d'una, deve scrivere il codice della propria.

## Per chi sviluppa

```
npm run dev    # server con riavvio automatico + Vite; apri l'indirizzo stampato da Vite
npm test       # test delle regole
```

In sviluppo il tasto **F** sul tavolo aggiunge un pirata di prova che gioca da solo, e `?telefono` in fondo
all'indirizzo mostra sul computer la vista del telefono. La struttura del codice è descritta in `CLAUDE.md`.
