# RAMS to Video

Turn risk assessments (RAMS) into short narrated training videos, in the browser.
Drop in Word `.docx` or PDF files and you get an MP4 for each one: the document as slides, a
voiceover written from the assessment, cartoon scenes of cleaners doing the job, and
captions.

It also takes:

- **COSHH assessments**: the video covers what the product is for, how it can
  harm you, the PPE, how to use and store it, spills, first aid and disposal.
- **Safety data sheets (SDS)**: the same briefing, taken from the sheet's
  numbered sections (hazards, first aid, spills, handling, storage, PPE,
  disposal).
- **Toolbox talks**: the topic and its key facts, then what to do and what to
  look out for.

The kind of document is worked out from what it says. In the document-slides
style, each sentence is spoken while the page it comes from is on screen, and
pages with nothing to say (a data sheet's transport or toxicology tables) are
left out. Documents never leave the computer. Only the voice model (once) and the
speech engine are downloaded.

## Using it

- **Hosted:** every push to `main` builds the site and publishes it with GitHub Pages
  (Settings → Pages → Source: *GitHub Actions*), at
  https://maddieprole-coder.github.io/rams-to-video/. You can also put `dist/` on any
  static host.
- **One file:** `npm run build` also writes `dist-single/index.html`. Each Actions run
  also keeps it as a download named *RAMS-to-Video-single-file*. It works when
  opened straight from disk, like the old single-file version.

The first run downloads the voice: about 330 MB on the *Natural* setting, or 90 MB on
*Faster*. After that it is cached in the browser.

## What changed from the single-file version (v21)

**Quicker**
- The voice is no longer bundled twice. The page is 0.55 MB plus a voice worker that
  loads in the background (the single file is 2.8 MB, down from 4.9 MB).
- Every slide's sentences are queued at once, so all voice workers stay busy. Before,
  each slide waited for the previous one.
- Spoken sentences are cached. *Listen*, *Make video* and re-recording after a small
  edit only say the sentences that changed. Speed is rounded to 2.5 % steps so the
  cache still hits.
- When a recording runs a few seconds long, it is time-stretched (pitch kept) instead
  of recorded again from scratch.
- The plain style encodes only frames that change. A still slide gets one frame every
  0.5 s instead of 30 a second, so encoding is about 7 times quicker.
- The voice starts loading as soon as files are dropped, or when the page opens if it
  was downloaded before.
- Each voice worker no longer keeps its own copy of the model in page memory.

**Better**
- 5 videos at a time by default (up to 6). The number of voice workers is capped by
  the processor cores and the memory.
- *Natural* voice quality (the full-precision model) is the default. It sounds much less
  robotic than the 8-bit model. There are also more voices, including the most
  human-sounding American ones.
- Pauses after a sentence follow its length, as a person's do.
- Animated style: cartoon cleaners in tabards on office sites act out what is being
  said (see below). It is encoded at a set 3.5 Mbit/s, so an 85-second video is about
  37 MB. The whole video is cartoon (no document pages): every person breathes,
  blinks and talks, and acts out the job the way it is really done on site (the
  liner is lifted out by its edges and tied before it is carried; the phone comes
  out of a pocket, is dialled, then goes to the ear; a box is lifted with bent
  knees). Scenes change with a cut and a new framing, and there is a title card,
  captions and a progress bar.
- No scene is shown twice in a video. When the ready-made scenes for a line have
  been used, or one has run long, a scene is generated from what the line says
  (`src/compose.js`): where it happens, the equipment it names, what the cleaner
  should do (check, clean, put out, carry, wear, report, stop, clear, or a briefing
  at a noticeboard headed with the topic) and who else is there. The cleaner walks
  up, does it, and the warning turns into a tick; then, while the line goes on,
  they turn to camera and explain with natural hand gestures instead of freezing.
- Walking: planted feet don't slide, the knee bends as the leg swings through, the
  body rises and falls with each step and the arms swing against the legs.
- Injuries are drawn on the body: a blistered burn on a bare forearm (cooled under
  running water), a cut (pressure, then a plaster), a chemical rash (rinsed, then
  gloves), a swollen ankle (a cold pack) or a strained back (a glow where it hurts,
  a hand pressed to it). The injury scene shows the one the line is about.
- Smooth movement: each frame, every person's pose (hands, crouch, lean, face,
  walk) is averaged over the 0.3 s around it, so moves ease in and out instead of
  snapping, and walking eases into standing.
- Things are carried the way people carry them: the cleaner steps up to a box or
  bin, squats, lifts it to chest height with a hand wrapped round each bottom
  corner and sets it down, so arms never reach through it. To load a trolley or a stack, they step in
  behind it, lower the box straight down and step back out.
- Elbows bend in a smooth curve, and arms stay close to the body when the hands
  are near it (the forearm comes toward the viewer) instead of poking out.
