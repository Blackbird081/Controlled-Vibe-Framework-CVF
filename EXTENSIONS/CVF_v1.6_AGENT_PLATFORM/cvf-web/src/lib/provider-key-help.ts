// Text Encoding Exception: the key setup message includes Vietnamese UI copy.
export function serverProviderKeyHelp(provider: string, lang: 'vi' | 'en'): string {
  const names: Readonly<Record<string, string>> = {
    openai: 'OpenAI',
    claude: 'Anthropic',
    gemini: 'Google Gemini',
    alibaba: 'Alibaba Cloud',
    openrouter: 'OpenRouter',
    deepseek: 'DeepSeek',
  };
  const name = names[provider] ?? provider;
  return lang === 'vi'
    ? `CVF Web cần khóa của ${name}. Bấm đúp Configure-CVF-Web-Keys.cmd, chọn ${name}, lưu khóa rồi mở lại CVF Web.`
    : `CVF Web needs a ${name} key. Double-click Configure-CVF-Web-Keys.cmd, choose ${name}, save the key, then reopen CVF Web.`;
}
