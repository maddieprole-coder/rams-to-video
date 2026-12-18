// The PDF reader's background worker: pdf.js parses the file here, off the
// page's main thread. Importing it starts its message handler.
import "pdfjs-dist/legacy/build/pdf.worker.min.mjs";
