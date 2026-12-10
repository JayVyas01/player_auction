const grouping = new Intl.NumberFormat('en-IN')

export const money = (n: number): string => grouping.format(n)

const localDigits = /[०-९૦-૯]/g
const toAscii = (d: string) => String((d.charCodeAt(0) - (d >= '૦' ? 0x0ae6 : 0x0966)))

/** Whole, non-negative amount from typed or imported text; null when it is not one. */
export function parseAmount(s: string | number): number | null {
  const text = String(s).replace(localDigits, toAscii).replace(/[\s,]/g, '')
  return /^\d+(\.0+)?$/.test(text) ? Number(text) : null
}
