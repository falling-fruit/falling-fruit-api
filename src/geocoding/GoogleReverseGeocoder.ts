const ENDPOINT = 'https://maps.googleapis.com/maps/api/geocode/json'

const CITY_COMPONENTS = [
  'locality',
  'sublocality',
  'administrative_area_level_3',
  'administrative_area_level_2',
]

export type ReverseGeocoded = {
  address: string
  city: string | null
  state: string | null
  country: string | null
}

export class OverQueryLimitError extends Error {}

type AddressComponent = { long_name: string; types: string[] }

type GoogleResponse = {
  status: string
  error_message?: string
  results: {
    formatted_address: string
    address_components: AddressComponent[]
  }[]
}

function component(
  components: AddressComponent[],
  type: string,
): string | null {
  return components.find((c) => c.types.includes(type))?.long_name ?? null
}

export class GoogleReverseGeocoder {
  private apiKey: string
  private fetchFn: typeof fetch

  constructor(apiKey: string, fetchFn: typeof fetch = fetch) {
    this.apiKey = apiKey
    this.fetchFn = fetchFn
  }

  private async query(params: Record<string, string>) {
    const url = new URL(ENDPOINT)
    for (const [key, value] of Object.entries({
      ...params,
      key: this.apiKey,
    })) {
      url.searchParams.set(key, value)
    }
    const response = await this.fetchFn(url)
    if (!response.ok) {
      throw new Error(`Geocoding request failed: HTTP ${response.status}`)
    }
    const body = (await response.json()) as GoogleResponse
    if (body.status === 'OK') {
      return body.results
    }
    if (body.status === 'ZERO_RESULTS') {
      return []
    }
    if (
      body.status === 'OVER_QUERY_LIMIT' ||
      body.status === 'OVER_DAILY_LIMIT'
    ) {
      throw new OverQueryLimitError(body.error_message ?? body.status)
    }
    throw new Error(
      `Geocoding failed: ${body.status} ${body.error_message ?? ''}`.trim(),
    )
  }

  async reverseGeocode(
    lat: number,
    lng: number,
  ): Promise<ReverseGeocoded | null> {
    const [result] = await this.query({ latlng: `${lat},${lng}` })
    if (!result) {
      return null
    }
    const components = result.address_components
    const cityType = CITY_COMPONENTS.find((type) =>
      components.some((c) => c.types.includes(type)),
    )
    return {
      address: result.formatted_address,
      city: cityType ? component(components, cityType) : null,
      state: component(components, 'administrative_area_level_1'),
      country: component(components, 'country'),
    }
  }
}
