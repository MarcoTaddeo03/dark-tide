// Gli oggetti sparsi sul tavolo, visti dall'alto: bugia d'ottone (la luce), candele, boccale, libro, dobloni.
// Stile: forme tozze e un po' storte, piani di colore senza contorni. Coordinate del palco 1600×900.
// La bugia è in alto a destra: tutte le ombre cadono verso il basso a sinistra.
// Le posizioni delle fiamme sono ripetute in table.css (.light-glow).

const SHADOW = { fill: '#0c0714', opacity: 0.5, filter: 'url(#prop-blur)' };

/** Disegna children due volte: prima come ombra spostata, poi l'oggetto. */
function Prop({ x, y, r = 0, lift = 8, shape, look = 'wobbly', onClick, children }) {
  // con onClick l'oggetto è cliccabile (il resto degli oggetti di scena lascia passare il puntatore)
  return (
    <g transform={`translate(${x} ${y})`} className={onClick ? 'prop-button' : undefined} onClick={onClick} role={onClick ? 'button' : undefined}>
      <g transform={`translate(${-lift} ${lift * 1.2}) rotate(${r})`} {...SHADOW}>{shape}</g>
      <g transform={`rotate(${r})`} filter={`url(#${look})`}>{children}</g>
    </g>
  );
}

/** Bugia d'ottone: piattino con l'anello per il dito e un mozzicone di candela acceso. Fa la luce della scena. */
function Chamberstick({ x, y, r = 0 }) {
  const dish = (
    <>
      <circle r="52" />
      <circle cx="-58" cy="22" r="19" />
    </>
  );
  return (
    <Prop x={x} y={y} r={r} lift={7} shape={dish}>
      {/* anello per il dito */}
      <circle cx="-58" cy="22" r="14" fill="none" stroke="#8a6424" strokeWidth="9" />
      <circle cx="-58" cy="22" r="14" fill="none" stroke="#c99a48" strokeWidth="5" />
      <path d="M-66 11a14 14 0 0 1 17 0" fill="none" stroke="#f3d488" strokeWidth="2.500" strokeLinecap="round" />
      {/* piattino: bordo, orlo in luce, conca più scura */}
      <circle r="52" fill="#8a6424" />
      <circle r="49" cx="1" cy="-1" fill="#cfa04c" />
      <path d="M-30-39a49 49 0 0 1 77 22c-14-18-46-30-77-22z" fill="#f3d488" />
      <circle r="37" fill="#a87c34" />
      <path d="M-34 14a37 37 0 0 0 62 14c-22 10-48 4-62-14z" fill="#8a6424" />
      {/* cera colata e candela */}
      <path d="M-24 6c-5-11 3-22 12-20 4-9 18-11 24-3 9-3 17 6 13 14 6 6 2 16-7 16-4 8-16 9-22 3-9 3-18-2-20-10z" fill="#e2d2a6" />
      <circle r="18" fill="#f4e8c8" />
      <path d="M-13-12a18 18 0 0 1 25-1c-8-3-17-3-25 1z" fill="#fffaf0" />
      <circle r="8" fill="#d6c292" />
      <g className="flame">
        <path d="M0 10c-11 0-15-11-8-20 4-5 6-11 8-18 4 9 10 12 11 20 3 10-2 18-11 18z" fill="#f08a1e" />
        <path d="M0 8c-9 0-12-9-6-16 3-4 5-9 6-15 3 7 8 10 9 16 3 8-2 15-9 15z" fill="#ffc94a" />
        <path d="M0 5c-4 0-6-4-3-9l3-7 4 7c2 5 0 9-4 9z" fill="#fff6d6" />
      </g>
    </Prop>
  );
}

function Candle({ x, y, r = 0 }) {
  const wax = 'M-30 4c-6-12 2-22 10-20 2-10 16-14 24-6 10-6 24 2 22 12 8 4 8 16-2 20-2 10-14 14-22 8-8 8-22 6-24-4-6 0-10-4-8-10z';
  return (
    <Prop x={x} y={y} r={r} lift={5} shape={<path d={wax} />}>
      <path d={wax} fill="#8f1c1a" />
      <path d="M-22 2c-4-9 3-15 9-13 3-8 13-10 19-4 8-4 17 2 15 9 5 4 4 11-3 13-3 7-11 9-17 5-7 5-16 3-17-4-4-1-7-3-6-6z" fill="#b62a22" />
      <circle r="15" fill="#cf3d2f" />
      <path d="M-11-9a15 15 0 0 1 21 0c-6-3-15-3-21 0z" fill="#e8655a" />
      <circle r="6" fill="#7d1714" />
      <g className="flame">
        <path d="M0 5c-6 0-8-6-4-11 2-3 3-6 4-10 2 5 5 7 6 11 2 5-1 10-6 10z" fill="#ffc94a" />
        <path d="M0 3c-3 0-4-3-2-6l2-5 3 5c1 3 0 6-3 6z" fill="#fff6d6" />
      </g>
    </Prop>
  );
}

