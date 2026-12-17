import { test } from "node:test";
import assert from "node:assert/strict";
import { timeStretch } from "../src/stretch.js";
import { prepareSpeech, parseFixes, DEFAULT_FIXES } from "../src/pronounce.js";
import { checkScripts } from "../src/check.js";
import { pickScene } from "../src/scenes.js";

test("timeStretch shortens speech by the rate and keeps the pitch", () => {
  const sr = 48000;
  const x = new Float32Array(sr * 3);
  for (let i = 0; i < x.length; i++) x[i] = Math.sin((2 * Math.PI * 200 * i) / sr);
  const y = timeStretch(x, 1.08, sr);
  assert.ok(Math.abs(y.length - x.length / 1.08) < sr * 0.02);
  // count zero crossings in the middle second: same frequency as before
  let zc = 0;
  for (let i = sr + 1; i < 2 * sr; i++) if ((y[i - 1] < 0) !== (y[i] < 0)) zc++;
  assert.ok(Math.abs(zc - 400) < 12, `zero crossings ${zc}`);
});

test("pronunciation: numbers and acronyms", () => {
  const fixes = parseFixes(DEFAULT_FIXES);
  assert.equal(prepareSpeech("Call 999 and wear PPE.", { fixes }), "Call nine nine nine and wear pee pee ee.");
  assert.equal(prepareSpeech("Report under RIDDOR.", { fixes, sayAsWords: new Set(["RIDDOR"]) }), "Report under Riddor.");
});

test("sense check removes form placeholders", () => {
  const r = checkScripts(["Wear gloves at all times. Insert name here [TBC]."]);
  assert.equal(r.scripts[0], "Wear gloves at all times.");
});

test("scenes match cleaning-site sentences", () => {
  const cases = {
    "Slips, trips & wet surfaces: use warning signs when cleaning in public or shared areas.": "wetfloor",
    "In an emergency, call 999.": "phone",
    "MEWP tipping or instability: adhere to the manufacturers load limits.": "mewp",
    "For do not compress glass, sign out key from security for compactor.": "compactor",
    "Blocked or inaccessible fire exits: keep fire exits and routes clear at all times.": "evacuate",
    "You should watch out for any build-up of materials that could start a fire.": "buildup",
    "Musculoskeletal strain: use extendable tools to reduce reaching.": "window",
    "This video walks you through the risk assessment for fire prevention: what can go wrong on the job, and exactly how to stop it.": null,
    "There are five main things that could go wrong.": null,
    "Let's take them one at a time.": null,
    "Take care, and look out for each other.": null,
    "Before you start, put on your gloves, hard hat, lanyard and harness, and safety footwear.": "ppe",
    "Next up is the improper use of heating appliances.": "heater",
    "The assessment identifies five main risks.": null,
  };
  for (const [text, want] of Object.entries(cases)) assert.equal(pickScene(text), want, text);
});

test("animated script: hook, every hazard with its reason and what you do, then the sign-off", async () => {
  const { writeStory } = await import("../src/story.js");
  const doc = {
    title: "RA-009 Desk cleaning",
    onSlide: [["method"], ["risks"], ["declaration"]],
    info: {
      task: "Office desk cleaning",
      risks: [
        { hazard: "Faulty Electrical Equipment – Damaged wires can spark fires", controls: ["Perform regular PAT testing and maintenance", "Switch off equipment when not in use", "Report and replace damaged cables or plugs immediately"], nums: [2, 5, 10] },
        { hazard: "Improper Use of Heating Appliances – Heaters can ignite nearby materials", controls: ["Keep heaters clear of flammable items (e.g. curtains, paper)", "Never leave heating equipment unattended"], nums: [3, 5, 15] },
      ],
      sections: {
        harm: ["Burns/ Smoke inhalation"],
        ppe: ["☒ Gloves", "☐ Hard hat"],
        method: ["Equally, operative to check the area.", "DO NOT compress glass"],
        emergency: ["In the event of an emergency, call 999."],
      },
    },
  };
  const closing = "By watching this video, you confirm that you have read and understood the contents of this risk assessment.";
  const scripts = writeStory(doc, 240, closing);
  assert.equal(scripts.length, 3);
  assert.ok(scripts.every((s) => s.trim()), "every slide has something to say");
  const all = scripts.join(" ");
  assert.match(all, /^When it comes to office desk cleaning, one mistake could mean burns or smoke inhalation\./);
  // biggest risk first, with why it happens and what you do
  assert.ok(all.indexOf("The biggest risk on this job is the improper use of heating appliances.") < all.indexOf("faulty electrical equipment"));
  assert.match(all, /Heaters can ignite nearby materials\./);
  assert.match(all, /keep heaters clear of flammable items, like curtains and paper/);
  assert.match(all, /put on your gloves\./);
  assert.match(all, /Never compress glass\./);
  assert.match(all, /call 999/);
  assert.ok(!/\bEqually\b|\boperative\b/i.test(all), "no method-statement jargon");
  assert.ok(all.endsWith(closing));
});
