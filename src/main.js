// Page logic: settings, the list of documents ("jobs"), and the batch runner.
import JSZip from "jszip";
import { docxToSlides } from "./slides.js";
import { writeScript, auditAssessment, fallbackLines, DEFAULT_CLOSING } from "./script.js";
import { writeStory } from "./story.js";
import { writeBrief } from "./brief.js";
import { classify } from "./kinds.js";
import { checkScripts } from "./check.js";
import { DEFAULT_FIXES, parseFixes, parseWordList, prepareSpeech } from "./pronounce.js";
import {
  speak,
  play,
  startVoice,
  setParallel,
  voiceDevice,
  onDownloadProgress,
  isVoiceDownloaded,
  stretchClip,
  cancelQueued,
  setVoiceQuality,
} from "./tts.js";
import { makeVideo, fitToLength, timeline } from "./video.js";

const $ = (sel) => document.querySelector(sel);
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "class") node.className = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

const DOC_ICON =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>';
function docIcon() {
  const span = el("span", { class: "docico" });
  span.innerHTML = DOC_ICON;
  return span;
}
function setPill(job, kind, text) {
  if (!job.pill) return;
  job.pill.className = "pill" + (kind ? " " + kind : "");
  job.pill.textContent = text;
}

const store = {
  get(k, fallback) {
    try {
      return localStorage.getItem("rams2video." + k) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("rams2video." + k, v);
    } catch {}
  },
};

const MIN_SECONDS = 60;
const HARD_CAP = 90;
const WORDS_PER_SECOND = 2.6;
const MIN_WORDS = Math.round((MIN_SECONDS - 4) * WORDS_PER_SECOND);

// ---------- settings ----------

const now = new Date();
$("#year").value = store.get("year", now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear());
$("#fixes").value = store.get("fixes", DEFAULT_FIXES);
$("#words").value = store.get("words", "");
$("#voice").value = store.get("voice", "bf_emma");
$("#maxlen").value = Math.min(HARD_CAP, +store.get("maxlen90", "85"));
$("#parallel").value = store.get("parallel5", "5");
$("#quality").value = store.get("quality", "natural");
$("#style").value = store.get("style", "animated");
setVoiceQuality($("#quality").value);
$("#closing").value = store.get("closing", DEFAULT_CLOSING);
$("#auto").checked = store.get("auto", "1") === "1";
$("#stopdecl").checked = store.get("stopdecl", "1") === "1";

for (const id of ["year", "fixes", "words", "voice", "closing", "quality", "style"])
  $("#" + id).addEventListener("change", (e) => store.set(id, e.target.value));
$("#quality").addEventListener("change", (e) => {
  setVoiceQuality(e.target.value);
  voiceLoaded = false;
});
for (const id of ["auto", "stopdecl"])
  $("#" + id).addEventListener("change", (e) => store.set(id, e.target.checked ? "1" : "0"));
$("#maxlen").addEventListener("change", (e) => {
  if (+e.target.value > HARD_CAP) e.target.value = HARD_CAP;
  store.set("maxlen90", e.target.value);
});
$("#parallel").addEventListener("change", (e) => {
  store.set("parallel5", e.target.value);
  setParallel(+e.target.value || 5);
});
$("#resetfixes").addEventListener("click", () => {
  $("#fixes").value = DEFAULT_FIXES;
  store.set("fixes", DEFAULT_FIXES);
  showTry();
});

const settings = () => ({
  voice: $("#voice").value,
  maxSeconds: Math.max(MIN_SECONDS, Math.min(HARD_CAP, +$("#maxlen").value || 85)),
  year: +$("#year").value || null,
  stopAtDeclaration: $("#stopdecl").checked,
  fixes: parseFixes($("#fixes").value),
  sayAsWords: parseWordList($("#words").value),
  closing: $("#closing").value.trim(),
  animate: $("#style").value === "animated",
});

const showTry = () => ($("#tryout").textContent = prepareSpeech($("#trytext").value, settings()));
for (const id of ["trytext", "fixes", "words"]) $("#" + id).addEventListener("input", showTry);
showTry();
$("#tryplay").addEventListener("click", async () => {
  const btn = $("#tryplay");
  btn.disabled = true;
  btn.textContent = "Loading voice…";
  try {
    await voiceReady();
    play((await speak($("#trytext").value, { ...settings(), urgent: true })).samples);
  } catch (err) {
    showError(err);
  } finally {
    btn.disabled = false;
    btn.textContent = "▶ Play";
  }
});

