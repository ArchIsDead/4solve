if (!window.__4solve) {
  window.__4solve = 1
  import(chrome.runtime.getURL('src/content/run.js')).then(m => m.start())
}
