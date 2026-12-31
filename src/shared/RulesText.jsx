/** Il testo delle regole, senza cornice: lo mostrano sia la pergamena del tavolo sia il foglio sul telefono. */
export default function RulesText() {
  return (
    <>
          <p className="lead">
            Il galeone naviga in acque pericolose. L’<b>Equipaggio</b> cerca di portarlo in salvo, ma tra i marinai si nasconde il{' '}
            <b>Culto del Kraken</b>. Ogni spedizione fallita alimenta il suo rituale. Se il Culto lo completa, il dio del mare verrà evocato.
          </p>
          <h4>Il rito d’apertura</h4>
          <p>Prima di salpare, ogni pirata scopre il proprio ruolo in segreto. Un lettore guida il rito ad alta voce, mentre i telefoni mostrano a ciascuno le informazioni che gli spettano. Premi <b>Pronto</b> quando hai terminato e tieni il tuo schermo lontano dagli altri.</p>
          <h4>Le cinque spedizioni</h4>
          <ul>
            <li>A ogni turno, il <b>Capospedizione</b> sceglie i pirati che saliranno sulla scialuppa.</li>
            <li>Tutti i pirati votano dal proprio telefono. La squadra parte solo con la <b>maggioranza dei voti favorevoli</b>. In caso di parità o rifiuto, il comando passa al pirata successivo.</li>
            <li>Il Capospedizione deve scegliere la squadra entro il <b>tempo a disposizione</b>. Se scade, il comando passa al pirata successivo.</li>
            <li>Dopo <b>cinque proposte respinte di fila</b>, il Culto vince.</li>
            <li>Ogni membro della spedizione gioca una carta in segreto. L’Equipaggio può scegliere solo <b>Riuscita</b>; il Culto può scegliere anche <b>Sabotaggio</b>.</li>
            <li>Di norma basta <b>un Sabotaggio</b> per far fallire la spedizione. Nella quarta, con almeno sette pirati, ne servono <b>due</b>: un solo Sabotaggio non basta.</li>
            <li>Il numero di pirati in scialuppa, dalla prima alla quinta spedizione, è: in 5 <b>2·3·2·3·3</b>; in 6 <b>2·3·4·3·4</b>; in 7 <b>2·3·3·4·4</b>; da 8 a 10 <b>3·4·4·5·5</b>. Puoi modificare questi valori in cabina.</li>
            <li>Con <b>tre spedizioni fallite</b>, il rituale è completo: il Kraken emerge e trascina il galeone negli abissi. Vince il Culto.</li>
            <li>Con <b>tre spedizioni riuscite</b>, l’Equipaggio è a un passo dalla salvezza. Alla Lama Nera resta la possibilità di colpire il Veggente.</li>
          </ul>
          <h4>Il colpo della Lama Nera</h4>
          <p>La <b>Lama Nera</b> può usare il tasto <b>Colpisci</b> nella propria pergamena per rivelarsi e scegliere un bersaglio, anche prima che si concludano le spedizioni. Se individua il Veggente delle Maree, vince il Culto; se sbaglia, vince l’Equipaggio. Dopo tre spedizioni riuscite può tentare il colpo oppure rinunciare, consegnando la vittoria all’Equipaggio.</p>
          <h4>L’Equipaggio</h4>
          <ul>
            <li><b>Veggente delle Maree:</b> riconosce i membri del Culto, tranne l’Araldo del Kraken. Deve aiutare l’Equipaggio senza farsi scoprire.</li>
            <li><b>Cartografo:</b> riconosce il Veggente. Se è presente il Falso Oracolo, vede due nomi senza sapere quale sia quello vero.</li>
            <li><b>Marinaio:</b> non riceve informazioni speciali. Deve affidarsi ai voti, alle spedizioni e al proprio intuito.</li>
          </ul>
          <h4>Il Culto del Kraken</h4>
          <ul>
            <li><b>Lama Nera:</b> può rivelarsi e tentare di eliminare il Veggente durante la partita o dopo tre spedizioni riuscite.</li>
            <li><b>Araldo del Kraken:</b> la sua identità è nascosta al Veggente.</li>
            <li><b>Falso Oracolo:</b> il Cartografo non può distinguerlo dal vero Veggente.</li>
            <li><b>Naufrago:</b> non conosce gli altri membri del Culto e loro non conoscono lui.</li>
            <li><b>Cultista:</b> membro del Culto senza abilità speciali.</li>
          </ul>
          <p>I membri del Culto si riconoscono tra loro, tranne il Naufrago, che non riconosce nessuno e resta nascosto agli altri.</p>
          <h4>La rivincita</h4>
          <p>Al termine della partita puoi uscire o scegliere <b>Rigioca</b> per partecipare a una nuova partita.</p>
    </>
  );
}