// ---------- voice loading bar ----------

const mb = (n) => (n / 1048576).toFixed(0);
let voiceLoaded = false;
onDownloadProgress(({ loaded, total }) => {
  if (!total || voiceLoaded) return;
  $("#voicebar").hidden = false;
  $("#voiceprog").value = loaded / total;
  $("#voicemsg").textContent =
    loaded < total
      ? `Downloading the voice (first time only): ${mb(loaded)} of ${mb(total)} MB`
      : "Voice downloaded. Getting it ready…";
});

async function voiceReady() {
  setParallel(+$("#parallel").value || 5);
  if (voiceLoaded) return;
  const bar = $("#voicebar");
  bar.hidden = false;
  if (!$("#voicemsg").textContent.startsWith("Downloading")) $("#voicemsg").textContent = "Getting the voice ready…";
  try {
    await startVoice();
    voiceLoaded = true;
    $("#voicemsg").textContent =
      voiceDevice() === "webgpu" ? "Voice ready (using your graphics card for speed)." : "Voice ready.";
    $("#voiceprog").value = 1;
    setTimeout(() => (bar.hidden = true), 1500);
  } catch (err) {
    $("#voicemsg").textContent = "Could not load the voice. Check your internet connection, then press the button again.";
    throw err;
  }
}

// If the voice was downloaded on an earlier visit, start it now so it is
// ready by the time a document has been read.
isVoiceDownloaded().then((yes) => yes && voiceReady().catch(() => {}));

function showError(err) {
  console.error(err);
  $("#error").textContent = String(err?.message || err);
  $("#error").hidden = false;
  setTimeout(() => ($("#error").hidden = true), 12000);
}

