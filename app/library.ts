export type Article = {
  id: string;
  title: string;
  tagline: string;
  minutes: number;
  sections: { heading: string; paragraphs: string[] }[];
};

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
          "The engine note will change many times in a normal flight: louder for take-off, quieter for the climb reduction, adjusting through level-offs and turns. Every change you hear is a command from the crew or the autothrottle, not the engines struggling.",
          "Quieter does not mean failing. Most of the time, quieter simply means the hardest work is done."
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
    tagline: "Uncomfortable, yes. A danger to the aircraft, essentially never.",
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
  }
];