function Coin({ x, y, r = 0 }) {
  return (
    <Prop x={x} y={y} r={r} lift={3} shape={<circle r="15" />}>
      <circle r="15" fill="#8f6a1e" />
      <circle r="14" cx="1" cy="-1" fill="#d9a83c" />
      <circle r="10.500" cx="1" cy="-1" fill="#c08f2c" />
      <path d="M-9-9a14 14 0 0 1 17-4c-7-1-13 1-17 4z" fill="#f6dc8c" />
      {/* timone inciso */}
      <g stroke="#8f6a1e" strokeWidth="1.800" strokeLinecap="round" fill="none" transform="translate(1 -1)">
        <circle r="4.500" />
        <path d="M0-8V8M-8 0H8M-5.600-5.600L5.600 5.600M5.600-5.600L-5.600 5.600" />
      </g>
    </Prop>
  );
}

function Mug({ x, y, r = 0 }) {
  const body = (
    <>
      <path d="M36-13h34q10 0 10 13t-10 13H36z" />
      <circle r="44" />
    </>
  );
  return (
    <Prop x={x} y={y} r={r} lift={12} shape={body}>
      <path d="M36-13h34q10 0 10 13t-10 13H36z" fill="#7a431f" />
      <path d="M36-13h34q8 0 9 9H36z" fill="#a8652f" />
      <circle r="44" fill="#6d3a1b" />
      <circle r="42" cx="1.500" cy="-1.500" fill="#a9652f" />
      {/* doghe del boccale e cerchio di ferro */}
      {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0-35V-43" transform={`rotate(${i * 30 + 8})`} stroke="#6d3a1b" strokeWidth="2" />)}
      <circle r="39" fill="none" stroke="#3b3f48" strokeWidth="3" />
      <path d="M-33-21a39 39 0 0 1 50-14" fill="none" stroke="#6b7280" strokeWidth="1.800" />
      <circle r="35" fill="#3a1d10" />
      <circle r="33" cx="-2" cy="3" fill="#6b3413" />
      <path d="M-28 12a32 32 0 0 0 44 16c-16 2-34-4-44-16z" fill="#8a4a1e" />
      <path d="M-30-26a42 42 0 0 1 56-8c-18-6-40-4-56 8z" fill="#c98444" />
    </Prop>
  );
}

/** Il libro delle regole: cliccandolo si aprono. */
function Book({ x, y, r = 0, onClick }) {
  return (
    <Prop x={x} y={y} r={r} lift={9} look="painted" onClick={onClick} shape={<rect x="-62" y="-82" width="124" height="164" rx="5" />}>
      <rect x="-58" y="-80" width="122" height="162" rx="3" fill="#e9d6ab" />
      <rect x="-62" y="-82" width="120" height="164" rx="5" fill="#1f4a4a" />
      <path d="M-62-77q0-5 5-5h110q5 0 5 5v6H-62z" fill="#2f6765" />
      <rect x="-62" y="-82" width="16" height="164" rx="5" fill="#173838" />
      <rect x="-36" y="-64" width="82" height="128" fill="none" stroke="#c99a48" strokeWidth="3" />
      {/* titolo in oro e, sotto, il tentacolo del Kraken */}
      <text x="5" y="-30" textAnchor="middle" fontFamily='"Fell SC", Georgia, serif' fontSize="23" letterSpacing="1" fill="#d9b05a">Regole</text>
      <path d="M-8 50c-5-18 2-31 13-34 10-3 18 5 15 13-3 7-11 7-13 2-2-4 2-7 5-6" fill="none" stroke="#c99a48" strokeWidth="5" strokeLinecap="round" />
      <path d="M46-82h8q4 0 4 5v14zM46 82h8q4 0 4-5V63z" fill="#c99a48" />
    </Prop>
  );
}

export default function Props({ onRules }) {
  return (
    <svg className="props" viewBox="0 0 1600 900" aria-hidden="true">
      {/* carta invecchiata per i manifesti (shared/PosterArt.jsx): macchie brune e puntini sopra il foglio, senza toccarne
          i colori. Tre varianti: le macchie non si ripetono. Misure in unità del disegno del manifesto (largo 1122). */}
      {[12, 47, 83].map((seed, i) => (
        <filter key={seed} id={`aged-${i}`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".0045 .006" numOctaves="3" seed={seed} result="blotch" />
          <feColorMatrix in="blotch" values="0 0 0 0 .45  0 0 0 0 .27  0 0 0 0 .08  2.3 0 0 0 -1.25" />
          <feComposite in2="SourceGraphic" operator="in" result="stains" />
          <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="1" seed={seed + 1} result="grit" />
          <feColorMatrix in="grit" values="0 0 0 0 .3  0 0 0 0 .17  0 0 0 0 .05  0 7 0 0 -5.3" />
          <feComposite in2="SourceGraphic" operator="in" result="specks" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="stains" /><feMergeNode in="specks" /></feMerge>
        </filter>
      ))}
      <filter id="prop-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" /></filter>
      {/* stoffa e carta consumate: bordo sfilacciato (table.css: nastri, stendardo, foglietto) */}
      <filter id="frayed" x="-6%" y="-25%" width="112%" height="150%">
        <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="5" result="big" />
        <feDisplacementMap in="SourceGraphic" in2="big" scale="6" xChannelSelector="R" yChannelSelector="G" result="a" />
        <feTurbulence type="fractalNoise" baseFrequency="0.3" numOctaves="1" seed="9" result="fine" />
        <feDisplacementMap in="a" in2="fine" scale="2.500" xChannelSelector="G" yChannelSelector="R" />
      </filter>
      {/* stoffa a brandelli (nastri dei gruppi): bordo molto sfilacciato e qualche buco dove la tela ha ceduto */}
      <filter id="tattered" x="-6%" y="-35%" width="112%" height="170%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="5" result="big" />
        <feDisplacementMap in="SourceGraphic" in2="big" scale="11" xChannelSelector="R" yChannelSelector="G" result="a" />
        <feTurbulence type="fractalNoise" baseFrequency="0.28" numOctaves="2" seed="9" result="fine" />
        <feDisplacementMap in="a" in2="fine" scale="5" xChannelSelector="G" yChannelSelector="R" result="b" />
        <feTurbulence type="fractalNoise" baseFrequency="0.05 0.12" numOctaves="2" seed="21" result="h" />
        <feColorMatrix in="h" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  9 0 0 0 -6.2" result="holes" />
        <feComposite in="b" in2="holes" operator="out" />
      </filter>
      {/* contorni che tremano un po', come disegnati a mano */}
      <filter id="wobbly" x="-15%" y="-15%" width="130%" height="130%">
        <feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="3" />
        <feDisplacementMap in="SourceGraphic" scale="3.500" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      {/* come sopra, più la tinta chiazzata di chiaro e di scuro: solo per superfici consumate (cuoio del libro) */}
      <filter id="painted" x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="3" result="wobble" />
        <feDisplacementMap in="SourceGraphic" in2="wobble" scale="4" xChannelSelector="R" yChannelSelector="G" result="shape" />
        <feTurbulence type="fractalNoise" baseFrequency=".022 .06" numOctaves="3" seed="8" result="mottle" />
        <feColorMatrix in="mottle" values="0 0 0 0 .1  0 0 0 0 .04  0 0 0 0 .08  -1.5 0 0 0 .78" result="dark" />
        <feComposite in="dark" in2="shape" operator="in" result="darkIn" />
        <feColorMatrix in="mottle" values="0 0 0 0 1  0 0 0 0 .86  0 0 0 0 .6  0 1.5 0 0 -.72" result="lite" />
        <feComposite in="lite" in2="shape" operator="in" result="liteIn" />
        <feMerge><feMergeNode in="shape" /><feMergeNode in="darkIn" /><feMergeNode in="liteIn" /></feMerge>
      </filter>
      <Chamberstick x={1474} y={170} r={-20} />
      <Mug x={1462} y={372} r={-38} />
      <Book x={1466} y={590} r={9} onClick={onRules} />
      <Candle x={1318} y={786} r={40} />
      <Candle x={462} y={786} r={-70} />
      <Coin x={640} y={778} r={20} />
      <Coin x={668} y={794} r={-50} />
      <Coin x={742} y={782} r={110} />
      <Coin x={1150} y={790} r={70} />
      <Coin x={1408} y={742} r={-15} />
    </svg>
  );
}
