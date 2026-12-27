import { LOCAL_API_REQUEST_HEADER, LOCAL_API_REQUEST_HEADER_VALUE } from '../src/services/localApi.ts'

export const LOCAL_API_TEST_HEADERS = {
  [LOCAL_API_REQUEST_HEADER]: LOCAL_API_REQUEST_HEADER_VALUE,
}

export function localApiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  if (!headers.has(LOCAL_API_REQUEST_HEADER)) {
    headers.set(LOCAL_API_REQUEST_HEADER, LOCAL_API_REQUEST_HEADER_VALUE)
  }
  return fetch(input, { ...init, headers })
}
