const STOP_WORDS = new Set(['a', 'an', 'the', 'of', 'and', 'with', 'or', 'to', 'in'])

const TOKEN_ALIASES: Record<string, string> = {
  toasted: 'toast',
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function singularize(token: string): string {
  if (token.endsWith('ies') && token.length > 4) return `${token.slice(0, -3)}y`
  if (token.endsWith('oes') && token.length > 4) return token.slice(0, -2)
  if (
    (token.endsWith('ses') || token.endsWith('xes') || token.endsWith('zes')) &&
    token.length > 4
  ) {
    return token.slice(0, -2)
  }
  if (token.endsWith('s') && !token.endsWith('ss') && token.length > 3) {
    return token.slice(0, -1)
  }
  return token
}

export function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(' ')
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token))
    .map(singularize)
    .map((token) => TOKEN_ALIASES[token] ?? token)
}

export function uniqueTokens(values: readonly string[]): string[] {
  return [...new Set(values.flatMap((value) => tokenize(value)))]
}