const clock = (s) => (s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, "0")}s`);

// ---------- files ----------

const jobs = [];
const drop = $("#drop");
drop.addEventListener("dragover", (e) => {
  e.preventDefault();
  drop.classList.add("over");
});
drop.addEventListener("dragleave", () => drop.classList.remove("over"));
drop.addEventListener("drop", (e) => {
  e.preventDefault();
  drop.classList.remove("over");
  addFiles(e.dataTransfer.files);
});
$("#file").addEventListener("change", (e) => {
  addFiles(e.target.files);
  e.target.value = "";
});
$("#makeall").addEventListener("click", () => recordAll());
$("#zipall").addEventListener("click", downloadZip);

async function addFiles(fileList) {
  const files = [...fileList];
  if (!files.length) return;
  $("#batch").hidden = false;
  // Start the voice now, in parallel with reading the documents.
  voiceReady().catch(() => {});
  let n = 0;
  for (const file of files) {
    const isPdf = /\.pdf$/i.test(file.name) || file.type === "application/pdf";
    if (!isPdf && !/\.docx$/i.test(file.name)) {
      showError(`${file.name} is not a Word .docx or a PDF file. Save it as .docx or .pdf and try again.`);
      continue;
    }
    n++;
    $("#batchmsg").textContent = `Reading document ${n} of ${files.length}: ${file.name}`;
    await new Promise((r) => setTimeout(r, 30));
    const card = el(
      "div",
      { class: "card job" },
      el(
        "div",
        { class: "jobhead" },
        docIcon(),
        el("div", { class: "jobtitle" }, el("h3", {}, file.name.replace(/(\.(docx?|pdf))+$/i, "")), el("p", { class: "muted", style: "margin:2px 0 0" }, "Reading document…")),
        el("span", { class: "spin" }),
      ),
    );
    $("#jobs").append(card);
    try {
      const s = settings();
      const doc = isPdf
        ? await (await import("./pdf.js")).pdfToSlides(file, { stopAtDeclaration: s.stopAtDeclaration })
        : await docxToSlides(file, { year: s.year, stopAtDeclaration: s.stopAtDeclaration });
      classify(doc);
      const job = { file, doc, card };
      writeJobScript(job, s);
      jobs.push(job);
      renderJob(job);
      if ($("#auto").checked) recordAll();
    } catch (err) {
      card.querySelector("p").textContent = "Could not read this document: " + (err.message || err);
      card.querySelector(".spin")?.replaceWith(el("span", { class: "pill bad" }, "Could not read"));
    }
  }
  updateBatch();
}

// The sign-off line names the kind of document ("…this COSHH assessment").
const closingFor = (doc, s) => (doc.brief ? s.closing.replace(/\brisk assessment\b/i, doc.brief.label) : s.closing);

function writeJobScript(job, s) {
  // Risk assessments: animated videos get a spoken briefing, document videos
  // narrate each page. Other documents (COSHH, data sheets, toolbox talks)
  // always get a spoken briefing written for their kind.
  const write = job.doc.brief ? writeBrief : s.animate ? writeStory : writeScript;
  const closing = closingFor(job.doc, s);
  const draft = write(job.doc, Math.round((s.maxSeconds - 2) * 2.75), closing, MIN_WORDS, { follow: !s.animate });
  const check = checkScripts(draft, { closing, fallback: fallbackLines(job.doc) });
  job.scripts = check.scripts;
  job.check = check;
}

const countWords = (t) => (t || "").split(/\s+/).filter(Boolean).length;
function estimate(job) {
  const words = job.scripts.reduce((n, t) => n + countWords(t), 0);
  const secs = timeline(job.scripts.map((t) => countWords(t) / 2.55)).total;
  return `${words} words, about ${Math.round(secs)} seconds`;
}

function checkSummary(check) {
  const notes = check.notes.flat();
  const fixed = notes.filter((n) => n.type === "fixed").length;
  const removed = notes.filter((n) => n.type === "removed").length;
  if (!fixed && !removed) return "✓ Checked: every sentence reads correctly.";
  return `✓ Checked: ${fixed ? `${fixed} sentence${fixed > 1 ? "s" : ""} tidied` : ""}${fixed && removed ? ", " : ""}${
    removed ? `${removed} that didn't make sense taken out` : ""
  }.${removed ? " Slides marked ⚠ are worth a quick read." : ""}`;
}

function slideFlag(notes) {
  const shown = (notes || []).filter((n) => n.type !== "fixed");
  if (!shown.length) return null;
  return el(
    "div",
    { class: "flag" },
    "⚠ " +
      shown
        .map((n) =>
          n.type === "removed"
            ? `Took out “${n.text}” (${n.why}).`
            : n.type === "replaced"
              ? "Replaced with a description of the slide."
              : "Nothing on this slide made sense; please write a line for it.",
        )
        .join(" "),
  );
}

function renderJob(job) {
  const { doc, card } = job;
  card.innerHTML = "";
  const est = el("span", { class: "chip" }, estimate(job));
  const rows = doc.slides.map((slide, i) => {
    const img = el("img", { src: doc.thumbs[i], alt: `Slide ${i + 1}`, loading: "lazy" });
    img.addEventListener("click", () => {
      const url = URL.createObjectURL(slide);
      $("#big").onload = () => URL.revokeObjectURL(url);
      $("#big").src = url;
      $("#viewer").showModal();
    });
    const text = el("textarea", { rows: 4 });
    text.value = job.scripts[i];
    text.addEventListener("input", () => {
      job.scripts[i] = text.value;
      est.textContent = estimate(job);
      job.done = job.failed = false;
      updateBatch();
    });
    const listen = el(
      "button",
      {
        class: "small",
        onclick: async () => {
          listen.disabled = true;
          listen.textContent = "…";
          try {
            await voiceReady();
            const s = settings();
            play((await speak(job.scripts[i], { voice: s.voice, fixes: s.fixes, sayAsWords: s.sayAsWords, urgent: true })).samples);
          } catch (err) {
            showError(err);
          } finally {
            listen.disabled = false;
            listen.textContent = "▶ Listen";
          }
        },
      },
      "▶ Listen",
    );
    const flag = slideFlag(job.check?.notes[i]);
    if (flag) text.classList.add("flagged");
    return el(
      "div",
      { class: "slide" },
      el("div", { class: "thumb" }, img, el("span", {}, `Slide ${i + 1}`)),
      el("div", { class: "script" }, text, ...(flag ? [flag] : []), listen),
    );
  });

  const make = el("button", { class: "primary", onclick: () => ((job.failed = false), recordJob(job)) }, "Make video");
  const stop = el("button", { hidden: "", onclick: () => ((job.cancelled = true), cancelQueued(job)) }, "Stop");
  const reset = el(
    "button",
    {
      onclick: () => {
        writeJobScript(job, settings());
        job.scriptNote = null;
        renderJob(job);
      },
    },
    "Reset script",
  );
  const noteText = job.scriptNote
    ? job.scriptNote.textContent
    : (doc.brief ? `Read as a ${doc.brief.label}: the script is a spoken briefing on it. ` : "") +
      "Summary script written from the document. You can edit any slide. " + (job.check ? checkSummary(job.check) : "");
  job.scriptNote = el("p", { class: "muted" }, noteText);
  const issues = doc.brief ? [] : auditAssessment(doc);
  const audit = issues.length > 0;
  job.status = el("div", { class: "status" });
  job.out = el("div", { class: "out" });
  job.pill = el("span", { class: "pill" });
  const n = doc.slides.length;
  const script = el(
    "details",
    { class: "script" },
    el("summary", {}, `Script: ${n} slide${n > 1 ? "s" : ""}, edit before recording if you like`),
    job.scriptNote,
    ...rows,
    el("div", { class: "actions" }, reset),
  );
  if (!$("#auto").checked || job.scriptOpen) script.open = true;
  script.addEventListener("toggle", () => (job.scriptOpen = script.open));
  card.append(
    el(
      "div",
      { class: "jobhead" },
      docIcon(),
      el("div", { class: "jobtitle" }, el("h3", {}, doc.title), el("div", { class: "meta" }, el("span", { class: "chip" }, `${n} slide${n > 1 ? "s" : ""}`), est)),
      job.pill,
    ),
    el(
      "div",
      { class: "jobbody" },
      ...(audit ? [el("div", { class: "flag audit", style: "margin-top:0" }, el("b", {}, "⚠ Check the assessment before filming"), el("ul", {}, ...issues.map((t) => el("li", {}, t))))] : []),
      el("div", { class: "actions" }, make, stop),
      job.status,
      job.out,
    ),
    script,
  );
  if (job.done) setPill(job, "done", "✓ Done");
  else if (job.running) setPill(job, "rec", "Recording");
  else setPill(job, "", "Ready");
  job.makeBtn = make;
  job.stopBtn = stop;
  if (job.result) showResult(job);
}

// ---------- batch ----------

let runners = 0;
function recordAll() {
  const limit = Math.max(1, Math.min(6, +$("#parallel").value || 5));
  jobs.forEach((j) => !j.done && !j.running && (j.failed = false));
  while (runners < limit && jobs.some((j) => !j.done && !j.failed && !j.running)) runQueue();
  updateBatch();
}

async function runQueue() {
  runners++;
  try {
    for (;;) {
      const job = jobs.find((j) => !j.done && !j.failed && !j.running);
      if (!job) break;
      await recordJob(job);
      if (!job.done) job.failed = true;
    }
  } finally {
    runners--;
    updateBatch();
  }
}

let batchStart = null;
function updateBatch() {
  const done = jobs.filter((j) => j.done).length;
  const failed = jobs.filter((j) => j.failed && !j.done).length;
  const running = jobs.filter((j) => j.running).length;
  $("#batch").hidden = jobs.length === 0;
  $("#how").hidden = jobs.length > 0;
  document.body.classList.toggle("has-jobs", jobs.length > 0);
  if (running) {
    batchStart ||= Date.now();
    const counted = jobs.filter((j) => !j.failed || j.done);
    const frac = counted.reduce((n, j) => n + (j.done ? 1 : (j.running && j.frac) || 0), 0) / Math.max(1, counted.length);
    const spent = (Date.now() - batchStart) / 1000;
    const left = frac > 0.03 ? spent / frac - spent : null;
    $("#batchprog").hidden = false;
    $("#batchprog").value = frac;
    $("#batchmsg").textContent = `Recording ${running} at once: ${done} of ${jobs.length} ready${failed ? `, ${failed} failed` : ""}. ${
      left !== null ? `About ${clock(left)} left.` : "Working out time left…"
    }`;
  } else {
    batchStart = null;
    $("#batchprog").hidden = true;
    $("#batchmsg").textContent = jobs.length ? `${done} of ${jobs.length} videos ready${failed ? `, ${failed} failed (see below)` : ""}.` : "";
  }
  $("#zipall").hidden = done < 2;
  $("#makeall").hidden = jobs.every((j) => j.done || j.running);
  $("#makeall").textContent = jobs.some((j) => j.done || j.failed) ? "Record remaining videos" : "Record all videos";
}
setInterval(() => jobs.some((j) => j.running) && updateBatch(), 1000);

async function downloadZip() {
  const btn = $("#zipall");
  btn.disabled = true;
  btn.textContent = "Preparing zip…";
  try {
    const zip = new JSZip();
    for (const j of jobs) if (j.done && j.result) zip.file(j.result.name, j.result.blob);
    const blob = await zip.generateAsync({ type: "blob", compression: "STORE" });
    const a = el("a", { href: URL.createObjectURL(blob), download: "RAMS videos.zip" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } finally {
    btn.disabled = false;
    btn.textContent = "Download all (zip)";
  }
}

// ---------- recording one video ----------

function progress(job, frac, msg) {
  job.frac = frac;
  if (!job.bar) {
    job.bar = el("i");
    job.msg = el("span");
    job.clock = el("p", { class: "muted" });
    job.status.replaceChildren(el("div", { class: "prog" }, el("span", { class: "spin" }), job.msg), el("div", { class: "track" }, job.bar), job.clock);
  }
  job.bar.style.width = (frac * 100).toFixed(1) + "%";
  setPill(job, "rec", `Recording ${Math.round(frac * 100)}%`);
  if (msg) job.msg.textContent = msg;
  job.clock.textContent = `${Math.round(frac * 100)}% · ${clock((Date.now() - job.t0) / 1000)} so far`;
  updateBatch();
}

class Cancelled extends Error {}

function showResult(job) {
  const { url, name } = job.result;
  // Start the preview a few seconds in, so it shows a picture instead of the black fade-in.
  const video = el("video", { src: url + "#t=4", controls: "", playsinline: "", preload: "metadata" });
  const link = el("a", { href: url, download: name, class: "button primary" }, "⬇ Download video");
  job.out.replaceChildren(video, el("div", { class: "side" }, link, el("p", { class: "muted" }, name)));
  job.makeBtn.textContent = "Make again";
  job.makeBtn.className = "";
}

async function recordJob(job) {
  if (job.running) return;
  job.running = true;
  job.cancelled = false;
  job.t0 = Date.now();
  job.bar = null;
  job.frac = 0;
  const s = settings();
  job.makeBtn.disabled = true;
  job.stopBtn.hidden = false;
  const ticker = setInterval(() => job.bar && progress(job, job.frac), 1000);
  const check = () => {
    if (job.cancelled) throw new Cancelled();
  };
  try {
    progress(job, 0, voiceLoaded ? "Starting…" : "Waiting for the voice to download (see the bar at the bottom of the page)…");
    await voiceReady();
    check();

    const checked = checkScripts(job.scripts, { closing: closingFor(job.doc, s), fallback: fallbackLines(job.doc) });
    const lines = checked.scripts;
    const removed = checked.notes.flat().filter((n) => n.type === "removed");

    // Guess a speaking speed that lands inside the time limits. Speeds are
    // rounded to steps of 2.5% so that recordings can be reused after small edits.
    const words = lines.map(countWords);
    const guess = timeline(words.map((w) => w / WORDS_PER_SECOND + 0.12 * Math.max(0, Math.ceil(w / 12) - 1))).total;
    let speed = guess > s.maxSeconds ? Math.min(1.1, guess / (s.maxSeconds - 1)) : guess < MIN_SECONDS ? Math.max(0.92, guess / (MIN_SECONDS + 1)) : 1;
    speed = Math.round(speed * 40) / 40;

    const VOICE_SHARE = 0.75;
    const n = lines.length;
    const doneParts = new Array(n).fill(0);
    const totalParts = new Array(n).fill(1);
    const report = () => {
      const frac = doneParts.reduce((a, d, i) => a + d / Math.max(1, totalParts[i]), 0) / n;
      const all = totalParts.reduce((a, b) => a + b, 0);
      const finished = doneParts.reduce((a, b) => a + b, 0);
      progress(job, VOICE_SHARE * frac, `Recording voiceover: ${finished} of ${all} parts done`);
    };

    // Queue every slide at once so all voices stay busy.
    let clips = await Promise.all(
      lines.map((text, i) =>
        speak(text || " ", {
          voice: s.voice,
          speed,
          fixes: s.fixes,
          sayAsWords: s.sayAsWords,
          tag: job,
          onProgress: (done, total) => {
            doneParts[i] = done;
            totalParts[i] = total;
            report();
          },
        }),
      ),
    );
    check();

    // Too long? Speed the audio up a little (pitch kept) instead of recording again.
    const length = () => timeline(clips.map((c) => c.seconds)).total;
    const limit = Math.min(HARD_CAP, s.maxSeconds + 3);
    if (length() > limit && speed < 1.1) {
      const rate = Math.min(1.1 / speed, length() / (s.maxSeconds - 0.5));
      progress(job, VOICE_SHARE, "Tightening the voiceover to fit the time limit…");
      await new Promise((r) => setTimeout(r, 0));
      clips = clips.map((c) => stretchClip(c, rate));
    }

    progress(job, VOICE_SHARE, "Building video…");
    // A briefing on slides leaves out the pages it says nothing about.
    let slides = job.doc.slides;
    if (job.doc.brief && !s.animate) {
      const keep = lines.map((t, i) => (t.trim() ? i : -1)).filter((i) => i >= 0);
      if (keep.length) {
        slides = keep.map((i) => job.doc.slides[i]);
        clips = keep.map((i) => clips[i]);
      }
    }
    const fit = fitToLength(clips, HARD_CAP - 0.5, closingFor(job.doc, s), MIN_SECONDS);
    const { blob, ext, seconds } = await makeVideo(
      slides,
      fit.clips,
      (p) => {
        progress(job, VOICE_SHARE + (1 - VOICE_SHARE) * p, "Building video…");
        if (job.cancelled) throw new Cancelled();
      },
      { pause: fit.pause, cap: HARD_CAP, animate: s.animate,
        title: job.doc.info?.task || job.doc.title,
        subtitle: { coshh: "COSHH briefing", sds: "Product safety briefing", talk: "Toolbox talk" }[job.doc.kind] || "",
      },
    );

    const url = URL.createObjectURL(blob);
    if (job.result) URL.revokeObjectURL(job.result.url);
    job.result = { blob, name: `${job.doc.title}.${ext}`, url };
    showResult(job);
    job.done = true;
    job.failed = false;
    job.frac = 1;
    setPill(job, "done", "✓ Done");
    job.status.textContent = `✓ Done: ${Math.round(seconds)} second video, made in ${clock((Date.now() - job.t0) / 1000)}.`;
    if (removed.length)
      job.status.append(el("div", { class: "flag" }, "⚠ Left out because they did not make sense: " + removed.map((r) => `“${r.text}” (${r.why})`).join(" ")));
    if (fit.dropped.length)
      job.status.append(
        el(
          "div",
          { class: "muted", style: "font-weight:400" },
          `To stay under ${HARD_CAP} seconds, these sentences were left out: ` + fit.dropped.map((d) => `“${d}”`).join(" "),
        ),
      );
  } catch (err) {
    if (job.cancelled) {
      setPill(job, "bad", "Stopped");
      job.status.textContent = "Stopped. Press Make video to start again (parts already recorded are kept).";
      job.failed = true;
    } else {
      setPill(job, "bad", "Failed");
      job.status.textContent = "✗ Something went wrong: " + (err.message || err) + ". Press Make video to try again.";
      console.error(err);
    }
  } finally {
    clearInterval(ticker);
    job.running = false;
    job.bar = null;
    job.makeBtn.disabled = false;
    job.stopBtn.hidden = true;
    updateBatch();
  }
}

// Hook for automated tests.
window.__rams = { jobs, makeVideo: recordJob, addFiles };
