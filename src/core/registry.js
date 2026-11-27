let list

export const providers = () => (list ??= fetch(chrome.runtime.getURL('providers/index.json')).then(r => r.json()))
