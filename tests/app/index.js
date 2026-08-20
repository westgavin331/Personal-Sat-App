// Entry point for the tests that need Vite's module handling (JSX, and
// importing questions.json). `npm run test:app` bundles this file for the
// server, then runs it under Node — importing a node:test file registers its
// tests, so both suites run.

import './flow.test.js'
import './render.test.jsx'
import './visuals.test.jsx'
