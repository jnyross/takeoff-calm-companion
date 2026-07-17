import type { ReactElement } from "react";

function TakeoffScene() {
  return (
    <div className="scene scene-takeoff" role="img" aria-label="Animated diagram of a normal take-off: roll, lift-off, gear retraction, power reduction, flap retraction and steady climb">
      <svg viewBox="0 0 340 170" className="scene-art" aria-hidden="true">
        <line x1="10" y1="150" x2="330" y2="150" className="fig-line" />
        <rect x="10" y="147" width="86" height="5" rx="2" className="fig-runway" />
        <path d="M20 148 C 90 148, 150 142, 190 116 C 230 90, 275 60, 326 32" className="scene-dashed" />
      </svg>
      <span className="scene-plane" aria-hidden="true">✈</span>
      <ul className="scene-captions">
        <li>Power set. That push into your seat is planned acceleration.</li>
        <li>Lift-off. The wings are now carrying everything, with plenty to spare.</li>
        <li>Thumps under the floor: the wheels are folding away.</li>
        <li>The engines go quieter — a deliberate reduction. Still climbing.</li>
        <li>Whirring: the flaps slide in as speed builds.</li>
        <li>Steady climb. The busiest part is already behind you.</li>
      </ul>
    </div>
  );
}

function TurbulenceScene() {
  return (
    <div className="scene scene-turb" role="img" aria-label="Animated diagram of an aircraft riding gentle waves of moving air inside a narrow band of sky">
      <svg viewBox="0 0 340 170" className="scene-art" aria-hidden="true">
        <line x1="16" y1="48" x2="324" y2="48" className="fig-dash" />
        <line x1="16" y1="112" x2="324" y2="112" className="fig-dash" />
        <path d="M16 92 C 46 84, 66 100, 96 92 C 126 84, 146 100, 176 92 C 206 84, 226 100, 256 92 C 286 84, 306 100, 324 92" className="scene-wave" />
        <path d="M16 76 C 46 68, 66 84, 96 76 C 126 68, 146 84, 176 76 C 206 68, 226 84, 256 76 C 286 68, 306 84, 324 76" className="scene-wave scene-wave-faint" />
        <text x="20" y="40" className="fig-text">A few tens of feet — magnified to be visible</text>
        <text x="20" y="128" className="fig-text fig-faint">The aircraft stays inside this ribbon, held there by lift and stability</text>
      </svg>
      <span className="scene-plane" aria-hidden="true">✈</span>
      <ul className="scene-captions">
        <li>Moving air lifts and lowers the aircraft a little, like chop under a boat.</li>
        <li>Your inner ear multiplies each movement — the drama is in the sensing.</li>
        <li>In ordinary turbulence the wings keep producing lift. Belt on, shoulders down, exhale slowly.</li>
      </ul>
    </div>
  );
}

export const scenes: Record<string, ReactElement> = {
  "takeoff-motion": <TakeoffScene />,
  "turbulence-motion": <TurbulenceScene />
};
