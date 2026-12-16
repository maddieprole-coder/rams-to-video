/** Collapse non-breaking spaces and runs of spaces/tabs, then trim. */
export const clean = (s) => (s || "").replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim();
