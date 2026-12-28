export function getTaskSnippet(markdown = '', maxLength = 120): string {
  const plain = markdown
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/[#*_`>~-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, Math.max(0, maxLength)).trimEnd()}…`;
}
