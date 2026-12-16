// Scenes generated from what a sentence says.
//
// A sentence is read for four things: where it happens (washroom, kitchen,
// corridor, bin store...), the equipment it names (a sign, cones, a vacuum, a
// ladder, a box, a bin...), what the cleaner should do (check it, clean with
// it, put it out, carry it, put PPE on, report it, stop, clear it away) and
// whether anyone else is involved (a supervisor, a colleague, the public).
// From those a short piece of acting is built: the cleaner walks up to the
// equipment, does the thing the sentence says, and the warning on it turns
// into a tick.
//
// planScene(text, seed) -> a plan (plain data); drawPlan(ctx, t, plan, v, kit)
// draws it at t seconds. kit carries the drawing helpers from scenes.js.

import { paint } from "./rig.js";

const has = (re, text) => re.test(text);

const SETTINGS = [
  ["washroom", /\b(toilets?|washrooms?|restrooms?|urinals?|basins?|sinks?|showers?|hand dryers?)\b/i],
  ["kitchen", /\b(kitchens?|tea points?|canteens?|fridges?|microwaves?|dishwashers?|kettles?|worktops?)\b/i],
  ["binstore", /\b(bin stores?|outside|external|outdoors?|yards?|loading bays?|car parks?|compactors?|wheelie bins?)\b/i],
  ["cupboard", /\b(cupboards?|store ?rooms?|storage|stored|COSHH|cleaner'?s store|shelves|shelving)\b/i],
  ["corridor", /\b(corridors?|stair\w*|receptions?|lobb(y|ies)|entrances?|exits?|walkways?|escape routes?)\b/i],
  ["office", /\b(meeting rooms?|offices?|boardrooms?)\b/i],
  ["openoffice", /\b(desks?|open[- ]plan|workstations?|carpets?)\b/i],
];

// Equipment named in a sentence, in order of how good it is to show.
const KINDS = [
  ["ladder", /\b(ladders?|step ?ladders?|kick ?steps?|steps)\b/i],
  ["extinguisher", /\b(fire|extinguishers?|flammable|combustible|smoke|burns?|ignition)\b/i],
  ["vacuum", /\b(vacuums?|hoovers?|machines?|equipment|scrubbers?|buffers?|polishers?|appliances?|electrical|cables?|leads?|plugs?|sockets?|extension)\b/i],
  ["sign", /\b(wet floor signs?|warning signs?|signs?|signage)\b/i],
  ["cones", /\b(cones?|barriers?|cordon\w*|exclusion zones?|restrict\w* access)\b/i],
  ["mop", /\b(mops?|mopping|buckets?|wet floors?|spill\w*|floors?)\b/i],
  ["spray", /\b(chemicals?|products?|sprays?|detergents?|disinfectants?|bleach|solutions?|substances?|COSHH|labels?)\b/i],
  ["sharps", /\b(sharps|needles?|syringes?)\b/i],
  ["firstaid", /\b(first aid|first-aid|injur\w*|cuts?|wounds?|accidents?)\b/i],
  ["bin", /\b(bins?|waste|rubbish|liners?|bags?|sacks?|litter)\b/i],
  ["box", /\b(boxes|box|loads?|deliver\w*|parcels?|lift\w*|carry\w*|heavy|manual handling|objects?|items?|materials?)\b/i],
  ["trolley", /\b(trolleys?|cages?|carts?)\b/i],
];

const ACTIONS = [
  ["wear", /\b(wear\w*|put on|PPE|gloves?|goggles|footwear|boots|masks?|ear (protection|defenders))\b/i],
  ["brief", /\b(train\w*|induction|toolbox talks?|instruct\w*|competen\w*|awareness|brief\w*|understand\w*|aware of)\b/i],
  ["report", /\b(report\w*|tell|inform\w*|notify\w*|record\w*|log\w*|escalat\w*|supervisor|manager)\b/i],
  ["stop", /\b(do not|don't|never|must not|avoid|prohibit\w*|not permitted|stop|unsafe|out of use|withdraw\w*|faulty|defective)\b/i],
  ["check", /\b(check\w*|inspect\w*|examin\w*|look (for|at|over)|test\w*|monitor\w*|assess\w*|visual\w*|condition)\b/i],
  ["place", /\b(place\w*|put out|set up|set out|position\w*|display\w*|cordon\w*|erect\w*|use (wet floor |warning )?signs?)\b/i],
  ["clear", /\b(keep \w+ clear|clear\w*|tidy|remove\w*|obstruct\w*|clutter\w*|trailing|routes? clear)\b/i],
  ["carry", /\b(carry\w*|lift\w*|mov(e|ing)|transport\w*|push\w*|deliver\w*|manual handling)\b/i],
  ["clean", /\b(clean\w*|wip\w*|mop\w*|vacuum\w*|spray\w*|polish\w*|scrub\w*|dust\w*|wash\w*|dilut\w*|disinfect\w*)\b/i],
];

const OTHERS = [
  ["boss", /\b(supervisor|manager|team leader|line manager|report\w*)\b/i],
  ["colleague", /\b(colleagues?|second person|another person|buddy|two people|team ?mates?|assist\w*|help)\b/i],
  ["public", /\b(public|visitors?|staff|occupants|others|people|building users|clients?|customers?)\b/i],
];

const TOPICS = [
  ["FIRE SAFETY", /\b(fire|flammable|combustible|smoke|burns?|evacuat\w*)\b/i],
  ["MANUAL HANDLING", /\b(manual handling|lift\w*|carry\w*|strain\w*|musculoskeletal)\b/i],
  ["COSHH", /\b(COSHH|chemicals?|substances?|products?)\b/i],
  ["ELECTRICAL SAFETY", /\b(electr\w*|PAT|RCD|cables?|plugs?)\b/i],
  ["SLIPS & TRIPS", /\b(slip\w*|trip\w*|wet floors?|falls?)\b/i],
  ["WORKING AT HEIGHT", /\b(height|ladders?|MEWP|platforms?)\b/i],
  ["PPE", /\b(PPE|gloves?|goggles|protective)\b/i],
  ["NOISE", /\b(noise|vibration|hearing)\b/i],
];

const first = (table, text) => (table.find(([, re]) => has(re, text)) || [null])[0];

/** Read a sentence into a plan for a scene. */
export function planScene(text, seed = 0) {
  const kinds = KINDS.filter(([, re]) => has(re, text)).map(([k]) => k);
  let action = first(ACTIONS, text) || "check";
  let main = kinds[0] || ["box", "vacuum", "bin", "sign", "spray"][seed % 5];
  // make the action and the equipment agree
  if (action === "wear") main = "ppe";
  if (action === "brief") main = "board";
  if (action === "place" && !["sign", "cones", "firstaid", "box", "ladder"].includes(main)) main = kinds.includes("cones") ? "cones" : "sign";
  if (action === "carry" && !["box", "bin", "trolley", "vacuum", "ladder", "firstaid"].includes(main)) main = "box";
  if (action === "clean" && !["mop", "vacuum", "spray"].includes(main)) main = kinds.includes("mop") ? "mop" : "spray";
  if (action === "clear" && !["box", "vacuum", "bin", "trolley"].includes(main)) main = "box";
  const backups = ["openoffice", "corridor", "office", "kitchen", "washroom"];
  let bg = first(SETTINGS, text) || backups[seed % backups.length];
  if (main === "ladder" && bg === "binstore") bg = "corridor";
  return {
    bg,
    action,
    main,
    extras: kinds.filter((k) => k !== main && k !== "firstaid").slice(0, 1),
    other: first(OTHERS, text),
    from: seed % 2 ? 1 : -1, // which side the cleaner walks in from
    wet: has(/\b(wet|spill\w*|slip\w*)\b/i, text),
    topic: first(TOPICS, text) || "SAFETY BRIEFING",
  };
}

/** Draw a plan at t seconds. */
export function drawPlan(ctx, t, plan, v, kit) {
  const { walkAt, P, key, span, lerp, F, NITRILE, BOSS, cleanersTrolley } = kit;
  // Once the job is done, the cleaner doesn't freeze: they turn to camera and
  // explain, with beat gestures from a free hand, while the line goes on.
  let explainAfter = Infinity;
  // an open hand out in front at chest height, rising and turning on the beats of speech
  const gesture = (px, sd) => [px + sd * (95 + 25 * Math.sin(t * 1.7)), 905 - 55 * Math.max(0, Math.sin(t * 2.3 + 0.5)) - 15 * Math.sin(t * 3.1)];
  const person = (c, o) => {
    if (t > explainAfter && o.look === v.look) {
      const ease = Math.min(1, (t - explainAfter) / 0.5);
      o = { ...o, talk: true, mood: "smile", walk: null, crouch: 0, lookAt: null, face: (o.face || 0) * (1 - ease) };
      // whatever is held drops to that side; the other hand does the talking
      const R = o.handR;
      const L = o.handL;
      if (R && !L) (o.handR = [o.x + 82, 1005]), (o.handL = gesture(o.x, -1));
      else if (L && !R) (o.handL = [o.x - 82, 1005]), (o.handR = gesture(o.x, 1));
      else if (!L && !R) o.handR = gesture(o.x, 1);
    }
    return kit.person(c, o);
  };
  const side = plan.from; // -1: walks in from the left, 1: from the right
  const mx = side < 0 ? 1180 : 740; // the equipment
  const extraX = side < 0 ? 1600 : 320;
  const stop = mx + side * 230; // where the cleaner stands to deal with it
  const startX = stop + side * 400;
  const walkDur = 400 / 190;
  const w = walkAt(Math.min(t, walkDur), { x0: 0, speed: 190 });
  const walking = t < walkDur && plan.action !== "wear";
  const x = plan.action === "wear" ? 960 : startX - side * w.x;
  const u = t - walkDur; // time since arriving
  const doneAt = 3.0;
  const done = u > doneAt;
  const face = walking ? -side * 0.55 : undefined;
  const badgeY = F - 420;

  // background context: something else the sentence mentions
  // (the trolley is part of the carry itself, so it is not drawn twice)
  for (const k of plan.extras) if (!(k === "trolley" && plan.action === "carry")) equipment(ctx, k, extraX, 1, true);
  if (plan.wet || plan.main === "mop") P.wetPatch(ctx, mx, F + 10, 380, plan.action === "clean" ? 1 - 0.7 * span(u, 0, doneAt) : 1);

  const look = v.look;
  const base = { y: F, look, t, face, walk: walking ? w.walk : null, walkDir: -side, mood: u > 0.2 && !done ? "worried" : "smile" };
  const lookAtMain = [mx, F - 200];
  const near = side > 0 ? "handL" : "handR"; // the hand nearer the equipment
  const farH = side > 0 ? "handR" : "handL";

  switch (plan.action) {
    case "wear": {
      // gloves on one hand then the other, then eye protection over the head
      equipment(ctx, "spray", 1380, 1, true);
      const gl = u + walkDur > 1.0;
      const gr = u + walkDur > 2.2;
      const gog = u + walkDur > 3.4;
      const tt = t;
      explainAfter = 5.4;
      const hands =
        tt < 1.0 ? { handL: [900, 1010], handR: [1010, 1000] } :
        tt < 2.2 ? { handL: [905, 1000], handR: [key(tt, [[1.0, 1000], [1.6, 940], [2.2, 1000]]), 990] } :
        tt < 3.4 ? { handL: [key(tt, [[2.2, 920], [2.8, 990], [3.4, 920]]), 990], handR: [1010, 1000] } :
        tt < 4.2 ? { handL: [915, 700], handR: [1005, 700] } : {};
      person(ctx, { ...base, x, face: 0, mood: "smile", gloves: [gl ? NITRILE : null, gr ? NITRILE : null], goggles: gog, ...hands });
      P.tick(ctx, 1260, 620, P.pop(tt, 4.4));
      return;
    }

    case "place": {
      // carry it in, set it down where people will see it
      explainAfter = walkDur + 2.6;
      const down = span(u, 0.3, 0.9);
      const set = u > 0.9;
      if (set) equipment(ctx, plan.main, mx, 1);
      person(ctx, {
        ...base,
        x,
        crouch: span(u, 0.1, 0.6) * 0.55 * (1 - span(u, 1.0, 1.5)),
        lookAt: u > 0 ? [mx, F - 120] : null,
        [near]: set ? null : lerp([x - side * 90, 1000], [mx + side * 40, F - 200], down),
        grip: [true, true],
        hold: (c, h) => {
          if (!set) equipment(c, plan.main, h[side > 0 ? "L" : "R"][0] - side * 20, 0.75, false, h[side > 0 ? "L" : "R"][1] + 120);
        },
      });
      P.tick(ctx, mx, badgeY, P.pop(u, 1.6));
      if (plan.other === "public" && u > 2.0) passer(ctx, t - walkDur - 2.0, kit, side);
      return;
    }

    case "carry": {
      // carry it close to the body, both hands, to the trolley; step in behind
      // the trolley, lower it straight down onto the deck, then step back out
      const tx = side < 0 ? 1350 : 570; // the trolley, in from the edge of the shot
      const standX = tx + side * 250;
      const cw = walkAt(t, { x0: 0, speed: 200 });
      const dist = Math.abs(startX - tx);
      const arrive = dist / 200;
      const v2 = t - arrive; // time since reaching the trolley
      const moving = v2 < 0;
      const lower = span(v2, 0.1, 0.8);
      const onTrolley = v2 > 0.8;
      const back = span(v2, 1.0, 1.9); // stepping back out from behind the trolley
      const cx = moving ? startX - side * cw.x : lerp(tx, standX, back);
      const bx = moving ? cx : tx;
      const by = moving ? 1070 : lerp(1070, F - 58, lower);
      explainAfter = arrive + 2.4;
      person(ctx, {
        ...base,
        x: cx,
        walk: moving ? cw.walk : back > 0 && back < 1 ? v2 * 1.2 : null,
        walkDir: moving ? -side : side,
        face: moving ? -side * 0.5 : -side * 0.3,
        crouch: span(v2, 0.1, 0.6) * 0.5 * (1 - span(v2, 0.9, 1.3)),
        mood: "smile",
        handL: onTrolley ? null : [bx - 76, by - 56],
        handR: onTrolley ? null : [bx + 76, by - 56],
        grip: [true, true],
        hold: (c) => !onTrolley && P.cardboardBox(c, bx, by, 180 * 0.9, 140 * 0.9),
      });
      // the trolley is in front of the cleaner, so it is drawn after them
      P.trolley(ctx, tx, F, side < 0);
      if (onTrolley) P.cardboardBox(ctx, tx, F - 58, 180 * 0.9, 140 * 0.9);
      P.tick(ctx, tx, 900, P.pop(v2, 1.9)); // over the loaded box, once the cleaner has stepped out
      return;
    }

    case "brief": {
      // a supervisor talks the team through it at the noticeboard
      const bdX = side < 0 ? 760 : 1160;
      board(ctx, bdX, plan.topic, Math.min(3, Math.floor(Math.max(0, t - 1) / 1.2)));
      const sx = bdX - side * 300;
      const cx2 = sx - side * 320;
      const turn = Math.floor(t / 2.6) % 3; // supervisor, supervisor, cleaner
      person(ctx, {
        x: sx,
        y: F,
        look: BOSS,
        t: t + 0.5,
        tabard: false,
        talk: turn !== 2,
        lookAt: turn === 1 ? [bdX, 700] : [cx2, 720],
        [side < 0 ? "handL" : "handR"]: turn === 1 ? [bdX + side * 120, 760 + 30 * Math.sin(t * 2)] : null,
        [side < 0 ? "handR" : "handL"]: [sx - side * 60, 990],
        hold: (c, h) => P.clipboard(c, h[side < 0 ? "R" : "L"][0], h[side < 0 ? "R" : "L"][1] - 50, 2, side * 0.12, 0.9),
      });
      person(ctx, {
        x: cx2,
        y: F + 20,
        look: v.look,
        t,
        talk: turn === 2,
        mood: "smile",
        tilt: turn !== 2 ? 0.05 * Math.sin(t * 3.2) : 0, // nodding along
        lookAt: turn === 1 ? [bdX, 700] : [sx, 720],
        thumbsUp: t > 6 && t < 7.4 ? (side < 0 ? "L" : "R") : null,
        [side < 0 ? "handL" : "handR"]: t > 6 && t < 7.4 ? [cx2 + side * 30, 880] : turn === 2 ? gesture(cx2, side) : null,
      });
      P.tick(ctx, bdX + side * 230, 520, P.pop(t, 4.6));
      if (plan.other === "colleague") person(ctx, { x: cx2 - side * 230, y: F + 40, look: v.look2, t: t + 1, lookAt: [sx, 720], mood: "smile" });
      return;
    }

    case "clean": {
      equipment(ctx, plan.main === "mop" ? "bucket" : plan.main === "vacuum" ? "socketOnly" : "trolleyProducts", mx + side * -380, 1);
      const stroke = Math.sin(Math.max(0, u) * 2.6);
      if (plan.main === "mop") {
        const head = u > 0 ? [mx + 150 * stroke, F - 4] : [x - side * 120, F - 4];
        const topPt = [head[0] + side * 170 + 20 * stroke, 860];
        const along = (k) => [topPt[0] + (head[0] - topPt[0]) * k, topPt[1] + (head[1] - topPt[1]) * k];
        person(ctx, { ...base, x: u > 0 ? x + 40 * stroke * 0.3 : x, gloves: NITRILE, lookAt: head, lean: u > 0 ? -side * 0.3 * stroke : 0, handR: along(0.12), handL: along(0.42), grip: [true, true], hold: (c) => P.mop(c, topPt, head) });
      } else if (plan.main === "vacuum") {
        // vacuuming from the start: slow overlapping strokes, the lead kept behind
        const st = Math.sin(t * 2.2);
        const vx = mx - 60 + 130 * st;
        P.mainsLead(ctx, side < 0 ? 300 : 1620, 990, [[side < 0 ? 520 : 1400, F - 6]], [vx - 78, F - 100], { floorY: F - 8 });
        P.vacuum(ctx, vx, F - 30);
        const px = vx + 230;
        person(ctx, { ...base, x: px, walk: null, face: -0.3, lean: -0.15 * st, mood: "smile", lookAt: [vx, F - 60], handL: [vx + 94, F - 344], grip: [true, false] });
      } else {
        // spray onto the cloth, not into the air, then wipe the surface
        kit.worktop(ctx, mx - 260, 930);
        const wipe = u > 1.4;
        const cx = mx + 60 * Math.sin(u * 3.2);
        const cy = 915 + 14 * Math.cos(u * 3.2);
        person(ctx, {
          ...base,
          x,
          gloves: NITRILE,
          lookAt: [mx, 920],
          [near]: u > 0 ? (wipe ? [cx, cy] : [x - side * 70, 900]) : null,
          [farH]: u > 0 && !wipe ? [x - side * 20, 880] : null,
          grip: [true, true],
          hold: (c, h) => {
            if (u <= 0) return;
            const hn = h[side > 0 ? "L" : "R"];
            const hf = h[side > 0 ? "R" : "L"];
            if (!wipe) {
              P.sprayBottle(c, hf[0], hf[1] - 10, side * 0.4, v.colour || "#2f6fd6", 0.9);
              P.cloth(c, hn[0], hn[1], v.colour || "#2f6fd6", 0);
              if (u > 0.5 && u < 1.3) P.mist(c, hf[0] - side * 40, hf[1] - 30, -side, t, 0.6);
            } else P.cloth(c, hn[0], hn[1] + 6, v.colour || "#2f6fd6", 0.2 * Math.sin(u * 3));
          },
        });
        if (wipe) for (let i = 0; i < 3; i++) P.sparkle(ctx, mx - 120 + i * 120, 880, t, i * 0.7, 0.8);
      }
      P.tick(ctx, mx, badgeY, P.pop(u, doneAt + 0.6));
      return;
    }

    case "clear": {
      explainAfter = walkDur + 5.0;
      // it's in the way: step up to it, squat, lift it close in front, carry it
      // to the wall out of the walkway, set it down, then step aside
      const moveTo = mx + side * 520;
      const lift = span(u, 1.0, 1.5);
      const carryX = u < 1.6 ? mx : lerp(mx, moveTo, span(u, 1.6, 3.4));
      const carried = u > 0.95 && u < 3.7;
      const placed = u >= 3.7;
      if (!carried && !placed) equipment(ctx, plan.main, mx, 1);
      const restX = moveTo - side * 230;
      const px = u < 0 ? x : u < 0.8 ? lerp(stop, mx, span(u, 0, 0.8)) : u < 3.9 ? carryX : lerp(moveTo, restX, span(u, 3.9, 4.6));
      const stepping = (u > 0 && u < 0.8) || (u > 1.6 && u < 3.4) || (u > 3.9 && u < 4.6);
      const dirNow = u > 1.6 && u < 3.4 ? side : -side;
      const bottom = lerp(F + 6, 1070, lift) + (u > 3.2 ? lerp(0, F + 6 - 1070, span(u, 3.3, 3.7)) : 0);
      person(ctx, {
        ...base,
        x: px,
        walk: walking ? w.walk : stepping ? u * 1.2 : null, // about 290 px/s, one cycle per 240 px
        walkDir: walking ? -side : dirNow,
        face: walking ? -side * 0.5 : stepping ? dirNow * 0.45 : undefined,
        crouch: Math.max(span(u, 0.7, 1.0) * (1 - span(u, 1.2, 1.6)), span(u, 3.2, 3.5) * (1 - span(u, 3.7, 4.0))) * 0.8,
        lookAt: u < 3.9 ? [carryX, F - 100] : lookAtMain,
        handL: carried ? [carryX - 84, bottom - 66] : null,
        handR: carried ? [carryX + 84, bottom - 66] : null,
        grip: carried,
        hold: (c) => carried && equipment(c, plan.main, carryX, 0.9, false, bottom),
      });
      if (placed) equipment(ctx, plan.main, moveTo, 1); // set down in front of the cleaner, who then steps aside
      P.hazardBadge(ctx, mx, badgeY, P.pop(t, 0.6) * (1 - span(u, 0.8, 1.1)));
      P.tick(ctx, moveTo, badgeY, P.pop(u, 3.8));
      if (plan.other === "public" && u > 4.2) passer(ctx, u - 4.2, kit, side);
      return;
    }

    case "report": {
      // spot it, then tell the supervisor, who writes it down
      equipment(ctx, plan.main, mx, 1);
      if (plan.main === "vacuum" && u > 0) P.doNotUseTag(ctx, mx + 90, F - 330, 1, 0.1 * Math.sin(t * 3) * Math.exp(-u));
      // the supervisor walks up behind the cleaner, from the same side
      const bossIn = walkAt(Math.max(0, u - 0.2), { x0: 0, speed: 200 });
      const bossStop = stop + side * 300;
      const bossX = side < 0 ? Math.min(bossStop, bossStop - 520 + bossIn.x) : Math.max(bossStop, bossStop + 520 - bossIn.x);
      const bossWalking = u > 0.2 && bossX !== bossStop;
      person(ctx, { ...base, x, lookAt: u > 1.6 ? [bossX, 720] : lookAtMain, talk: u > 1.6 && u < 4, [near]: u > 0.4 && u < 1.8 ? [mx + side * 40, F - 300] : null });
      person(ctx, {
        x: u > 0 ? bossX : 3000,
        y: F + 20,
        look: BOSS,
        t: t + 0.4,
        tabard: false,
        walk: bossWalking ? bossIn.walk : null,
        walkDir: -side,
        face: bossWalking ? -side * 0.5 : undefined,
        lookAt: u > 1.6 ? [x, 720] : lookAtMain,
        talk: u > 4,
        handL: [bossX - 40, 980],
        handR: [bossX + 50, 990 - 20 * Math.max(0, Math.sin(u * 6)) * (u > 2.2)],
        hold: (c, h) => {
          P.clipboard(c, h.L[0] + 10, h.L[1] - 50, u > 3 ? 2 : 1, -0.12);
          P.pen(c, h.R[0], h.R[1]);
        },
      });
      P.hazardBadge(ctx, mx, badgeY, P.pop(t, 0.8) * (1 - span(u, 3.0, 3.3)));
      P.tick(ctx, mx, badgeY, P.pop(u, 3.2));
      return;
    }

    case "stop": {
      explainAfter = walkDur + 4.0;
      // about to use it, notices the fault or the rule: hands off, and it's taken out of use
      equipment(ctx, plan.main, mx, 1);
      const reach = span(u, 0.1, 0.7) * (1 - span(u, 0.9, 1.3));
      person(ctx, {
        ...base,
        x,
        mood: u > 0.8 && u < 2.6 ? "o" : "smile",
        lookAt: lookAtMain,
        [near]: u > 0 && u < 1.3 ? lerp([x - side * 90, 1000], [mx + side * 60, F - 240], reach) : u >= 1.3 && u < 2.6 ? [x - side * 70, 800] : null,
        hold: (c, h) => {
          if (u > 2.6 && ["vacuum", "ladder"].includes(plan.main)) P.doNotUseTag(c, mx + (plan.main === "vacuum" ? 90 : 0), F - (plan.main === "vacuum" ? 330 : 420), 1, 0.1 * Math.sin(t * 3) * Math.exp(-(u - 2.6)));
        },
      });
      P.cross(ctx, mx, badgeY, P.pop(u, 0.9) * (1 - span(u, 2.6, 2.9)));
      P.tick(ctx, mx, badgeY, P.pop(u, 3.0));
      return;
    }

    default: {
      explainAfter = walkDur + 3.6;
      // check: walk up, crouch for a close look, touch and test it, tick it off
      equipment(ctx, plan.main, mx, 1);
      const crouch = span(u, 0, 0.5) * (1 - span(u, 2.2, 2.7)) * (["sign", "cones", "box", "bin", "firstaid", "sharps", "mop"].includes(plan.main) ? 0.7 : 0.25);
      const touch = [mx + side * 50 + 20 * Math.sin(u * 2.4), F - (plan.main === "ladder" ? 300 : 180) - 30 * Math.sin(u * 1.3)];
      person(ctx, {
        ...base,
        x,
        crouch,
        lookAt: u > 0 ? touch : null,
        [near]: u > 0.4 && u < 2.3 ? touch : null,
        [farH]: [x - side * 40 + side * 10, 960],
        grip: side > 0 ? [false, true] : [true, false],
        hold: (c, h) => P.clipboard(c, h[side > 0 ? "R" : "L"][0] - side * 10, h[side > 0 ? "R" : "L"][1] - 40, u > 2.4 ? 2 : 1, -side * 0.12, 0.85),
      });
      P.hazardBadge(ctx, mx, badgeY, P.pop(t, 0.6) * (1 - span(u, 2.3, 2.6)));
      P.tick(ctx, mx, badgeY, P.pop(u, 2.5));
      if (plan.other === "colleague") person(ctx, { x: extraX, y: F + 30, look: v.look2, t: t + 1, lookAt: [mx, F - 200], talk: u > 2.6 && u < 4, mood: "smile" });
      if (plan.other === "public" && u > 2.8) passer(ctx, u - 2.8, kit, side);
      return;
    }
  }

  // Draw one piece of equipment, standing on the floor at x (or with its
  // bottom at y when it is being carried).
  function equipment(c, kind, ex, s = 1, background = false, bottom) {
    const y = bottom ?? F;
    switch (kind) {
      case "sign":
        P.wetFloorSign(c, ex, y + 8, 1, s);
        break;
      case "cones":
        if (bottom != null) P.cone(c, ex, y, s);
        else (P.cone(c, ex - 80, y + 10, s), P.cone(c, ex + 80, y + 10, s));
        break;
      case "mop":
      case "bucket":
        P.mopBucket(c, ex, y);
        break;
      case "vacuum":
        if (bottom == null) P.mainsLead(c, ex - 460, 990, [[ex - 260, F - 6]], [ex - 78, F - 100], { floorY: F - 8 });
        P.vacuum(c, ex, y - 30 * s);
        break;
      case "socketOnly":
        break;
      case "ladder":
        if (bottom != null) {
          c.save();
          c.translate(ex, y);
          c.scale(0.6, 0.6);
          P.stepLadder(c, 0, 0, 380);
          c.restore();
        } else P.stepLadder(c, ex, y, 380);
        break;
      case "spray":
      case "trolleyProducts":
        cleanersTrolley(c, ex, 0.3);
        break;
      case "sharps":
        P.sharpsBox(c, ex, y);
        break;
      case "firstaid":
        P.firstAidKit(c, ex, y - 94 * s);
        break;
      case "bin":
        P.deskBin(c, ex, y + 4);
        break;
      case "trolley":
        P.trolley(c, ex, y);
        break;
      case "ppe":
      case "board":
        break;
      case "extinguisher":
        extinguisher(c, ex, y, s);
        break;
      default:
        P.cardboardBox(c, ex, y + 6, 180 * s, 140 * s);
    }
    void background;
  }
}

/** Someone from the office walks past safely once it's done. */
function passer(ctx, u, kit, side) {
  const { person, walkAt, F, OFFICE } = kit;
  const w = walkAt(u, { x0: 0, speed: 200 });
  const x = side < 0 ? -200 + w.x : 2120 - w.x;
  kit.person(ctx, { x, y: F + 70, s: 1.04, look: OFFICE, t: u, walk: w.walk, walkDir: -side, face: -side * 0.6, tabard: false, mood: "smile" });
  void person;
}

/** A red fire extinguisher on its wall bracket, standing on the floor at (x, y). */
function extinguisher(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  paint(ctx, "#5d6673", () => ctx.roundRect(-70, -40, 140, 40, 8), 3); // floor stand
  paint(ctx, "#d6332f", () => ctx.roundRect(-46, -300, 92, 262, 40));
  ctx.fillStyle = "rgba(20,30,60,0.13)";
  ctx.fillRect(14, -290, 24, 244);
  paint(ctx, "#f4f4f2", () => ctx.roundRect(-34, -220, 68, 90, 8), 2); // label
  ctx.fillStyle = "#2b2f3a";
  for (let i = 0; i < 4; i++) ctx.fillRect(-24, -206 + i * 18, 48 - (i % 2) * 14, 6);
  paint(ctx, "#2b2f3a", () => ctx.roundRect(-18, -336, 36, 40, 8), 3); // valve
  paint(ctx, "#2b2f3a", () => ctx.roundRect(-40, -344, 70, 14, 6), 2); // handle
  ctx.strokeStyle = "#2b2f3a";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(18, -320);
  ctx.quadraticCurveTo(80, -300, 62, -180);
  ctx.stroke();
  paint(ctx, "#2f9e57", () => ctx.roundRect(-14, -262, 28, 24, 4), 2); // service tag
  ctx.restore();
}

/** A noticeboard on the wall with a heading and lines that tick off one by one. */
function board(ctx, x, title, ticks) {
  paint(ctx, "#b0875a", () => ctx.roundRect(x - 230, 520, 460, 330, 12), 4);
  paint(ctx, "#ffffff", () => ctx.roundRect(x - 210, 540, 420, 290, 6), 2);
  paint(ctx, "#1f7a4d", () => ctx.roundRect(x - 210, 540, 420, 60, 6), 0);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 32px 'Segoe UI', Roboto, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, x, 571, 400);
  for (let i = 0; i < 4; i++) {
    const ly = 640 + i * 46;
    ctx.fillStyle = "#c9d3da";
    ctx.fillRect(x - 130, ly - 5, 290 - (i % 2) * 60, 12);
    if (i < ticks) {
      ctx.fillStyle = "#2f9e57";
      ctx.beginPath();
      ctx.arc(x - 165, ly, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 172, ly);
      ctx.lineTo(x - 166, ly + 6);
      ctx.lineTo(x - 157, ly - 6);
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#9aa4ae";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x - 165, ly, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
