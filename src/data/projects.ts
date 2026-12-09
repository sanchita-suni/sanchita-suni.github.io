// Single source of truth for the Selected work section (home) and the All projects page.
// Both are rendered into the HTML at build time (see src/data/render.ts and vite.config.ts),
// so they work without JavaScript.
//
// Media: put files in public/work/<slug>/. By default a project uses poster.jpg (16:9, ~1600px)
// and loop.mp4 (silent, 5–10 s, H.264, < ~2 MB) when those files exist; `media` only needs
// `fit`, or a different poster file name. Projects without media use their `fallback`
// (default 'dots').
//
// Write text with straight apostrophes; they're rendered as curly ones.
// The five featured projects reuse their tagline as the list summary, and their `stack` is taken
// from the meta line and facts. TODO: confirm those stacks.

export type Category = 'Robotics' | 'Hardware' | 'Voice AI' | 'ML and vision' | 'Software';

export interface Project {
  slug: string;
  name: string;
  year: number;
  /** Shown on cards and pages, e.g. "Nov 2026". */
  date?: string;
  category: Category;
  /** More categories the project also belongs to (it shows under each filter). */
  also?: Category[];
  org?: 'Murf AI';
  /** Selected work order (1 = first; 1 to 3 get big cards). Omit if it isn't featured. */
  featured?: number;
  /** Small context line on the card. */
  meta: string;
  /** One line on the card and the page. */
  tagline: string;
  /** One line on the All projects list. */
  summary: string;
  /** Exactly 3 for cards (the first is the headline number). */
  facts?: { value: string; label: string }[];
  stack: string;
  links: {
    code?: string;
    story?: string;
    live?: string;
    demo?: string;
    video?: string;
    post?: string;
    manual?: string;
    paper?: string;
    results?: string;
    docs?: string;
  };
  /** Override a link button's label on the project page, e.g. { live: 'Open the radar app' }. */
  linkLabels?: Partial<Record<LinkKey, string>>;
  /**
   * True: the project has its own page at /projects/<slug>/, generated at build time from
   * src/templates/project.html, and every link to the project goes there.
   */
  page?: boolean;
  /**
   * Card and cover media. `fit: 'portrait'` shows vertical media centred in the 16:9 frame,
   * with a blurred, darkened copy filling the sides.
   */
  media?: {
    poster?: string;
    loop?: string;
    fit?: 'cover' | 'contain' | 'portrait';
    /** Credit shown small and muted under the project page's cover. */
    credit?: string;
    /** false: show the cover and card media in colour, without the duotone develop. */
    develop?: boolean;
  };
  /** Link-preview image (1200x630) in public/work/<slug>/; default: the poster. See npm run og:image. */
  og?: string;
  fallback?: 'waveform' | 'dots';

  // ── Project page (all optional; anything missing simply isn't rendered) ──
  /** What I did, e.g. "Prediction, planning and evaluation". Empty: the Role cell is hidden. */
  role?: string;
  /** `part`: what that teammate did, shown after their name. */
  team?: { size: number; context?: string; members?: { name: string; url?: string; part?: string }[] };
  /** e.g. "Simulation complete". */
  status?: string;
  /** "The idea". Wrap the key phrase in *asterisks* to set it in brushed gold. */
  question?: string;
  /** Flagship story, rendered in this order. A project with sections gets the flagship layout. */
  sections?: {
    why?: { heading: string; body: string[] };
    how?: { heading: string; body: string[]; figure?: Media };
    /**
     * `src`/`poster`: files in public/work/<slug>/. `youtube`: a video ID or URL (click to load).
     * `aspect: '9:16'` for vertical video (shown centred instead of full width).
     */
    video?: { src?: string; youtube?: string; poster?: string; caption?: string; aspect?: '16:9' | '9:16' };
    /**
     * `label` replaces "What broke". Table: the first column is labels; the last column is
     * "after" (bright), the others "before" (muted).
     */
    broke?: {
      label?: string;
      heading: string;
      body: string[];
      table?: { caption?: string; head: string[]; rows: string[][] };
      /** A figure after the text (and table), e.g. a results chart. */
      figure?: Media;
    };
    gallery?: Media[];
    next?: { body: string[] };
  };
  /** Short layout: "What it is" paragraphs, for a project page without `sections`. */
  about?: string[];
  /** Small honest notes, shown as "Fine print". */
  caveats?: string[];
  /** Not shown: other words the site search should find it by (what people might call it). */
  search?: string;
}

export type LinkKey = keyof Project['links'];

/**
 * An image on a project page. `src` is a file name in public/work/<slug>/ (or a full URL).
 * PNG/JPG files there get WebP copies automatically (scripts/make-web-images.mjs).
 * An .mp4 `src` is shown as a silent loop (like a GIF), with `poster` as its still.
 */
export interface Media {
  src: string;
  alt: string;
  caption?: string;
  /** 'contain' puts the image on white (diagrams); 'cover' on dark green (screenshots, photos). */
  fit?: 'cover' | 'contain';
  /** For an .mp4 `src`: the still shown before it plays (and under reduced motion). */
  poster?: string;
  /**
   * An .svg `src` is written into the page inline (so it can use the site's fonts and colours).
   * `srcNarrow`: another .svg for phones (e.g. a diagram stacked vertically), used under 860px.
   */
  srcNarrow?: string;
  /**
   * true: on phones the image keeps a readable width and scrolls sideways, with a "scroll" hint,
   * instead of shrinking (for wide charts).
   */
  scroll?: boolean;
}

export const CATEGORIES: Category[] = ['Robotics', 'Hardware', 'Voice AI', 'ML and vision', 'Software'];

// Unconfirmed dates show only the year. Once you know the month, write it in, e.g. 'Jun 2026'
// (OpenClaw was probably June), and it appears on the card and orders the list.
export const FALL_DETECTION_DATE = 'Oct 2026';
export const OPENCLAW_DATE = 'Jun 2026';

const gh = (repo: string) => `https://github.com/${repo}`;

