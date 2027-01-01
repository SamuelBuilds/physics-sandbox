// The buttons that choose what a tap creates. Returns a function that
// gives the name of the chosen tool.
export function createToolPicker() {
  const buttons = [...document.querySelectorAll('[data-tool]')];
  let current = buttons.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.tool;

  for (const button of buttons) {
    button.addEventListener('click', () => {
      current = button.dataset.tool;
      for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
    });
  }
  return () => current;
}
