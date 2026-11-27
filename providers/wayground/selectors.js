export const S = {
  root: ['[data-quesid]', '[data-testid="question-container"]', 'main'],
  text: ['[data-highlight-block="stem"]', '#questionText .content-slot', '[data-testid="question-container-text"]', '.drag-drop-text', '#questionText'],
  option: ['button[data-testid^="option-trigger-"]', '[data-cy^="option-"]'],
  label: ['[data-highlight-block^="option:"] p', '[data-highlight-block^="option:"]'],
  input: ['textarea', 'input[type="text"]', '[contenteditable="true"]'],
  submit: ['button[data-testid*="submit"]', 'button[class*="submit"]'],
  multi: 'input[type="checkbox"], [role="checkbox"], [aria-checked]',
  picked: '[aria-pressed="true"], [aria-checked="true"], [data-selected="true"]'
}
