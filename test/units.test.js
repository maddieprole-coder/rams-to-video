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
    "The assessment identifies five main risks.": null,
  };
  for (const [text, want] of Object.entries(cases)) assert.equal(pickScene(text), want, text);
});
