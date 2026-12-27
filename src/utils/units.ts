const KG_PER_LB = 0.45359237
const CM_PER_INCH = 2.54
const LITERS_PER_FL_OZ = 0.0295735
const INCHES_PER_FOOT = 12

export const lbsToKg = (lbs: number): number => lbs * KG_PER_LB

export const kgToLbs = (kg: number): number => kg / KG_PER_LB

export const feetAndInchesToCm = (feet: number, inches: number): number =>
  (feet * INCHES_PER_FOOT + inches) * CM_PER_INCH

export const feetAndInchesToTotalInches = (
  feet: number,
  inches: number,
): number => feet * INCHES_PER_FOOT + inches

export const flOzToLiters = (ounces: number): number =>
  ounces * LITERS_PER_FL_OZ

export const roundTo = (value: number, decimals: number): number => {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}