export const PROJECTS: Project[] = [
  {
    slug: 'predictive-catching-arm',
    page: true,
    name: 'Predictive Catching Arm',
    year: 2026,
    date: 'Nov 2026',
    category: 'Robotics',
    featured: 1,
    meta: 'Nov 2026. Simulation, UR5e, MATLAB. Team of 2.',
    tagline: 'Predicting the throw was easy. Catching it took three fixes.',
    summary: 'Predicting the throw was easy. Catching it took three fixes.',
    facts: [
      { value: '0% → 95%+', label: 'catch rate' },
      { value: '5 mm', label: 'prediction error' },
      { value: '3 fixes', label: 'no single one enough' },
    ],
    stack: 'MATLAB, Robotics System Toolbox, UR5e',
    links: { code: gh('sanchita-suni/Predictive-Catching-Arm') },
    // Media in public/work/predictive-catching-arm/, from the repo's media/ and figures/.
    // TODO: your role on the team (the Role cell stays hidden while this is empty).
    role: '',
    // TODO: teammates, e.g. members: [{ name: 'Name', url: 'https://www.linkedin.com/in/...' }]
    team: { size: 2, context: 'Robotics course, PES University', members: [] },
    status: 'Simulation complete',
    question: 'What if a robot arm could *catch what I throw*?',
    sections: {
      why: {
        heading: 'A whole robot problem in about one second.',
        body: [
          "I wanted to see the full chain work end to end, the way a real robot would have to: see the ball, predict where it's going, decide where to meet it, and get there in time. The ball gives you about a second for all of it.",
        ],
      },
      how: {
        heading: 'Watch, predict, choose, move, correct.',
        body: [
          "A simulated UR5e watches the first five noisy positions of a throw, standing in for a 3D camera, and fits the ball's flight.",
          'Instead of aiming for one fixed spot, it searches along the predicted path for the catch point that leaves the most time to spare, solving inverse kinematics for each candidate and checking how fast the arm can get there without breaking its joint limits.',
          'Mid-flight it takes a second look, re-predicts, and replans smoothly from wherever the arm actually is, without stopping.',
        ],
        figure: {
          src: 'fig_prediction_accuracy.png',
          alt: 'Median prediction error before and after the mid-flight correction',
          caption: 'A second look mid-flight cuts the catch-point error from about 20 cm to 5 mm.',
          fit: 'contain',
        },
      },
      video: {
        src: 'before_after.mp4',
        poster: 'before_after-poster.jpg',
        caption: 'Same throw, same sensor noise. Left: the original method misses. Right: the new one catches.',
      },
      broke: {
        heading: 'Version one predicted perfectly, and caught nothing.',
        body: [
          'The first version predicted the catch point to within 5 mm, and caught 0% of throws. Every miss was the arm being too slow or the point being out of reach. Worse, the mid-flight correction made it worse, because the arm had to stop before it could change course.',
          "Three changes fixed it: choose the catch point by time instead of a fixed plane, replan from the arm's current motion, and correct earlier. Remove any one of them and it drops back to 0 to 13%.",
        ],
        // Catch rate, 60 throws per condition, seed 2 (catchRate.seed2 in the repo's results.json).
        table: {
          caption: 'Catch rate, 60 throws per condition',
          head: ['Condition', 'Before', 'After'],
          rows: [
            ['No drag, with correction', '0%', '100%'],
            ['Air drag, with correction', '0%', '96.7%'],
            ['No drag, no correction', '1.7%', '26.7%'],
            ['Air drag, no correction', '5.0%', '45.0%'],
          ],
        },
      },
      gallery: [
        {
          src: 'fig_catch_rate.png',
          alt: 'Catch rate and failure breakdown, original vs new',
          caption: 'Where the misses went: almost every planning failure became a catch.',
          fit: 'contain',
        },
      ],
      next: {
        body: ['Swap the simulated observations for a real depth camera, then take the same planner onto real hardware.'],
      },
    },
    caveats: [
      "Simulation only. A catch means the tool gets within 130 mm of the ball; there's no gripper or contact physics.",
      '60 throws per condition, so 95% is roughly ±6 points. A second set of throws gave 95 to 100%.',
      'The result is sensitive to how close to the edge of its reach the arm is allowed to catch.',
    ],
  },
  {
    slug: 'trek-buddy',
    page: true,
    name: 'Trek Buddy',
    year: 2026,
    date: 'Nov 2026',
    category: 'Hardware',
    featured: 2,
    meta: 'Nov 2026. LoRa, nRF52840, Web Bluetooth. Team of 4.',
    tagline: 'Find your group in the mountains, with zero signal.',
    summary: 'Find your group in the mountains, with zero signal.',
    facts: [
      { value: '0 bars', label: 'of mobile signal needed' },
      { value: '3-hop', label: 'LoRa mesh relay' },
      { value: 'Offline', label: 'phone radar, no internet' },
    ],
    stack: 'XIAO nRF52840, Wio-SX1262 LoRa, GPS, BLE, Web Bluetooth PWA',
    links: {
      code: gh('sanchita-suni/trek-buddy'),
      live: 'https://sanchita-suni.github.io/trek-buddy/radar/',
      demo: 'https://sanchita-suni.github.io/trek-buddy/radar/?demo=1',
      manual: 'https://github.com/sanchita-suni/trek-buddy/blob/main/docs/build-manual.md',
    },
    linkLabels: { live: 'Open the radar app' },
    // Vertical demo footage (from trek_buddy_media.zip), shown portrait in the 16:9 frames. The
    // poster is the loop's first frame, so the duotone still and the colour video line up.
    media: { poster: 'loop_poster.jpg', loop: 'loop_vertical.mp4', fit: 'portrait' },
    og: 'og.jpg',
    // TODO: your role on the team (the Role cell stays hidden while this is empty).
    role: '',
    // TODO: teammates, e.g. members: [{ name: 'Name', url: 'https://www.linkedin.com/in/...' }]
    team: { size: 4, context: 'IoT elective, PES University', members: [] },
    status: 'Working, tested with 2 pendants',
    question: 'What if a trekking group could find each other with *zero signal*?',
    sections: {
      why: {
        heading: 'Trails split groups up, right where phones stop working.',
        body: [
          "On a trek, a group spreads out fast: someone stops for photos, someone takes the wrong fork. Up there you usually have no network, so you can't just call. Satellite messengers cost a lot, and walkie-talkies tell you someone is out there, but not where. We wanted something small that every trekker could wear, which answers two questions with zero signal: where is everyone, and is anyone in trouble?",
        ],
      },
      how: {
        heading: 'A pendant for everyone, and a radar on your phone.',
        body: [
          "Each trekker wears a pendant: a XIAO nRF52840 with a LoRa radio and a GPS module. Every 30 seconds it broadcasts its position on India's licence-free 865 MHz band.",
          "Every pendant re-broadcasts packets it hasn't seen before, up to three hops, so the group forms a small mesh that can reach around a ridge or a bend in the trail.",
          'Hold the button for 3 seconds to send an SOS. Every other pendant vibrates until the SOS is cancelled, and a short press silences it.',
          "Your phone pairs with your own pendant over Bluetooth. Once installed from the browser, the radar app runs fully offline: it shows the distance and direction to everyone, flags any SOS, and can hand a trekker's position to Organic Maps for navigation.",
        ],
        figure: {
          src: 'architecture.png',
          alt: 'System architecture: pendants talk over a LoRa mesh, and each phone connects to its own pendant over Bluetooth',
          caption: 'How the pieces talk to each other.',
          fit: 'contain',
        },
      },
      video: {
        src: 'demo.mp4',
        poster: 'demo_poster.jpg',
        aspect: '9:16',
        caption: 'The pendant, the phone radar connected over Bluetooth, and finding a buddy.',
      },
      broke: {
        label: 'Where it stands',
        heading: "It works. Here's what's tested, and what isn't yet.",
        body: [
          'Tested with two pendants: location sharing, SOS with acknowledgement and cancel, vibration alerts, duplicate filtering, and the phone radar. Relaying across three hops is built, but testing it needs a third pendant.',
          "The 1 to 3 km range figure is typical for LoRa at these settings, not something we've measured yet. A range walk is next.",
          'The pendants still run off USB. Once the battery goes in, the always-on GPS will be the biggest drain, so power saving comes with it.',
        ],
      },
      gallery: [
        {
          src: 'radar-demo.mp4',
          poster: 'radar-demo-poster.png',
          alt: 'The radar app in demo mode, ending in an SOS alert',
          caption: "The radar app's demo mode: try it yourself, no hardware needed.",
        },
        { src: 'radar-sos.png', alt: 'The radar app showing an SOS banner', caption: 'An SOS from a buddy.' },
        {
          src: 'trek_v2_preview.png',
          alt: 'Renders of the pendant enclosure: assembled with the lid lifted, a top view with the parts inside, and the USB-C end wall',
          caption: 'Enclosure v2.1, designed in CadQuery. A redesign is planned.',
          fit: 'contain',
        },
        // No circuit-*.png in the repo shows the whole circuit; the XIAO pin map shows every connection.
        { src: 'xiao-pin-connections.png', alt: 'Pendant circuit diagram', caption: 'The pendant circuit.', fit: 'contain' },
      ],
      next: {
        body: [
          'A measured range walk, a battery with GPS power saving, a few firmware robustness fixes, a redesigned case, and then the real test: taking the pendants on a trek.',
        ],
      },
    },
    caveats: [
      "A student project, not a certified emergency device. It doesn't replace telling someone your route or carrying a satellite messenger on serious expeditions.",
      "Packets aren't encrypted. Anyone with the same firmware and group ID can read them.",
    ],
  },
  {
    slug: 'fall-detection',
    page: true,
    name: 'Fall Detection',
    year: 2026,
    date: FALL_DETECTION_DATE,
    category: 'ML and vision',
    also: ['Hardware'],
    featured: 3,
    meta: `${FALL_DETECTION_DATE}. TinyML, TensorFlow Lite Micro, Nano 33 BLE Sense. Team of 4.`,
    tagline: 'A fall detector that never saw a fall. Then I tested it on real ones.',
    summary: 'A fall detector that never saw a fall. Then I tested it on real ones.',
    facts: [
      { value: '0 falls', label: 'in the training data' },
      { value: '19.7 KB', label: 'model running on an Arduino' },
      { value: '70%', label: 'of real falls caught at 5% false alarms' },
    ],
    stack: 'Arduino Nano 33 BLE Sense, TensorFlow / Keras, TensorFlow Lite Micro (INT8), Python, SisFall',
    links: {
      code: gh('sanchita-suni/Fall-Detection'),
      results: 'https://github.com/sanchita-suni/Fall-Detection#sisfall-benchmark',
      docs: 'https://github.com/sanchita-suni/Fall-Detection/blob/main/deployment/README.md',
    },
    // A real SisFall fall drawn as a signal (scripts/fall-trace/), as the cover and card loop.
    // Already in the site's colours, so no duotone develop (it would wash out the gold).
    media: {
      poster: 'fall_trace_poster.jpg',
      loop: 'fall_trace.mp4',
      credit: 'A real fall from the SisFall dataset (Sucerquia et al., 2017, CC BY 4.0)',
      develop: false,
    },
    og: 'og.jpg',
    role: 'I collected the motion data, designed and trained the model, and ran the honest evaluation and SisFall benchmark.',
    // TODO: links to teammates' profiles, e.g. url: 'https://www.linkedin.com/in/...'
    team: {
      size: 4,
      context: '',
      members: [
        { name: 'Samhitha S', part: 'preprocessing and EDA' },
        { name: 'Kaushik Krishna Dwarakanath', part: 'testing' },
        { name: 'Sumukh Kalkura', part: 'conversion, firmware and validation' },
      ],
    },
    status: 'Compiles for the board and matches Python in host tests. On-body testing is next.',
    question: 'What if a wearable could spot a fall *without ever seeing one*?',
    sections: {
      why: {
        heading: "Falls are the one thing you can't safely record.",
        body: [
          "Most fall detectors learn from examples of falls, and falls are rare, varied and dangerous to stage. So we flipped it: teach the device what normal movement looks like, and flag anything that doesn't fit. In theory, that catches falls it has never seen.",
        ],
      },
      how: {
        heading: 'A tiny model that only knows normal.',
        body: [
          'An Arduino Nano 33 BLE Sense streamed accelerometer and gyroscope readings over Bluetooth while the wearer sat and walked.',
          "We cut that into 2.5-second windows and trained a 1D CNN autoencoder, under 3,000 parameters, to rebuild them. It gets good at normal motion and stays bad at everything else.",
          'On the board it runs as a 19.7 KB INT8 TensorFlow Lite Micro model. Every 1.25 seconds it scores the last 2.5 seconds of motion, and two bad windows in a row raise an alert.',
        ],
        figure: {
          src: 'pipeline.svg',
          srcNarrow: 'pipeline-narrow.svg',
          alt: 'Pipeline: motion readings are cut into windows, the autoencoder rebuilds them, and a high reconstruction error raises an alert',
          caption: "If the model can't rebuild it, it isn't normal.",
        },
      },
      broke: {
        label: 'What testing showed',
        heading: 'Our numbers looked great. Then I tested properly.',
        body: [
          'Our first evaluation said 2% false alarms. But it split overlapping windows at random, so the test data was almost the training data. When I held out a whole recording instead, false alarms jumped to 44%. The model had learned how the board was held, not how people move.',
          "So I tested the method on SisFall, a public dataset of real falls and daily activities from 38 people. Kept to a 5% false-alarm rate, the model caught 70% of falls. A one-line rule, 'flag a big impact', caught 66%.",
          "A smarter rule that also waits for stillness after the impact caught 97%, but only when I tuned it using real falls. Without them, its result swung between 33% and 97% on a setting there was no fair way to choose. The model wasn't the bottleneck. Fall data was.",
          'Even at its strictest setting it raises about 8 false alarms an hour, and a real device needs fewer than one a day. This is a study of the method, not a product.',
        ],
        figure: {
          src: 'falls_caught_by_type.png',
          alt: "Bar chart of the share of falls caught for each of SisFall's 15 fall types, autoencoder versus a simple impact rule",
          caption: 'Falls caught by type, at a 5% false-alarm rate. Falls from a chair, with no big impact, are the hardest.',
          scroll: true,
        },
      },
      next: {
        body: [
          "Record new training data on the board itself, from more people and wearing positions, with stairs, standing and lying down. Stage safe falls onto a mattress, so thresholds can be tuned fairly. Then the plan we started with: when it detects a fall, a voice agent calls the wearer, and calls family if there's no answer.",
        ],
      },
    },
    caveats: [
      "A student project, not a medical device. It hasn't been tested on a person yet.",
      'SisFall is waist-worn and recorded on a different device, so it tests the method, not our board.',
    ],
  },
  {
    slug: 'openclaw-voice',
    page: true,
    name: 'OpenClaw, with a voice',
    year: 2026,
    date: OPENCLAW_DATE,
    category: 'Voice AI',
    org: 'Murf AI',
    featured: 4,
    meta: `${OPENCLAW_DATE}. Featured by OpenClaw.`,
    tagline: 'I gave OpenClaw a voice, and it ordered me dinner.',
    summary: 'I gave OpenClaw a voice, and it ordered me dinner.',
    facts: [
      { value: 'Real orders', label: 'on Swiggy, by voice' },
      { value: '~800 lines', label: 'of TypeScript' },
      { value: 'Murf Falcon', label: 'for the voice' },
    ],
    stack: 'TypeScript, OpenClaw, Swiggy MCP, Deepgram Flux, Murf Falcon, Gemini',
    links: {
      code: 'https://github.com/murf-ai/murf-cookbook/tree/main/examples/agents/food_ordering_agent',
      story: 'https://dev.to/sanchita_sunil/i-gave-openclaw-a-voice-and-it-ordered-me-dinner-40og',
      video: 'https://www.youtube.com/watch?v=ypqzB093VLc',
      docs: 'https://dev.to/sanchita_sunil/notes-from-the-openclaw-voice-tutorial-4ngg',
      post: 'https://www.instagram.com/p/DbJcoClDtU7/',
    },
    linkLabels: { docs: 'Configuration notes', post: 'Featured by OpenClaw' },
    fallback: 'waveform',
    og: 'og.jpg',
    status: "Open source in Murf AI's cookbook.",
    question: 'What if you could just *say what you want for dinner*, and an agent ordered it?',
    sections: {
      why: {
        heading: 'Voice is the hardest test for an agent.',
        body: [
          "In a chat window, a slow agent is fine: you watch it type. On a call, you hear every millisecond of silence, and a full agent reply takes 2 to 4 seconds to write. I wanted to see if OpenClaw could hold a real conversation, out loud, while doing real work.",
        ],
      },
      how: {
        heading: 'Three streams, one conversation.',
        body: [
          'Deepgram Flux turns speech into text and decides when each turn has ended.',
          "OpenClaw learns how to use Swiggy from a SKILL.md file and calls it over MCP: search, cart, checkout. It hands back each sentence as soon as it's written.",
          'Murf Falcon speaks each sentence as it arrives. It starts playing in about 130 ms, so you hear the reply while the agent is still writing it.',
        ],
        figure: {
          src: 'pipeline.svg',
          srcNarrow: 'pipeline-narrow.svg',
          alt: 'Pipeline: speech goes to Deepgram Flux, then OpenClaw with the Swiggy MCP tools, then Murf Falcon speaks each sentence back',
          caption: "Speak each sentence as it's written, not the whole reply at the end.",
        },
      },
      video: {
        youtube: 'ypqzB093VLc',
        poster: 'video-poster.jpg',
        caption: "The walkthrough, on Murf AI's channel.",
      },
      broke: {
        label: 'What it took',
        heading: "Most of the work was making it sound like a conversation.",
        body: [
          "OpenClaw's reply coalescer waits for 800 characters before it sends anything, and a spoken reply is 200 to 300. So nothing came through until the whole reply was done. Turning on flushOnEnqueue sends each sentence the moment it's ready.",
          'A short filler ("let me check that for you") plays 100 ms after you stop talking, to cover the wait. When it overlapped the real reply, one clipped the other, so fillers got a speaker channel of their own.',
          'Speech-to-text heard "Kadhai Paneer" as "car die panel". After each reply, the names it mentions are passed to the next turn as keyterms, which fixed it.',
          'The first turn is slow: 15 to 50 seconds in my runs, while OpenClaw starts up and connects to Swiggy. Warming up during the intro and the fillers hide some of that. After that, first audio comes 5 to 10 seconds after you stop talking.',
        ],
      },
    },
    caveats: [
      'A single-user demo: no wake word, no memory between sessions, no order cancellation, no auth.',
      'The latency figures are from my own runs, not a benchmark.',
    ],
  },
  {
    slug: 'calyx',
    page: true,
    name: 'Calyx',
    year: 2025,
    date: 'Dec 2025',
    category: 'Voice AI',
    featured: 5,
    meta: "Dec 2025. 2nd place, Techfest IIT Bombay. Solo build.",
    tagline: "A voice companion for the moment you can't speak freely.",
    summary: "A voice companion for the moment you can't speak freely.",
    facts: [
      { value: '10', label: 'voice profiles' },
      { value: 'Whisper mode', label: "when you're hiding" },
      { value: 'Auto-call', label: 'to family if you go silent' },
    ],
    stack: 'Python, FastAPI, WebSockets, Deepgram, Groq, Murf Falcon, Twilio',
    search: 'A personal safety agent for emergencies and danger: SOS alerts, calling for help, safety for women and anyone at risk.',
    links: { code: gh('sanchita-suni/Calyx') },
    media: { poster: 'main-screen.webp', fit: 'portrait' },
    og: 'og.jpg',
    team: { size: 1 },
    status: 'Prototype, tested on 43 scripted scenarios.',
    question: 'What if your phone could call for help *when you can\'t speak*?',
    sections: {
      why: {
        heading: "In danger, a cheerful assistant is the last thing you need.",
        body: [
          "Voice assistants are loud and context-blind. If you're hiding, or someone is in the room, a bot reading its answer out loud can make things worse. Calyx is meant to be a silent guardian: it listens, understands what you can't say outright, and acts when you can't.",
        ],
      },
      how: {
        heading: 'One agent, many voices.',
        body: [
          'Deepgram turns your speech into text. A Groq-hosted LLM writes the reply, with tags that switch the mode or raise an alert. Murf Falcon speaks it in one of 10 voice profiles, switching mid-conversation.',
          'Stealth Mode: whisper, and it whispers back, slow and low, and the app goes silent.',
          'Covert Ops: "order a pizza" and it plays the pizza place while decoding the order. "Spicy" means the attacker may be armed, "extra napkins" means someone is hurt.',
          'Decoy Protocol: say "Hey Dad" and it answers as your dad, in a deeper voice, asking where you are.',
          'Guardian Relay: when the agent decides it\'s needed, when you press SOS, or when you go quiet for 10 seconds, it texts your GPS location to your contacts and places a live AI phone call to the first one.',
        ],
        figure: {
          src: 'pipeline.svg',
          srcNarrow: 'pipeline-narrow.svg',
          alt: 'Pipeline: speech goes to Deepgram, then a Groq LLM that adds mode and alert tags, then Murf Falcon speaks in the matching voice, and Guardian Relay texts and calls your contact',
          caption: 'The tags are stripped before anything is spoken.',
        },
      },
      video: {
        src: 'walkthrough.mp4',
        poster: 'walkthrough-poster.jpg',
        caption: 'The walkthrough of the Techfest build, with narration.',
      },
      broke: {
        label: 'How well it works',
        heading: 'I wrote 43 test scenarios, and kept 16 of them hidden.',
        body: [
          'Clear danger, pizza codes, decoy calls, medical emergencies, false alarms and hyperbole that must not trigger a call, Hinglish, and multi-turn conversations. Each one runs three times through the live agent\'s own code, with only Twilio faked.',
          'Fixing what failed took the 27 development scenarios from 70% of runs passed to 94%, and false calls from 25% to 0%. The 16 held-out scenarios, never used for tuning, passed 83%.',
          'The held-out set is worse at calling for help. It missed the call in 6 of 9 runs that needed one: a single message about a smashed window or an overdose gets safety advice, but the contact is never alerted. That is the next thing to fix.',
        ],
        table: {
          caption: 'Share of runs. 27 development scenarios and 16 held-out, 3 runs each.',
          head: ['', 'Before fixes', 'After', 'Held out'],
          rows: [
            ['All checks passed', '70%', '94%', '83%'],
            ['False calls', '25%', '0%', '0%'],
            ['Missed calls', '100%', '33%', '67%'],
          ],
        },
      },
      gallery: [
        { src: 'stealth-mode.webp', alt: 'Calyx in Stealth Mode', caption: 'Stealth Mode.' },
        { src: 'covert-ops.webp', alt: 'Calyx in Covert Ops, taking a pizza order', caption: 'Covert Ops, as a pizza order.' },
        { src: 'decoy-protocol.webp', alt: 'Calyx in Decoy Protocol', caption: 'Decoy Protocol.' },
        { src: 'incoming-call.webp', alt: 'Guardian Relay calling the emergency contact', caption: 'Guardian Relay calls the contact.' },
        { src: 'emergency-sms.webp', alt: 'Emergency SMS with a location link, personal details blurred', caption: 'The emergency SMS, details blurred.' },
      ],
      next: {
        body: [
          'Make single-message threats alert the contact, measure the end-to-end latency (it is logged, but not measured yet), and test with real speech instead of typed messages.',
        ],
      },
    },
    caveats: [
      'A hackathon prototype, not an emergency service. If you are in danger, call 112.',
      'The scenarios are typed, not spoken, and free-text checks are graded by another LLM. 43 scenarios is a small set.',
      'Screenshots are from the Techfest build. The app screens have since become a chat UI; the call and SMS flow is the same.',
    ],
  },
  {
    slug: 'passpulse',
    page: false,
    name: 'PassPulse',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: 'Event discovery, ticketing and QR check-in. Led a team of four.',
    stack: 'MERN, Agile',
    links: { code: gh('sanchita-suni/PassPulse') },
  },
  {
    slug: 'scholarly',
    page: false,
    name: 'Scholarly',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: 'Conflict-aware peer review system. I built the review, conflict-of-interest and decisions pipeline.',
    stack: 'PostgreSQL, Next.js',
    links: { code: gh('riddhi2106/Scholarly') },
  },
  {
    slug: 'rewynd',
    page: false,
    name: 'Rewynd',
    year: 2026,
    category: 'Voice AI',
    meta: '',
    tagline: '',
    summary:
      "Slack agent that finds how your team fixed an incident before, then checks if the fix still matches today's code.",
    stack: 'TypeScript, Slack, GitHub MCP, Murf',
    links: { code: gh('sanchita-suni/Rewynd') },
  },
  {
    slug: 'whispers-of-the-manor',
    page: false,
    name: 'Whispers of the Manor',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: 'A murder mystery inside a Reddit post where you can lie, and every lie is published at the end.',
    stack: 'Devvit, Phaser, Redis',
    links: { code: gh('sanchita-suni/Whispers-Of-The-Manor') },
  },
  {
    slug: 'astra',
    page: false,
    name: 'astra',
    year: 2026,
    category: 'ML and vision',
    meta: '',
    tagline: '',
    summary: 'Hackathon co-pilot that finds events, closes skill gaps, scaffolds your repo and mock-judges your pitch.',
    stack: 'FastAPI, CrewAI, FAISS, Next.js',
    links: { code: gh('sanchita-suni/astra') },
  },
  {
    slug: 'forge',
    page: false,
    name: 'Forge',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: 'One document in, a blog, LinkedIn post, newsletter and Hindi version out, with a compliance check loop.',
    stack: 'LangGraph, FastAPI, React',
    links: { code: gh('sanchita-suni/Forge') },
  },
  {
    slug: 'k-map-minimizer',
    page: false,
    name: 'K-Map Minimizer',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: 'Minimises boolean functions up to 15 variables and writes the Verilog for you.',
    stack: 'React, FastAPI',
    links: { code: gh('sanchita-suni/K-Map-Minimizer') },
  },
  {
    slug: 'doc-gen',
    page: false,
    name: 'Doc-Gen',
    year: 2026,
    category: 'Software',
    meta: '',
    tagline: '',
    summary: "Turns a codebase into searchable docs and diagrams. Built at IBM's BobCraft 2026.",
    stack: 'Python, AST parsing',
    links: { code: gh('sanchita-suni/Doc-Gen') },
  },
  {
    slug: 'suryanetra',
    page: true,
    name: 'SūryaNetra',
    year: 2026,
    date: 'Dec 2026',
    category: 'ML and vision',
    meta: 'Dec 2026. First built in Dec 2025 for the EcoInnovators Ideathon 2026, then reworked.',
    tagline: 'It checks solar subsidy claims from space, and knows when to ask a human.',
    summary: 'Checks rooftop solar subsidy claims from satellite images, and sends unclear cases to a person. 0.90 mAP@0.5 on held-out test images.',
    facts: [
      { value: '0.90', label: 'mAP@0.5 on 171 held-out test images' },
      { value: '3 verdicts', label: 'verified, not verified, or needs appeal' },
      { value: 'SHA-256', label: 'seal on every audit record' },
    ],
    stack: 'Python, YOLOv8n (Ultralytics), OpenCV, Streamlit, Google Maps Static API',
    links: {
      code: gh('sanchita-suni/SuryaNetra'),
      live: 'https://suryanetra.streamlit.app/',
      video: 'https://drive.google.com/file/d/1WTkHUNNKU_nXKkVvq3th43Rs0rbY_zj8/view?usp=sharing',
    },
    linkLabels: { live: 'Try the live demo', video: 'Watch the walkthrough' },
    media: { poster: 'appeal.jpg', credit: 'Aerial image: solar-panels-1 test split (Roboflow Universe), CC BY 4.0.' },
    og: 'og.jpg',
    team: { size: 1, context: 'EcoInnovators Ideathon 2026' },
    status: 'Live demo. Tested on held-out images and 7 sample sites.',
    question: 'Has a rooftop solar system *actually been installed here*?',
    search: 'Renewable energy and climate: verifying rooftop solar panels from satellite imagery for a government subsidy scheme, PM Surya Ghar, remote sensing and geospatial AI.',
    sections: {
      why: {
        heading: 'A subsidy needs proof the panels went up.',
        body: [
          "PM Surya Ghar: Muft Bijli Yojana subsidises rooftop solar for one crore households. Before the money is released, someone has to confirm the panels were actually installed at the claimed address, and field inspections are slow, expensive and uneven. The EcoInnovators Ideathon asked one question for each coordinate: has rooftop solar been installed here? And the answer had to be auditable, not just accurate.",
          "Two things make it hard. The claimed coordinates often land on the street or a neighbour's roof, and trees, shadows and water tanks hide panels or look like them.",
        ],
      },
      how: {
        heading: 'From a coordinate to a verdict you can audit.',
        body: [
          'It fetches a zoom-20 satellite tile around the claimed point, and a YOLOv8n model I fine-tuned finds the solar panels. Each box has to reach 0.35 confidence on its own to count.',
          'Then it draws the two circles the scheme defines, 1,200 and 2,400 sq ft around the pin. Panels touching a circle: verified. A clear view with nothing within 20 m: not verified. Panels just outside the circle but within 20 m, a dark or tree-covered tile, or a weak signal: needs appeal, and a person decides.',
          "Every verdict is saved as a JSON record with the detections, the scale, the model's hash and its thresholds, sealed with a SHA-256 hash. When a citizen appeals with a photo and an auditor decides, that's added as a hash-chained trail, so any tampering shows.",
        ],
        figure: {
          src: 'pipeline.svg',
          srcNarrow: 'pipeline-narrow.svg',
          alt: 'Pipeline: coordinates, then a satellite tile, then YOLOv8n finds panels, then a buffer check around the pin, then a verdict: verified, not verified or needs appeal',
          caption: "It never auto-verifies a close call. Those go to a person.",
        },
      },
      broke: {
        heading: 'My first version was right for the wrong reasons.',
        body: [
          'Going back to it a year later, I checked each of the seven sample sites by eye. One "solar" site was an airport taxiway in Kochi with no panels anywhere in the tile, so "no" was the right answer. Another had panels 12.1 m from the pin, just outside the circle, and the old code gave a flat "no".',
          'The worst one it had "verified". The confidence check used the strongest box anywhere in the image (0.64), but the buffer test accepted any box above 0.10. A 0.12 box touching the circle passed the site, while the real panels were 12.7 m away. The area was wrong too: it added up every box, duplicates included, and reported 1,109 m².',
          "Now each box has to clear the threshold on its own, the area only counts the boxes touching the circle (overlaps once), the threshold is retuned on validation images (0.40 to 0.35), and panels near the pin go to a person instead of a flat \"no\". The verdict now matches what I see in all seven tiles, but those are the sites I debugged on, so that's a sanity check, not an accuracy number.",
        ],
        table: {
          caption: 'The detector, box by box. Validation: 162 images, 780 panels. Test: 171 images, 605 panels.',
          head: ['', 'Validation', 'Test'],
          rows: [
            ['Precision', '0.893', '0.928'],
            ['Recall', '0.788', '0.871'],
            ['mAP@0.5', '0.856', '0.904'],
            ['mAP@0.5:0.95', '0.493', '0.483'],
          ],
        },
      },
      gallery: [
        { src: 'verified.jpg', alt: 'SūryaNetra marking a site verified: panels detected inside the 1,200 sq ft circle around the pin', caption: 'Verified: panels inside the 1,200 sq ft circle.' },
        { src: 'appeal-full.jpg', alt: 'SūryaNetra marking a site needs appeal: panels detected 14.2 m from the pin, outside the circle', caption: 'Needs appeal: panels 14.2 m from the pin, so a person decides.' },
      ],
      next: {
        body: [
          'Test it on a few hundred field-verified addresses, with and without panels, to get a real accuracy number. Train on Indian rooftops (tiled roofs, rural houses) and on empty roofs, and switch from boxes to segmentation so the panel area is measured, not estimated.',
        ],
      },
    },
    caveats: [
      "The test images come from one dataset of dense, mostly non-Indian rooftops, and none of them are empty roofs, so false alarms aren't measured yet.",
      "The demo's images come from that dataset (CC BY 4.0) and aren't tied to real locations. Checking live coordinates needs a Google Maps key.",
      "Trees and shadows hide panels. Dark tiles go to appeal, but partial cover isn't caught.",
    ],
  },
  {
    slug: 'ocular-disease-detection',
    page: true,
    name: 'Ocular disease detection',
    year: 2026,
    date: 'Dec 2026',
    category: 'ML and vision',
    meta: 'Dec 2026. Started as a course project in Nov 2025, then rebuilt.',
    tagline: 'It reads both eyes together. My first version quietly stopped training after two epochs.',
    summary: 'Screens both eyes together for 8 retinal conditions. 0.66 macro-F1 on 519 patients it never saw.',
    facts: [
      { value: '0.66', label: 'macro-F1 over 8 conditions, on 519 unseen patients' },
      { value: '0.89', label: 'macro ROC-AUC on the same patients' },
      { value: '2 of 25', label: 'epochs my first version actually trained' },
    ],
    stack: 'Python, PyTorch, timm (ConvNeXt-Small), Grad-CAM, Gradio',
    links: {
      code: gh('sanchita-suni/PAML---Ocular-Disease-Detection'),
      results: 'https://github.com/sanchita-suni/PAML---Ocular-Disease-Detection/blob/main/results/summary.md',
    },
    linkLabels: { results: 'See all the results' },
    og: 'og.jpg',
    team: { size: 1 },
    status: 'Research demo, not a medical device. Tested once on held-out patients.',
    question: 'Can one model *screen both eyes at once* for eight eye diseases?',
    search: 'Medical imaging and healthcare AI: eye disease screening from retinal fundus photographs, diabetic retinopathy, glaucoma, cataract, ophthalmology.',
    sections: {
      why: {
        heading: 'More eye photos than doctors to read them.',
        body: [
          'Diabetic retinopathy, glaucoma and macular degeneration often show up on a photo of the back of the eye, and screening programmes take far more of these photos than specialists can grade. ODIR-5K frames it the way a clinic sees it: each patient has a photo of each eye, one set of labels covers both, and several conditions can be present at once. So the model looks at both eyes together.',
        ],
      },
      how: {
        heading: 'Both eyes, one network.',
        body: [
          'First, a check turns away anything that isn\'t a fundus photo: it needs dark corners, a bright round field of view and the right red-orange colours. My first version called random noise "Cataract" with near-total confidence.',
          'Each photo is cropped to the eye and resized to 384 × 384, and the right eye is mirrored so both have the optic disc on the same side. The same ConvNeXt-Small network reads both, their features are joined, and a small head scores all eight conditions. Each condition gets its own threshold, set on validation patients.',
          'I also built a version with real cross-attention, where each part of one eye can look at the other. On 520 validation patients it was no better than simply joining the two, so the simpler one shipped.',
        ],
        figure: {
          src: 'pipeline.svg',
          srcNarrow: 'pipeline-narrow.svg',
          alt: 'Pipeline: both eye photos, an input check, preparation (crop and mirror the right eye), a shared ConvNeXt-Small network, then a score for each of 8 conditions',
          caption: 'Mirroring the right eye lines up the anatomy, so there are no random flips in training either.',
        },
      },
      broke: {
        heading: 'My first version never really trained.',
        body: [
          'Rebuilding it, I found three bugs in version 1. Early stopping updated the best score before comparing against it, so training always stopped after epoch 2 of 25. The learning-rate schedule got the same value every batch, so it never changed. And its "cross-attention" looked at one vector per eye, where the attention weight is always 1: it was just a mix of the two eyes.',
          "Its 0.72 macro-F1 also came from tuning thresholds on the same images it was scored on. So I started over: a split by patient (both eyes always together) into 70/15/15, every choice made on validation, and the test set run exactly once, with a lock file so it can't be run again.",
          "The honest number is lower, 0.66 on the test set, and almost exactly what validation predicted. It's best at pathological myopia (0.94) and cataract (0.83), which change the whole image. Hypertensive retinopathy isn't solved (0.19): only 103 patients have it, and the changes to the vessels are subtle.",
        ],
        table: {
          caption: 'The shipped model. Validation: 520 patients. Test: 519, run once.',
          head: ['', 'Validation', 'Test'],
          rows: [
            ['Macro-F1', '0.661', '0.662'],
            ['Micro-F1', '0.694', '0.697'],
            ['mAP', '0.658', '0.674'],
            ['Macro ROC-AUC', '0.880', '0.889'],
            ['ODIR score', '0.821', '0.825'],
          ],
        },
        figure: {
          src: 'per-class.svg',
          srcNarrow: 'per-class-narrow.svg',
          alt: 'Test F1 for each condition, highest first: pathological myopia 0.94, cataract 0.83, normal 0.74, diabetic retinopathy 0.72, glaucoma 0.69, other conditions 0.62, age-related macular degeneration 0.56, hypertensive retinopathy 0.19. The average is 0.66.',
          caption: 'F1 for each condition, on the 519 test patients.',
        },
      },
      next: {
        body: [
          "Calibrate the probabilities (they're overconfident), repeat both versions over several seeds to settle the cross-attention question, and build per-eye labels from ODIR's per-eye notes so it can say which eye is affected.",
        ],
      },
    },
    caveats: [
      'A research demo, not a medical device and not for diagnosis. No clinician has reviewed it.',
      "The photos come from Chinese hospitals and a few camera models. How it does on other people or cameras is unknown.",
      "Labels cover the patient, not each eye, so it can't say which eye is affected. The ODIR score is on my own split, so it can't be compared with the 2019 leaderboard.",
    ],
  },
  {
    slug: 'lumos',
    page: true,
    name: 'Lumos',
    year: 2026,
    date: 'Dec 2026',
    category: 'ML and vision',
    meta: 'Dec 2026. First built at Hackoween 2025 (Top 15), then rebuilt to run on the phone.',
    tagline: "A phone that watches the path ahead and says what's coming, fully offline.",
    summary: 'Spoken obstacle alerts for blind and low-vision pedestrians, from a model that runs on the phone. Top 15, Hackoween.',
    facts: [
      { value: '0.577', label: 'mAP@0.5 on 3,181 unseen test images' },
      { value: '11.5 MB', label: 'model, no network needed' },
      { value: '8 to 9 FPS', label: 'on a phone CPU' },
    ],
    stack: 'Flutter, Dart, YOLOv8s, TFLite (LiteRT) INT8, Python, Ultralytics, Open Images V7',
    links: {
      code: gh('sanchita-suni/Lumos'),
      results: 'https://github.com/sanchita-suni/Lumos/blob/main/results/RESULTS.md',
    },
    media: { poster: 'debug.webp', fit: 'portrait' },
    og: 'og.jpg',
    team: { size: 1, context: 'first version with a team of four at Hackoween 2025' },
    status: 'Research prototype, tested on held-out images and on one phone.',
    question: 'What if your phone could *see the path ahead* for you?',
    search: 'Accessibility and assistive technology for blind and visually impaired people: obstacle detection and navigation help while walking.',
    sections: {
      why: {
        heading: "A cane can't see the bicycle coming.",
        body: [
          "A white cane or a guide dog is excellent at what's right in front of your feet, but says little about what's a few metres ahead: a bicycle, a car parked across the pavement, a flight of stairs, the door you're looking for. Many assistive apps send camera frames to a server, which adds delay, costs data and fails without signal. I wanted a second pair of eyes that runs on an ordinary phone, works offline and only speaks when it matters.",
        ],
      },
      how: {
        heading: 'Everything runs on the phone.',
        body: [
          'The camera sends 480p frames, one at a time. If the detector is busy, new frames are dropped, so delays never pile up.',
          'Each frame is rotated and fitted into 320 × 320, then a YOLOv8s model I fine-tuned on 15 street and indoor obstacles (people, cars, bicycles, stairs, doors and more) finds them. It is quantised to 8-bit integers: 11.5 MB, and it runs on the phone\'s CPU.',
          "Then it decides what to say. Direction comes from where the object is in the frame (left, ahead or right), \"close\" from how tall it is, and vehicles, stairs and doors come first. An object has to show up in two frames in a row, each kind waits 5 seconds before it's announced again, and close obstacles also make the phone vibrate.",
        ],
        figure: {
          src: 'pipeline.svg',
          srcNarrow: 'pipeline-narrow.svg',
          alt: 'Pipeline: camera frames are prepared, a YOLOv8s model on the phone finds obstacles, an alert policy picks what matters, and the phone speaks it',
          caption: 'It only speaks when the voice is free, so alerts never queue up and go stale.',
        },
      },
      broke: {
        label: 'How well it works',
        heading: 'Tested once, on 3,181 images it never saw.',
        body: [
          'I built the dataset from Open Images: 28,344 training images across the 15 classes. Every setting, and the choice of which model to keep, used the validation images only. The test images were run once, at the end.',
          'On them it scores 0.577 mAP@0.5, almost the same as on validation, so tuning didn\'t overfit. It\'s best at dogs (0.935), buses and trucks, and worst at benches (0.104), street lights and tables. Stairs, the class that matters most for safety, reaches 0.60.',
          "Shrinking the model to 8-bit integers halved its size, from 22.4 MB to 11.5 MB, for a 0.013 drop in validation mAP@0.5. On a Samsung phone it runs at 8 to 9 frames a second, with 90 to 100 ms per detection.",
        ],
        table: {
          caption: 'The final model, before quantisation. Validation: 1,204 images. Test: 3,181.',
          head: ['', 'Validation', 'Test'],
          rows: [
            ['mAP@0.5', '0.580', '0.577'],
            ['mAP@0.5:0.95', '0.451', '0.422'],
            ['Precision', '0.620', '0.624'],
            ['Recall', '0.575', '0.574'],
          ],
        },
      },
      gallery: [
        { src: 'ready.webp', alt: 'Lumos ready to start, with a large Start button under the camera view', caption: 'Ready: one big, high-contrast button (with TalkBack on, double-tap it).' },
        { src: 'navigation.webp', alt: 'Lumos while navigating, with a large Stop button', caption: 'Navigating.' },
      ],
      next: {
        body: [
          'Add real distances with a depth model (Depth Anything V2, already converted for the phone), so it can say "chair, 2 metres, left". Track objects to warn about things coming closer, collect more data for stairs, kerbs and Indian streets, and test it with visually impaired people.',
        ],
      },
    },
    caveats: [
      "A research prototype, not a mobility aid. It doesn't replace a cane, a guide dog or mobility training.",
      '"Close" is estimated from the size of the box, not measured. Kerbs, potholes and drop-offs aren\'t detected yet.',
      'The first version was a React Native app built with a team of four at Hackoween 2025. This on-device version, with its own dataset and model, is my own continuation.',
    ],
  },
];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const monthOf = (date?: string) => (date ? MONTHS.indexOf(date.slice(0, 3).toLowerCase()) + 1 : 0);

/** All projects: year descending, then date (month) when present. Stable otherwise. */
export const sortedProjects = (): Project[] =>
  PROJECTS.map((p, i) => ({ p, i }))
    .sort((a, b) => b.p.year - a.p.year || monthOf(b.p.date) - monthOf(a.p.date) || a.i - b.i)
    .map(({ p }) => p);

/** Selected work projects in `featured` order. */
export const featuredProjects = (): Project[] =>
  PROJECTS.filter((p) => p.featured).sort((a, b) => (a.featured ?? 0) - (b.featured ?? 0));

export const categorySlug = (c: Category) => c.toLowerCase().replace(/\s+/g, '-');

/** The project's category followed by any it also belongs to. */
export const categories = (p: Project): Category[] => [p.category, ...(p.also ?? [])];

/**
 * Where every link to a project points (cards, the All projects rows): its own page once it
 * has one, otherwise the story, then the code, then the live site. External links open in a new
 * tab. Null when the project has no link at all.
 */
export function projectHref(p: Project, base: string): { href: string; external: boolean } | null {
  if (p.page) return { href: `${base}projects/${p.slug}/`, external: false };
  const url = p.links.story ?? p.links.code ?? p.links.live;
  return url ? { href: url, external: true } : null;
}
