/** True when a lazy page failed to load, which usually needs a full reload. */
export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  const text = `${error.name} ${error.message}`.toLowerCase()
  return (
    text.includes('failed to fetch dynamically imported module') ||
    text.includes('error loading dynamically imported module') ||
    text.includes('loading chunk') ||
    text.includes('chunkloaderror')
  )
}
