import { test } from "node:test";
import assert from "node:assert/strict";
import { classify } from "../src/kinds.js";
import { writeBrief } from "../src/brief.js";
import { checkScripts } from "../src/check.js";

const R = (...cells) => ({ cells, top: 0 });
const script = (doc) => checkScripts(writeBrief(doc, 240, ""), { closing: "" }).scripts.join(" ");

test("a COSHH form is read: product, hazard, ticked PPE and routes, first aid", () => {
  const doc = {
    title: "CA-001_Glass_Cleaner",
    onSlide: [[], []],
    rows: [
      R("COSHH ASSESSMENT CODE", "ABC 001"),
      R("Product Name", "Sparkle Glass Cleaner"),
      R("1 STANDARD INFORMATION"),
      R("Task / Activity", "Window cleaning"),
      R("Risk / Safety Phrases", "H319 - Causes serious eye irritation."),
      R("4 ROUTINE EXPOSURE – Tick as Appropriate"),
      R("Skin ☐ ✓", "Eyes ☐ ✓", "Inhalation ☐", "Ingestion ☐"),
      R("7 PPE RPE REQUIREMENTS – Tick as Appropriate"),
      R("Safety Gloves ☐ ✓", "Face Mask ☐", "Safety Goggles ☐ ✓"),
      R("9 ASSESSMENTS OF USE"),
      R("What controlled measures are Used / Required?", "Avoid direct contact with substance. Ensure there is sufficient ventilation of the area."),
      R("11 First Aid – Supplier Instruction"),
      R("Contact with Eye", "In case of contact, immediately flush eyes with plenty of water for at least 15 minutes.\nGet medical attention."),
    ],
  };
  classify(doc);
  assert.equal(doc.kind, "coshh");
  assert.equal(doc.info.task, "Using Sparkle Glass Cleaner");
  assert.deepEqual(doc.brief.ppe, ["gloves", "safety goggles"]);
  assert.deepEqual(doc.brief.routes, ["skin", "eyes"]);
  const s = script(doc);
  assert.match(s, /You'll be using Sparkle Glass Cleaner for window cleaning\./);
  assert.match(s, /It causes serious eye irritation/);
  assert.match(s, /put on your gloves and safety goggles/);
  assert.match(s, /If it gets in someone's eyes, rinse the eyes with plenty of water/);
});

test("a toolbox talk is read: topic, introduction, numbered controls and checks", () => {
  const doc = {
    title: "Toolbox_Talk_03_Manual_Handling",
    onSlide: [[], [], []],
    rows: [
      R("Code:", "K.E.S 03"),
      R("Description of Talks:", "Manual Handling"),
      R("Introduction"),
      R("Manual handling causes over a third of all workplace injuries. Most of them are back injuries."),
      R("Control measures"),
      R("1. Check the weight of a load before you lift it."),
      R("2. Bend your knees and keep your back straight."),
      R("Be Vigilant"),
      R("- Look out for trailing cables on your route"),
    ],
  };
  classify(doc);
  assert.equal(doc.kind, "talk");
  assert.equal(doc.info.task, "Manual Handling");
  const s = script(doc);
  assert.match(s, /^Today's toolbox talk is on manual handling\. Manual handling causes over a third of all workplace injuries\./);
  assert.match(s, /Check the weight of a load before you lift it\./);
  assert.match(s, /Bend your knees and keep your back straight\./);
  assert.match(s, /Look out for trailing cables on your route\./);
});

test("a risk assessment stays a risk assessment", () => {
  const doc = { title: "RA-009", rows: [], info: { risks: [{ hazard: "Slips", controls: [] }], sections: {} } };
  classify(doc);
  assert.equal(doc.kind, "ra");
  assert.equal(doc.brief, undefined);
});
