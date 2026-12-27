import type { FoodSearchResult } from '../../types/foodSearch.ts'
import { localApiHeaders } from '../localApi.ts'
import { FoodSearchError } from './errors.ts'
import { normalizeUsdaFood, normalizeUsdaSearchResponse } from './usdaNormalize.ts'

const SEARCH_MIN_LENGTH = 2
const SEARCH_MAX_LENGTH = 80

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException
    ? error.name === 'AbortError'
    : error instanceof Error && error.name === 'AbortError'
}

function errorCode(raw: unknown): string {
  if (typeof raw !== 'object' || raw === null) return ''
  const error = 'error' in raw ? raw.error : undefined
  return typeof error === 'string' ? error : ''
}

const INVALID_PROVIDER_DATA = "The nutrition database returned data we can't use."

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text()
  if (text === '') {
    if (response.ok) {
      throw new FoodSearchError('invalid', INVALID_PROVIDER_DATA, response.status)
    }
    return null
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    if (response.ok) {
      throw new FoodSearchError('invalid', INVALID_PROVIDER_DATA, response.status)
    }
    return null
  }
}

function throwForFailure(response: Response, body: unknown): never {
  const code = errorCode(body)
  if (response.status === 503 || code === 'unconfigured') {
    throw new FoodSearchError(
      'unconfigured',
      "Food search isn't configured on the server.",
      response.status,
    )
  }
  if (response.status === 404 || code === 'not_found') {
    throw new FoodSearchError('not_found', 'Food not found.', response.status)
  }
  if (response.status === 429 || code === 'rate_limited') {
    throw new FoodSearchError(
      'rate_limited',
      'Food search rate limited.',
      response.status,
    )
  }
  throw new FoodSearchError(
    'http',
    "Couldn't reach the nutrition database.",
    response.status,
  )
}

async function requestJson(url: string, signal?: AbortSignal): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: localApiHeaders(),
      signal,
    })
  } catch (error) {
    if (isAbortError(error)) {
      throw new FoodSearchError('aborted', 'Search cancelled.')
    }
    throw new FoodSearchError('network', "Couldn't reach the nutrition database.")
  }

  const body = await readJson(response)
  if (!response.ok) throwForFailure(response, body)
  return body
}

export function normalizeSearchQuery(query: string): string {
  return query.trim().replace(/\s+/g, ' ')
}

export async function searchFoods(
  query: string,
  options?: { signal?: AbortSignal; generic?: boolean },
): Promise<FoodSearchResult[]> {
  const normalized = normalizeSearchQuery(query)
  if (normalized.length < SEARCH_MIN_LENGTH) return []
  const q = encodeURIComponent(normalized.slice(0, SEARCH_MAX_LENGTH))
  const generic = options?.generic ? '&generic=1' : ''
  const body = await requestJson(`/api/foods/search?q=${q}${generic}`, options?.signal)
  const results = normalizeUsdaSearchResponse(body)
  if (!results) {
    throw new FoodSearchError('invalid', INVALID_PROVIDER_DATA)
  }
  return results
}

export async function getFoodDetails(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<FoodSearchResult> {
  if (!/^\d+$/.test(id)) {
    throw new FoodSearchError('invalid', 'Invalid food id.')
  }
  const body = await requestJson(`/api/foods/${id}`, options?.signal)
  const food = normalizeUsdaFood(body)
  if (!food) {
    throw new FoodSearchError('invalid', INVALID_PROVIDER_DATA)
  }
  return food
}
