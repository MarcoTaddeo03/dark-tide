import RulesText from '../shared/RulesText.jsx';
import Scroll from './Scroll.jsx';

/** Le regole, su una grande pergamena che si srotola sopra il tavolo. Si chiude cliccando in un punto qualunque. */
export default function Rules({ onClose }) {
  return (
    <div className="overlay" onClick={onClose}>
      <Scroll className="rules">
        <h2>Come si gioca</h2>
        <div className="rules-cols"><RulesText /></div>
        <p className="rules-hint">Clicca per chiudere</p>
      </Scroll>
    </div>
  );
}
