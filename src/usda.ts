const PROFILE_URL = 'https://plants.sc.egov.usda.gov/plant-profile/'

export const USDA_PROFILE_URL_PATTERN =
  /^https:\/\/plants\.sc\.egov\.usda\.gov\/plant-profile\/([A-Za-z0-9-]+)$/

export function usdaProfileUrl(symbol: string): string {
  return `${PROFILE_URL}${symbol}`
}

export function usdaSymbol(url: string): string | null {
  return USDA_PROFILE_URL_PATTERN.exec(url)?.[1] ?? null
}
