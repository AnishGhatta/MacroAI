/** Custom header required on local MacroAI API requests. */
export const LOCAL_API_REQUEST_HEADER = 'X-MacroAI-Request'
export const LOCAL_API_REQUEST_HEADER_VALUE = '1'

export function localApiHeaders(
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    Accept: 'application/json',
    [LOCAL_API_REQUEST_HEADER]: LOCAL_API_REQUEST_HEADER_VALUE,
    ...extra,
  }
}
