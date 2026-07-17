export type Section = { heading: string; paragraphs: string[]; figure?: string };
export type Article = {
  id: string;
  title: string;
  tagline: string;
  minutes: number;
  sections: Section[];
};
export type Explainer = { id: string; title: string; tagline: string; blurb: string };
export type Film = { title: string; source: string; url: string; blurb: string };

export const articles: Article[] = [
  {
    id: "why-safe",
    title: "Why flying is this safe",
    tagline: "The record, the engineering and the habits behind it.",
    minutes: 4,
    sections: [
      {
        heading: "Start with the record",
        paragraphs: [
          "Commercial aviation is, by a wide margin, the safest way humans have found to travel long distances. Airlines operate on the order of a hundred thousand flights every day, and whole years now pass in which large regions of the world record no fatal jet accidents at all.",
          "One long-running MIT analysis put the risk for passengers in the safest parts of the world at roughly one fatal accident per ten-million-plus boardings. At that rate, a person could board a flight every single day for tens of thousands of years before the odds caught up with them. The most dangerous part of most journeys by air is, statistically, the drive to the airport."
        ]
      },
      {
        heading: "Nothing important exists only once",
        paragraphs: [
          "An airliner is designed on a simple principle: any single thing can fail without the flight being in danger. There are duplicate hydraulic systems, duplicate electrical systems, duplicate flight computers and duplicate instruments, often with a third backup behind the second.",
          "Each engine on a twin-engine airliner can fly and climb the aircraft by itself. Before every single departure, the crew's performance figures already assume an engine could quit at the worst possible moment of the take-off roll — and the aircraft is loaded, flapped and powered so that it climbs away safely anyway."
        ]
      },
      {
        heading: "Tested far beyond the worst day",
        paragraphs: [
          "Certification is deliberately brutal. Wings are bent upwards in test rigs to one and a half times the highest load ever expected in service — far past anything weather can produce — before a design is approved. Engines are certified by running them while ice, water and bird carcasses are fired into them.",
          "The aircraft you board has been shaken, frozen, soaked, overloaded and abused in testing in ways no real flight will ever approach."
        ]
      },
      {
        heading: "An industry that learns in public",
        paragraphs: [
          "Aviation treats every surprise as homework. Incidents — even minor ones with no damage and no injuries — are investigated, and the findings are shared across airlines, manufacturers and countries. Checklists and training worldwide are updated because of a lesson learned on a single flight years ago, somewhere else.",
          "Very few industries improve like this. It is why each decade of flying has been safer than the one before it."
        ]
      },
      {
        heading: "What this means for your flight",
        paragraphs: [
          "Your aircraft was designed, built, maintained, dispatched and crewed inside that system. None of it depends on you feeling calm, and none of it is changed by your anxiety.",
          "No human activity is perfectly safe, and this app will not pretend otherwise. But the honest picture is this: you are taking part in one of the most carefully protected activities in modern life."
        ]
      }
    ]
  },
  {
    id: "takeoff-steps",
    title: "Take-off, step by step",
    tagline: "What the crew is doing during each sound and surge.",
    minutes: 5,
    sections: [
      {
        heading: "Before the runway",
        figure: "takeoff-profile",
        paragraphs: [
          "Nothing about a take-off is improvised. Before the aircraft moves, the crew has computed exact performance figures for today's weight, runway, wind and temperature: which flap setting, how much thrust, which speeds. The take-off is then briefed aloud, including exactly what each pilot will do if anything unusual happens.",
          "By the time you feel the aircraft turn onto the runway, the next few minutes have already been decided, spoken out loud and agreed."
        ]
      },
      {
        heading: "The roll",
        paragraphs: [
          "The engines are brought up in a controlled sequence — often stabilised at moderate power first, then set to take-off thrust. That is the surge that presses you into the seat. Loud is normal here: the engines are doing exactly what they were sized to do.",
          "As speed builds, the pilots cross-check their instruments aloud. The speeds that matter were calculated before departure, so the big decisions of a take-off are pre-made, not taken in the moment."
        ]
      },
      {
        heading: "Lift-off and the first climb",
        paragraphs: [
          "At the calculated speed, the pilot raises the nose smoothly and the wings take the aircraft's weight. Airliners climb at a modest pitch — typically around fifteen degrees — though your inner ear will insist it is far steeper.",
          "Once the aircraft is definitely climbing, the landing gear is raised. The thumps and rumbles under the floor are the gear folding into its bays and the doors closing over it. It is one of the loudest routine noises on the aircraft, and it means everything is proceeding to plan."
        ]
      },
      {
        heading: "The quiet moment",
        paragraphs: [
          "Around a thousand to fifteen hundred feet, take-off thrust is reduced to climb thrust. The engines suddenly sound quieter and you may feel a gentle easing or sinking sensation.",
          "This moment surprises many nervous flyers, so it is worth saying plainly: the power reduction is deliberate, planned and routine. It protects the engines and reduces noise over neighbourhoods. The aircraft is still climbing the entire time."
        ]
      },
      {
        heading: "Cleaning up and settling down",
        paragraphs: [
          "Next the aircraft accelerates and the flaps retract in stages — you may hear whirring and feel small changes in the aircraft's attitude as the wing changes shape for faster flight. Turns in this phase are simply the departure route: navigation, not avoidance.",
          "By about ten minutes in, the aircraft is established in a quiet, steady climb. Everything after this is calmer than what you have already been through."
        ]
      }
    ]
  },
  {
    id: "sounds",
    title: "Sounds and sensations, decoded",
    tagline: "Chimes, thumps, whirrs and that sinking feeling.",
    minutes: 4,
    sections: [
      {
        heading: "Why your senses exaggerate",
        figure: "pitch-illusion",
        paragraphs: [
          "Your inner ear cannot tell the difference between tilting backwards and accelerating forwards — it simply adds them together. During take-off you get both at once, so a fifteen-degree climb can genuinely feel like forty-five degrees. This is a well-known illusion that pilots are specifically trained to ignore in favour of their instruments.",
          "With no visual horizon — at night, or in cloud — the illusion gets stronger. If the climb feels impossibly steep, that is your inner ear being fooled, not the aircraft misbehaving."
        ]
      },
      {
        heading: "The mechanical noises",
        paragraphs: [
          "Thumps and rumbles just after lift-off are the landing gear retracting and its doors closing. Whirring or groaning sounds are usually flaps moving, or hydraulic pumps doing their job — on some aircraft one pump famously sounds like a barking dog, and it is completely normal.",
          "These systems are loud because they are big and powerful, not because anything is wrong. Crews hear them dozens of times a week without a second thought."
        ]
      },
      {
        heading: "Engine sound changes",
        paragraphs: [
          "The engine note changes many times in a normal flight: louder for take-off, quieter for the climb reduction, adjusting through level-offs and turns. Most changes on an otherwise routine flight are commanded by the crew or autothrottle; a sound by itself cannot diagnose what is happening.",
          "Most of the time, quieter simply means the hardest work is done. If a sound worries you, ask a cabin crew member rather than trying to interpret it alone."
        ]
      },
      {
        heading: "Chimes and lights",
        paragraphs: [
          "Cabin chimes are mostly ordinary telephone calls between crew stations, or the seatbelt sign switching. They are not coded emergency signals.",
          "If you find yourself monitoring the cabin for clues, watch the crew instead: their unhurried movement is the most honest indicator on the aircraft."
        ]
      },
      {
        heading: "The sinking feelings",
        paragraphs: [
          "Brief floating or sinking sensations come from routine thrust reductions, level-offs and small ripples in the air. Your body senses the change in acceleration and dramatises it: a movement of a few feet can feel like a plunge.",
          "The wings do not stop working during a bump or a dip. Lift comes from speed through the air, and that speed is constantly maintained."
        ]
      }
    ]
  },
  {
    id: "turbulence",
    title: "Turbulence, in honest terms",
    tagline: "Uncomfortable, yes. Built and operated with wide margins.",
    minutes: 4,
    sections: [
      {
        heading: "What it actually is",
        paragraphs: [
          "Air is a fluid, with currents, waves and eddies like a river. Turbulence is the aircraft riding across moving air — the same experience as a boat crossing chop. The aircraft is not being struck by anything; it is floating in something that moves."
        ]
      },
      {
        heading: "A comfort problem, not a structural one",
        paragraphs: [
          "Modern airliners are certified for loads far beyond the strongest turbulence encountered in decades of service, and the wings are designed to flex — flexing is the design working, not failing.",
          "The honest part: turbulence injuries do happen, and they almost always involve people who were not wearing a seatbelt. That is why crews take it seriously. Their concern is people and coffee pots moving around the cabin — not the aircraft staying in the sky."
        ]
      },
      {
        heading: "What the crew is doing about it",
        paragraphs: [
          "Before and during your flight, the crew has forecast charts, reports from aircraft just ahead on the same route, and weather radar for storm cells. In bumps, they fly a designed turbulence-penetration speed and often request a different altitude purely for comfort.",
          "When pilots change course or height in bumpy air, they are optimising your ride, not escaping a threat."
        ]
      },
      {
        heading: "How big are the movements, really?",
        figure: "turbulence-scale",
        paragraphs: [
          "In ordinary turbulence the aircraft's altitude typically varies by a few feet to a few tens of feet — while your body reports something far more dramatic. Watch the surface of a drink in moderate bumps: it trembles, it does not leap.",
          "None of this can promise you a smooth ride, and \"no reports nearby\" never means \"no bumps\". What it can promise is context: bumpy and unsafe are different things."
        ]
      },
      {
        heading: "What you can do",
        paragraphs: [
          "Keep your belt comfortably fastened whenever you are seated — that removes almost all of the real risk. Then work on comfort: lengthen your exhale, drop your shoulders, and let your body sway with the motion rather than bracing against it.",
          "Bracing tells your brain there is an emergency. Swaying tells it you are on a bumpy road, which is the truth."
        ]
      }
    ]
  },
  {
    id: "lift",
    title: "Why a plane wants to fly",
    tagline: "Lift is ordinary physics, working every second.",
    minutes: 3,
    sections: [
      {
        heading: "Air is a real substance",
        paragraphs: [
          "At speed, air stops feeling like nothing and starts behaving like something close to solid. Hold a hand out of a car window at motorway speed and feel how hard the air pushes. An airliner meets the air at three to five times that speed — the wings are pressing against something genuinely substantial."
        ]
      },
      {
        heading: "How the wing makes lift",
        figure: "lift-deflection",
        paragraphs: [
          "A wing's shape and angle deflect an enormous mass of air downwards. Push air down, and the air pushes the wing up — the same law of motion that makes a rowing oar work. Every second in flight, the wings of an airliner are throwing tonnes of air toward the ground.",
          "Lift grows rapidly with speed, which is what the take-off roll is for: building the airflow until the wings produce more lift than the aircraft weighs. Lift-off is not a leap; it is the moment the physics tips in your favour and stays there."
        ]
      },
      {
        heading: "Flying is the stable state",
        paragraphs: [
          "A trimmed airliner is not balanced on a knife-edge. It is designed to be stable: nudged by a gust, it naturally returns toward its original path, like a keeled boat righting itself. Staying in the air is what the machine does by default; the pilots' job is mostly deciding where it goes."
        ]
      },
      {
        heading: "Even without engines",
        paragraphs: [
          "The wings do not need engine power to make lift — they need airflow. From cruising altitude, an airliner with no engine thrust at all could glide well over a hundred kilometres, under full control, which would give the crew twenty minutes or more and a wide choice of airports.",
          "Losing even one engine is rare enough that most pilots never experience it outside the simulator. The point of knowing this is not that it will happen; it is that even the scenario anxiety reaches for has a calm answer."
        ]
      }
    ]
  },
  {
    id: "crew",
    title: "The people flying you",
    tagline: "Training, checklists and a job built on rehearsal.",
    minutes: 4,
    sections: [
      {
        heading: "Two pilots, one system",
        paragraphs: [
          "Both pilots on your flight are fully qualified to fly the aircraft alone. They work as a cross-checking pair: one flies, one monitors, and every important action is announced and confirmed. Below ten thousand feet the flight deck is kept 'sterile' — no conversation except the job in front of them.",
          "During take-off, they are not hoping things go well. They are following a script they briefed out loud minutes earlier."
        ]
      },
      {
        heading: "Rehearsed until it is boring",
        paragraphs: [
          "Airline pilots return to the simulator roughly every six months for their whole career, and the sessions are deliberately worse than real life: engine failures at the worst moment, foul weather, system faults stacked together. They practise these until the responses are calm and automatic.",
          "Most pilots fly an entire career without a single real engine failure — yet they have handled hundreds of simulated ones. Whatever moment worries you, they have rehearsed it more times than you have imagined it."
        ]
      },
      {
        heading: "Checklists, not memory",
        paragraphs: [
          "Aviation learned long ago not to trust human memory under pressure, however experienced. Everything that matters is on a checklist, read and confirmed aloud. Routine is not complacency — routine is the achievement."
        ]
      },
      {
        heading: "Beyond the flight deck",
        paragraphs: [
          "Your cabin crew are safety professionals first, trained and tested on evacuation, first aid and fire. Behind the scenes, a licensed engineer signed for the aircraft's condition before departure, a dispatcher planned the route and fuel, and air traffic controllers keep protected space around you the whole way.",
          "Dozens of people are quietly responsible for this flight. Not one of them is relying on luck."
        ]
      },
      {
        heading: "What today looks like from the front",
        paragraphs: [
          "For the crew, this flight is a normal day in a deeply familiar workplace. Their calm is not bravado and not ignorance — it is what expertise looks like from the inside. You are allowed to borrow it."
        ]
      }
    ]
  },
  {
    id: "your-body",
    title: "What your body is doing",
    tagline: "Why the fear feels so physical, and how to settle it.",
    minutes: 4,
    sections: [
      {
        heading: "An alarm, not a verdict",
        paragraphs: [
          "Fear of flying is mostly your threat system reacting to strangeness: odd sensations, unfamiliar noises, no control and no easy exit. The alarm releases adrenaline, and adrenaline is physical — a faster heart, a tight chest, tingling, a hyper-alert mind scanning for evidence.",
          "None of those feelings measure the aircraft. They measure your alarm system. 'This is anxiety, not evidence' is not a slogan; it is an accurate description of the signal."
        ]
      },
      {
        heading: "Why it spikes at take-off",
        paragraphs: [
          "Take-off concentrates almost all of the flight's novel sensations — noise, acceleration, tilt, mechanical clunks — into ten minutes, right after the moment of commitment when the doors close. It is completely reasonable that this is the peak. It is also why the peak passes: the supply of new sensations runs out."
        ]
      },
      {
        heading: "Work with the wave",
        paragraphs: [
          "Adrenaline is metabolised in minutes once the alarm stops being re-triggered, so the job is to ride the wave without feeding it. Breathe out longer than you breathe in — a slow six-second exhale stimulates the nerve that calms your heart rate. Unclench your jaw, drop your shoulders, open your hands.",
          "Then name what you feel, precisely: 'my chest is tight, my hands are tingling — that is adrenaline'. Naming moves the experience from the alarm system to the thinking system, and the thinking system knows you are safe."
        ]
      },
      {
        heading: "Give your brain a job",
        paragraphs: [
          "Attention is limited, and you can spend it deliberately. Reading — including this — counting backwards, following the app's timeline, pressing your feet into the floor and describing the texture: these are not tricks to hide from fear, they are ways to occupy the machinery fear needs to run.",
          "Distraction has a bad reputation it does not deserve. During a spike, it is a legitimate, evidence-backed tool."
        ]
      },
      {
        heading: "Beyond today",
        paragraphs: [
          "Some fear of flying is extremely common — a large share of passengers feel at least uneasy, and a significant minority feel real fear. If it limits your life, this is one of the most treatable anxieties there is: airline-run fear-of-flying courses and cognitive behavioural therapy both have strong track records.",
          "Today, though, you only need to get through ten minutes — and you have help for that."
        ]
      }
    ]
  },
  {
    id: "landing",
    title: "Landing, step by step",
    tagline: "The descent, the noises on approach, and why firm is fine.",
    minutes: 5,
    sections: [
      {
        heading: "Planned an hour ahead",
        paragraphs: [
          "The descent is not a reaction — it is an appointment. Long before you feel the nose dip, the crew has calculated the exact point to leave cruise so the aircraft can coast down efficiently, briefed the arrival aloud, checked the weather and chosen alternatives in case the picture changes.",
          "Like the take-off, the landing is decided and spoken out loud before it is flown."
        ]
      },
      {
        heading: "Coming down",
        paragraphs: [
          "For much of the descent the engines sit near idle — the aircraft is gliding down its planned path with power in easy reserve. If it suddenly seems very quiet, that is the plan working, not power being lost.",
          "A deep rumble with a slight shudder is often the speedbrakes: panels raised on top of the wings to help the aircraft slow down or come down a little quicker when air traffic control asks. Deliberate, controlled, routine."
        ]
      },
      {
        heading: "Getting dressed for landing",
        paragraphs: [
          "Close to the airport the aircraft slows and reshapes itself: flaps extend in stages with whirrs and small pitch changes, and a few miles out the landing gear comes down with a clunk and a noticeable increase in wind noise. The cabin gets louder precisely because everything is going normally.",
          "Turns on approach are the arrival route or spacing behind other traffic — the aircraft is being fitted into a queue, not hunting for the runway."
        ]
      },
      {
        heading: "The last minute",
        paragraphs: [
          "Over the runway the pilot raises the nose slightly and lets the wheels meet the ground. A firm touchdown is often intentional — on wet or short runways, planting the wheels positively is the correct technique, not a mistake.",
          "The roar after touchdown is reverse thrust and the spoilers spoiling the wing's lift so the brakes can grip. It is the loudest part of a completely normal arrival."
        ]
      },
      {
        heading: "If the aircraft climbs away instead",
        paragraphs: [
          "Occasionally an aircraft approaches, then powers up and climbs away. This is a go-around: a standard, practised manoeuvre flown because something — spacing, wind, an occupied runway — did not meet the crew's criteria.",
          "A go-around is a safety decision, not evidence that the aircraft was out of control. The crew may fly another approach, wait for conditions to improve or divert to another airport."
        ]
      }
    ]
  },
  {
    id: "cruise",
    title: "Cruise, the quiet hours",
    tagline: "What the crew and autopilot are actually doing up there.",
    minutes: 3,
    sections: [
      {
        heading: "What the autopilot actually is",
        paragraphs: [
          "The autopilot is not a mystery box flying the plane while everyone relaxes. It is a precision tool that holds the path the pilots have programmed and monitored — like cruise control, but supervised continuously by two professionals whose job is to manage it, question it and take over the moment they prefer.",
          "Automation flies the aircraft smoothly; the pilots fly the situation."
        ]
      },
      {
        heading: "Why the engine note still changes",
        paragraphs: [
          "Even in cruise you will hear small changes: gentle power adjustments, a slow climb to a higher level as fuel burns off and the aircraft gets lighter, a heading change from air traffic control. Each one is an instruction being carried out.",
          "A gentle bank in the middle of nowhere is almost always a waypoint on the airway — the route was never a perfectly straight line."
        ]
      },
      {
        heading: "What the pilots are doing",
        paragraphs: [
          "Cruise is a rhythm of checks: fuel against the plan at each waypoint, weather ahead, the nearest suitable airports as they slide by, radio handovers between control centres. It is deliberately unexciting — aviation engineered the excitement out on purpose.",
          "If the seatbelt sign comes on, it usually means the crew has ride reports from aircraft ahead and is being early and cautious, not that something has gone wrong."
        ]
      }
    ]
  },
  {
    id: "worries",
    title: "Common worries, honestly answered",
    tagline: "Doors, lightning, 'air pockets', fuel and the other classics.",
    minutes: 5,
    sections: [
      {
        heading: "Could a door open in flight?",
        paragraphs: [
          "No. Cabin doors are plug-type: they are larger than their frames and seal from the inside, so cabin pressure pushes them shut with a force of several tonnes at altitude. No person can overcome that, whatever they do with the handle. The scenario your imagination offers is physically unavailable."
        ]
      },
      {
        heading: "What about lightning?",
        paragraphs: [
          "Airliners are struck by lightning roughly once a year each on average, usually without passengers even being sure it happened. The aircraft's skin conducts the strike around the outside and back into the air; fuel systems are specifically shielded and tested for it.",
          "Crews still avoid thunderstorms by a wide margin — but for the bumps and hail inside them, not because a strike endangers the aircraft."
        ]
      },
      {
        heading: "Do 'air pockets' exist?",
        paragraphs: [
          "No — there are no holes in the sky, and an aircraft cannot fall into a vacuum, because there isn't one. What that phrase describes is ordinary rising and sinking air, which the aircraft rides through with altitude changes usually measured in feet or tens of feet. The wings never stop flying during a bump."
        ]
      },
      {
        heading: "The wings are bending!",
        paragraphs: [
          "They are supposed to. Wing flex absorbs bumps the way a car's suspension absorbs a rough road — a rigid wing would give a far harsher ride. In certification tests, wings are bent to extremes far beyond anything weather produces, and modern wings can flex by metres before approaching any limit."
        ]
      },
      {
        heading: "What if both engines failed?",
        paragraphs: [
          "Losing both engines is extraordinarily rare — engines have separate fuel, separate systems and separate everything precisely so problems cannot spread. Even one engine failing is a once-in-many-careers event.",
          "And even then, the aircraft glides under full control for well over a hundred kilometres from cruise, and crews rehearse exactly this in the simulator. The famous cases are famous because the aircraft remained flyable and the training worked."
        ]
      },
      {
        heading: "Could the fuel run out?",
        paragraphs: [
          "Fuel is planned by law, not by hope: enough for the destination, plus an alternate airport, plus contingency, plus a final reserve that must remain untouched. If delays eat into the plan, the crew simply diverts early. Running the tanks low is not a risk that is quietly accepted anywhere in the system."
        ]
      },
      {
        heading: "What if a pilot is taken ill?",
        paragraphs: [
          "There are two pilots precisely so that either one can operate the flight if the other becomes unwell, and crews train for that handover. Cabin crew have medical training, many airlines can contact medical support from the air, and the flight can divert so the person receives care."
        ]
      }
    ]
  },
  {
    id: "weather",
    title: "Weather, and why your flight still goes",
    tagline: "Wind, rain, storms — and the cold maths of the decision.",
    minutes: 4,
    sections: [
      {
        heading: "The decision is made coldly",
        paragraphs: [
          "Dispatchers and the captain work from hard numbers — visibility minima, wind limits and runway condition reports — using legal and published limits. Boarding means the available information was acceptable at that stage; crews keep reassessing and can still delay, return or divert if conditions change.",
          "The schedule never outranks the limits. Delays and cancellations are the proof."
        ]
      },
      {
        heading: "Wind is the aircraft's element",
        paragraphs: [
          "Aircraft are designed to operate in moving air, and steady wind is not automatically hazardous. Crews calculate wind components against aircraft, runway and operator limits, and pilots regularly practise crosswind landings.",
          "A wing dipping and rising on a gusty approach is the pilot actively flying — each wobble you feel is a correction already made. Passive passengers feel the gust; the pilot has already answered it."
        ]
      },
      {
        heading: "Rain, snow and ice",
        paragraphs: [
          "Rain does not trouble a jet engine — certification involves drenching them deliberately. On winter mornings, the de-icing spray is a planned procedure with tested fluids and calculated protection times, and runway friction is measured and reported so the crew's landing figures use today's actual surface, not an assumption."
        ]
      },
      {
        heading: "Thunderstorms are avoided, not braved",
        paragraphs: [
          "Every airliner carries weather radar, and crews route around storm cells by miles — with air traffic control expecting and approving the detours. If you can see towering clouds out of the window, the crew saw them on radar long before.",
          "Holding patterns, reroutes and 'we're just waiting for a slot' announcements are the sound of a system that would rather be late than uncomfortable. A delay is the safety system working in front of you."
        ]
      }
    ]
  },
  {
    id: "atc",
    title: "The invisible escort",
    tagline: "Air traffic control, radar and the layers watching your flight.",
    minutes: 3,
    sections: [
      {
        heading: "Never actually alone",
        paragraphs: [
          "From pushback to the arrival gate, your flight is continuously watched and spoken to: ground control, tower, departure, en-route centres, approach — each handing the flight to the next like runners in a relay. There is no stretch of an airline flight where nobody is responsible for it."
        ]
      },
      {
        heading: "Protected space",
        paragraphs: [
          "Controllers keep aircraft apart with formal separation standards — typically several kilometres laterally or a thousand feet vertically — and their radar displays alert them long before those margins are approached. The sky around your aircraft is not shared space; it is reserved.",
          "If you spot another aircraft out of the window, it is there because the system placed it there, at a distance the system chose."
        ]
      },
      {
        heading: "The automatic backstop",
        paragraphs: [
          "Behind the humans sits TCAS, a system where aircraft electronically talk to each other directly. If two aircraft were ever to get too close, both crews receive coordinated, opposite instructions — one climbs, one descends — automatically and instantly. It is a final layer that is almost never needed, standing behind layers that already work.",
          "Controllers, like pilots, are licensed professionals with strict training, rest rules and constant oversight. Calm voices are a job requirement."
        ]
      }
    ]
  }
];

