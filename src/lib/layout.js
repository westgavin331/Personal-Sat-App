// Sizing rules for the docked calculator pane.
//
// Kept out of App.jsx so the clamping can be tested directly — "it can never be
// dragged down to something unusable" is a rule worth pinning down.

/** Width the calculator opens at the first time. */
export const CALC_DEFAULT_WIDTH = 460

/** The calculator is unusable below this. */
export const CALC_MIN_WIDTH = 320

/** The question column must keep at least this much room. */
export const MIN_QUESTION_WIDTH = 420

/**
 * Constrain a requested calculator width to the space available.
 *
 * On a window too narrow to satisfy both minimums the calculator's minimum
 * wins: a squeezed-but-usable calculator beside a scrolling question column
 * beats a calculator too small to read. (Below 820px CSS stacks the panes
 * vertically instead, and this width stops applying at all.)
 */
export function clampCalculatorWidth(width, viewportWidth) {
  const max = Math.max(CALC_MIN_WIDTH, viewportWidth - MIN_QUESTION_WIDTH)
  const requested = Number.isFinite(width) ? width : CALC_DEFAULT_WIDTH
  return Math.round(Math.min(Math.max(requested, CALC_MIN_WIDTH), max))
}
