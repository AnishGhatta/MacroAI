/** Photo analysis result from Phase 6A. Kept local so the client does not import server modules. */
export interface PhotoMeal {
  foods: PhotoMealFood[]
  needsClarification: boolean
  clarification: string | null
}

export interface PhotoMealFood {
  name: string
  quantity: number | null
  unit: string | null
  quantitySpecified: false
  quantityEstimated: boolean
  preparation: string | null
  brand: string | null
  needsClarification: boolean
  clarification: string | null
}

export interface PreparedMealPhoto {
  fileName: string
  previewBlob: Blob
  dataUrl: string
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
  width: number
  height: number
  byteLength: number
  recompressed: boolean
}