- Animated videos get a spoken briefing written by `src/story.js`, not a reading
  of the pages: a hook ("When it comes to fire prevention, one mistake could
  mean…"), the PPE and the method steps that matter, then every hazard, biggest
  first, with why it happens and the two or three things you do about it
  ("Next up is the improper use of heating appliances. Heaters can ignite nearby
  materials. To stop it, keep heaters clear of flammable items, like curtains
  and paper."), then what to do if something goes wrong. Controls that are the
  employer's job (installing, scheduling, training staff) are left out unless
  they can be said as something you do. The document-slides style still
  narrates each page with `src/script.js`.
- The scene follows the hazard: the line that opens a hazard picks the scene,
  and the lines explaining it stay on it. A heater line shows a cleaner moving a
  box away from a glowing heater and switching it off; on a MEWP job, "falls
  from height" shows the MEWP, not a ladder.
- Supervisors talk with their hands, point things out, phone a fault through,
  and give a thumbs-up. When one writes on a clipboard, it faces them, as a real
  one would.
- Hands move like real ones: at rest they hang loose from the wrist, side-on to
  the leg with the fingers folded together; they close round things and open
  again over a few frames instead of snapping; and on a quick move the fingers
  trail a little behind the wrist.
- Each hand is one drawn shape: a soft palm, four tapering fingers with rounded
  tips and fine creases between them, and a thumb, under a single outline. A grip
  shows the knuckles with the thumb wrapped over; a thumbs up is a fist on its side.
- Props are drawn like the real kit: a red tub vacuum with its lid, carry
  handle, face and ribbed hose looped to the parked wand; a trigger sprayer;
  a mop bucket with a down-press wringer; a wheelie bin with its wheels at the
  back; the slipping-figure symbol on the wet floor sign; and a step ladder
  with a handrail that the climber keeps a hand on; a platform trolley with
  castors and a foam grip; UK plugs and switched (RCD) sockets; a first aid
  case; a sharps bin with its label; an office bin with the liner folded over.
- Every cable on screen runs to a wall socket (or, when the job says to unplug,
  to a plug lying on the floor): nothing has a loose end.
- A *Stop* button for each video, and the *Stop after declaration* setting is now saved.
- Fixed: instruction lines such as "DO NOT compress glass" were read as headings
  ("For DO NOT compress glass, ...").

## Scenes

`src/scenes.js` holds the cartoon scenes and the rules that pick one for each sentence.
A sentence with no match keeps the scene before it running; the opening lines show a
supervisor briefing a cleaner. For a "hazard: control" sentence the hazard picks the
scene, unless it is only an injury, when the control does. A scene shorter than 2.6
seconds is folded into the one before. To see every scene animated, run:

```bash
npm run dev
```

Then open `http://localhost:5173/tools/scenes.html`. Add `?t=2` to freeze every scene
at one moment, or `?scene=waste&step=0.5` for one scene as a strip of moments
(`&cols=2&n=4` for bigger frames), or `?gen=Keep cables tidy and out of walkways` for
the scene generated from a sentence.

Current scenes: wet floor, clutter, PPE, chemicals, evacuation, calling 999, sharps,
lifting, electrical (vacuum cable check), ladders, MEWP / scissor lift, wet extraction,
compactor, window cleaning, ventilation, hand washing, waste, hazardous waste, wiping,
reporting, training, noise, injury and first aid, bad weather, a supervisor's
inspection, combustible build-up, sign-off.

## Code map

| File | What it does |
| --- | --- |
| `src/slides.js` | Renders the .docx and cuts it into 4:3 slides |
| `src/pdf.js`, `src/pdf.worker.js` | Reads a PDF with pdf.js (loaded only when a PDF is added), trims and joins its pages, and cuts them into slides at table rules |
| `src/pdfread.js`, `src/pdflayout.js` | Rebuild a PDF's table rows from where its text sits and from the lines and shaded boxes that draw its tables; join rows cut by a page break |
| `src/structure.js` | Reads the assessment's parts (task, sections, risks, controls) from table rows; shared by the Word and PDF readers |
| `src/script.js` | Writes the page-by-page voiceover from the assessment's structure; audits it |
| `src/story.js` | Writes the spoken briefing for animated videos |
| `src/kinds.js` | Tells a COSHH assessment, safety data sheet or toolbox talk from a risk assessment, and reads its parts |
| `src/brief.js` | Writes the spoken briefing for COSHH assessments, safety data sheets and toolbox talks |
| `src/check.js` | Sense-checks each sentence before it is recorded |
| `src/pronounce.js` | Pronunciation fixes, acronyms, digit-by-digit numbers |
| `src/tts.js`, `src/tts.worker.js` | Voice worker pool, cache, download progress |
| `src/stretch.js` | Pitch-preserving time stretch |
| `src/video.js` | Timeline, fitting to 60–90 s, MP4 encoding (WebCodecs) |
| `src/animate.js` | Animated style: camera, title, captions, scenes |
| `src/rig.js` | The character: posed by hand targets (two-bone IK with soft tapered arms, shoulders that follow the hands, gripping hands), crouch, sit, walk, lean, face, moods and PPE |
| `src/props.js` | Equipment and props: mops, signs, bins and bags, vacuums with mains leads, ladders, phones, boxes and more |
| `src/compose.js` | Builds a scene from a sentence when no ready-made one is left |
| `src/scenes.js` | The settings, the scenes (keyframed acting) and the rules that pick a scene for each sentence |
| `src/main.js` | The page: settings, jobs, batch runner |

## Development

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run build    # dist/ and dist-single/
```

Set `window.__TTS_STUB = { generate: async (text, {speed}) => ({ audio, sampling_rate }) }`
before the page loads to replace the voice in automated tests.
