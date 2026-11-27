const P = (id, name, patch) => ({ id, name, patch })

export const PRESETS = [
  P('deepseek', 'DeepSeek chat', { url: 'https://api.deepseek.com', model: 'deepseek-chat' }),
  P('deepseek-reasoner', 'DeepSeek reasoner', { url: 'https://api.deepseek.com', model: 'deepseek-reasoner', json: false, maxTokens: 8192, timeout: 180 }),
  P('openai', 'OpenAI', { url: 'https://api.openai.com/v1', model: 'gpt-4o-mini', caps: { image: true } }),
  P('anthropic', 'Anthropic', { format: 'anthropic', model: 'claude-haiku-5-5', caps: { image: true } }),
  P('gemini', 'Gemini', { format: 'gemini', model: 'gemini-2.5-flash', caps: { image: true, audio: true, video: true } }),
  P('openrouter', 'OpenRouter', { url: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini', caps: { image: true } }),
  P('groq', 'Groq', { url: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' }),
  P('ollama', 'Ollama local', { url: 'http://localhost:11434/v1', model: 'llama3.2', key: 'ollama' }),
  P('custom', 'Custom template', {
    format: 'custom',
    headers: '{"Authorization":"Bearer {{key}}"}',
    body: '{"model":"{{model}}","messages":[{"role":"system","content":"{{system}}"},{"role":"user","content":"{{prompt}}"}]}',
    path: 'choices.0.message.content'
  })
]
