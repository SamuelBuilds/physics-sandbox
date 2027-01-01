// Loads the Eruda console, only when the address contains ?debug.
// The integrity value makes the browser reject a file that was changed.
export function loadDebugConsole() {
  if (!new URLSearchParams(location.search).has('debug')) return;
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/npm/eruda@3.4.3/eruda.js';
  script.integrity = 'sha384-weDBY9jeIj4NqaiZF9f6PMAMMY4lIu+0CAI+TjBIE73RctCQOxDoEHltYnstRszI';
  script.crossOrigin = 'anonymous';
  script.onload = () => window.eruda.init();
  document.head.append(script);
}