export const explainers: Explainer[] = [
  {
    id: "takeoff-motion",
    title: "A normal take-off, animated",
    tagline: "The whole first climb, in half a minute.",
    blurb: "A slow loop of the first ten minutes: the roll, lift-off, the gear thumps, the deliberate power reduction, the flap whirrs and the settled climb. Angles and positions are illustrative, not to scale — the point is the order, and that every step is planned."
  },
  {
    id: "turbulence-motion",
    title: "Riding moving air",
    tagline: "Why bumps feel bigger than they are.",
    blurb: "Even in bumpy air, an airliner rides inside a narrow ribbon of sky, held there by lift, stability and its crew. The movement your body reports is real — and far smaller than it feels. Illustrative, not to scale."
  }
];

export const films: Film[] = [
  {
    title: "Mentour Pilot",
    source: "YouTube channel",
    url: "https://www.youtube.com/@MentourPilot",
    blurb: "An airline training captain explains procedures, incidents and why the system is safe — calm, detailed and honest."
  },
  {
    title: "Captain Joe",
    source: "YouTube channel",
    url: "https://www.youtube.com/@flywithcaptainjoe",
    blurb: "Short, friendly explainers of everyday flying: the sounds, the procedures and what the crew is doing right now."
  },
  {
    title: "Flying with Confidence",
    source: "British Airways programme",
    url: "https://flyingwithconfidence.com",
    blurb: "The long-running airline course for nervous flyers, taught by BA pilots and psychologists, with books and courses."
  },
  {
    title: "Fearless Flyer",
    source: "easyJet programme",
    url: "https://www.fearlessflyer.easyjet.com",
    blurb: "easyJet's fear-of-flying programme, with video modules from pilots aimed specifically at anxious passengers."
  }
];
