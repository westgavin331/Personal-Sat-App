// Section + domain metadata. The domain lists here are also the round-robin
// order source (App shuffles a copy per session so it isn't always identical).

export const SECTIONS = {
  reading_writing: {
    id: 'reading_writing',
    label: 'Reading and Writing',
    // Pacing target from spec section 5.
    targetSeconds: 71,
    domains: [
      'information_and_ideas',
      'craft_and_structure',
      'expression_of_ideas',
      'standard_english_conventions',
    ],
  },
  math: {
    id: 'math',
    label: 'Math',
    targetSeconds: 95,
    domains: [
      'algebra',
      'advanced_math',
      'problem_solving_and_data_analysis',
      'geometry_and_trigonometry',
    ],
  },
}

export const SECTION_IDS = ['reading_writing', 'math']

export const DOMAIN_LABELS = {
  information_and_ideas: 'Information and Ideas',
  craft_and_structure: 'Craft and Structure',
  expression_of_ideas: 'Expression of Ideas',
  standard_english_conventions: 'Standard English Conventions',
  algebra: 'Algebra',
  advanced_math: 'Advanced Math',
  problem_solving_and_data_analysis: 'Problem-Solving and Data Analysis',
  geometry_and_trigonometry: 'Geometry and Trigonometry',
}

export const TIERS = [1, 2, 3]

export const TIER_LABELS = { 1: 'Easy', 2: 'Medium', 3: 'Hard' }

export function domainLabel(id) {
  return DOMAIN_LABELS[id] ?? id
}

export function sectionLabel(id) {
  return SECTIONS[id]?.label ?? id
}
