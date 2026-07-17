import type { ReactElement } from "react";

function TakeoffProfileArt() {
  return (
    <svg viewBox="0 0 340 160" className="figure-svg" role="img" aria-label="Diagram of a normal take-off profile: roll, lift-off, gear up, power reduction, flaps in, steady climb">
      <line x1="12" y1="138" x2="328" y2="138" className="fig-line" />
      <rect x="12" y="135" width="92" height="5" rx="2" className="fig-runway" />
      <path d="M20 136 C 90 136, 150 132, 190 108 C 230 84, 275 55, 326 28" className="fig-curve" />
      <circle cx="30" cy="136" r="3" className="fig-dot" />
      <text x="30" y="126" textAnchor="middle" className="fig-text">Power set</text>
      <circle cx="140" cy="130" r="3" className="fig-dot" />
      <text x="140" y="150" textAnchor="middle" className="fig-text">Lift-off</text>
      <circle cx="190" cy="108" r="3" className="fig-dot" />
      <text x="190" y="97" textAnchor="middle" className="fig-text">Gear up</text>
      <circle cx="228" cy="86" r="3" className="fig-dot" />
      <text x="234" y="104" textAnchor="middle" className="fig-text">Engines quieter</text>
      <circle cx="266" cy="62" r="3" className="fig-dot" />
      <text x="262" y="51" textAnchor="middle" className="fig-text">Flaps in</text>
      <circle cx="316" cy="32" r="3" className="fig-dot" />
      <text x="300" y="20" textAnchor="middle" className="fig-text">Steady climb</text>
      <text x="326" y="155" textAnchor="end" className="fig-text fig-faint">Not to scale</text>
    </svg>
  );
}

function LiftDeflectionArt() {
  return (
    <svg viewBox="0 0 340 160" className="figure-svg" role="img" aria-label="Diagram of a wing deflecting air downwards, producing lift upwards">
      <defs>
        <marker id="fig-arrow-calm" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0 L8 4 L0 8 Z" className="fig-arrowhead" />
        </marker>
      </defs>
      <path d="M104 80 C 134 62, 196 58, 244 76 C 202 90, 142 92, 104 80 Z" className="fig-wing" />
      <line x1="22" y1="64" x2="86" y2="66" className="fig-flow" markerEnd="url(#fig-arrow-calm)" />
      <line x1="22" y1="80" x2="86" y2="80" className="fig-flow" markerEnd="url(#fig-arrow-calm)" />
      <line x1="22" y1="96" x2="86" y2="94" className="fig-flow" markerEnd="url(#fig-arrow-calm)" />
      <line x1="252" y1="84" x2="306" y2="104" className="fig-flow" markerEnd="url(#fig-arrow-calm)" />
      <line x1="248" y1="94" x2="296" y2="118" className="fig-flow" markerEnd="url(#fig-arrow-calm)" />
      <line x1="172" y1="56" x2="172" y2="20" className="fig-strongline" markerEnd="url(#fig-arrow-calm)" />
      <text x="180" y="26" className="fig-text fig-strongtext">Lift</text>
      <text x="238" y="132" className="fig-text">Air pushed down</text>
      <text x="22" y="52" className="fig-text">Fast-moving air</text>
      <text x="326" y="152" textAnchor="end" className="fig-text fig-faint">Not to scale</text>
    </svg>
  );
}

function PitchIllusionArt() {
  return (
    <svg viewBox="0 0 340 150" className="figure-svg" role="img" aria-label="Diagram comparing the actual fifteen-degree climb angle with the much steeper angle the inner ear reports">
      <g transform="translate(90,72)">
        <line x1="-58" y1="0" x2="58" y2="0" className="fig-dash" />
        <g transform="rotate(-15)">
          <line x1="-48" y1="0" x2="44" y2="0" className="fig-strongline" />
          <polygon points="52,0 42,-5 42,5" className="fig-arrowhead" />
        </g>
        <text x="0" y="46" textAnchor="middle" className="fig-text fig-strongtext">Actual climb: about 15°</text>
      </g>
      <g transform="translate(250,72)">
        <line x1="-58" y1="0" x2="58" y2="0" className="fig-dash" />
        <g transform="rotate(-45)">
          <line x1="-48" y1="0" x2="44" y2="0" className="fig-warnline" />
          <polygon points="52,0 42,-5 42,5" className="fig-warnhead" />
        </g>
        <text x="0" y="46" textAnchor="middle" className="fig-text">What your inner ear reports</text>
      </g>
      <text x="170" y="16" textAnchor="middle" className="fig-text">Same moment, two readings</text>
    </svg>
  );
}

function TurbulenceScaleArt() {
  return (
    <svg viewBox="0 0 340 170" className="figure-svg" role="img" aria-label="Diagram showing that turbulence movements of a few tens of feet are a tiny ribbon compared with cruising altitude">
      <line x1="46" y1="18" x2="46" y2="152" className="fig-line" />
      <text x="40" y="156" textAnchor="end" className="fig-text">0 ft</text>
      <text x="40" y="24" textAnchor="end" className="fig-text">35,000 ft</text>
      <rect x="41" y="28" width="10" height="7" className="fig-band" />
      <line x1="51" y1="28" x2="122" y2="38" className="fig-dash" />
      <line x1="51" y1="35" x2="122" y2="132" className="fig-dash" />
      <rect x="122" y="38" width="198" height="94" rx="10" className="fig-zoom" />
      <line x1="132" y1="58" x2="310" y2="58" className="fig-dash" />
      <line x1="132" y1="112" x2="310" y2="112" className="fig-dash" />
      <path d="M132 86 C 150 78, 164 94, 182 84 C 200 76, 214 92, 232 86 C 250 80, 266 90, 282 84 C 294 80, 302 86, 310 84" className="fig-curve" />
      <text x="221" y="52" textAnchor="middle" className="fig-text">A few feet to a few tens of feet — magnified to be visible</text>
      <text x="221" y="126" textAnchor="middle" className="fig-text fig-faint">The whole bar on the left is your cruising height</text>
    </svg>
  );
}

const figures: Record<string, { caption: string; art: ReactElement }> = {
  "takeoff-profile": {
    art: <TakeoffProfileArt />,
    caption: "The shape of a normal departure, not to scale. What matters is the order: roll, lift-off, gear, a deliberate power reduction, flaps in, then a long steady climb."
  },
  "lift-deflection": {
    art: <LiftDeflectionArt />,
    caption: "The wing meets a huge mass of fast-moving air and deflects it downwards; the air pushes the wing up in return. More speed means more lift, with a wide margin to spare."
  },
  "pitch-illusion": {
    art: <PitchIllusionArt />,
    caption: "During acceleration, your inner ear adds 'tilting back' and 'speeding up' together. A normal fifteen-degree climb can honestly feel two or three times steeper — the aircraft is on the left, your body is on the right."
  },
  "turbulence-scale": {
    art: <TurbulenceScaleArt />,
    caption: "Ordinary turbulence, drawn against the height you are flying at. The wiggles are magnified enormously just to be visible — typical movements are a few feet to a few tens of feet. Not to scale."
  }
};

export function Figure({ id }: { id: string }) {
  const figure = figures[id];
  if (!figure) return null;
  return (
    <figure className="reader-figure">
      {figure.art}
      <figcaption>{figure.caption}</figcaption>
    </figure>
  );
}
