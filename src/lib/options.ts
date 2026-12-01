import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core'

export interface DatacircleOptions {
  /** The API's address: https://api.datacircle.dev/v1 when left out. Set it to call the API through a proxy of yours. */
  baseUrl?: string
  /** How long a call may take, in milliseconds: 30,000 when left out. */
  timeout?: number
}

/** The options `provideDatacircle()` gives `DatacircleService`. */
export const DATACIRCLE_OPTIONS = new InjectionToken<DatacircleOptions>('DATACIRCLE_OPTIONS')

/**
 * Sets the options of `DatacircleService`. The service works without it, on https://api.datacircle.dev/v1.
 * The service calls through the app's `HttpClient`: add `provideHttpClient(withFetch())` beside it.
 */
export function provideDatacircle(options: DatacircleOptions = {}): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: DATACIRCLE_OPTIONS, useValue: options }])
}
