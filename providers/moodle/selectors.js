export const S = {
  que: ['.que'],
  text: ['.qtext'],
  label: ['[data-region="answer-label"] .flex-fill', '[data-region="answer-label"]', 'label'],
  gap: 'select, input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"])',
  choice: '.answer input[type="radio"], .answer input[type="checkbox"]',
  line: '.formulation input[type="text"]',
  tiny: '.answer iframe[id$="_ifr"]',
  atto: '.answer .editor_atto_content',
  area: '.answer textarea',
  hidden: '.accesshide, .visually-hidden, .subq'
}
