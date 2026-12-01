// The four calls as signals: each function makes a resource whose value, error and isLoading follow its parameters.
import { assertInInjectionContext, inject, Injector, ResourceRef } from '@angular/core'
import { rxResource } from '@angular/core/rxjs-interop'
import type { Observable } from 'rxjs'
import { DatacircleService } from './service'
import type {
  DatacircleApi,
  DatacircleBest,
  DatacircleBestParams,
  DatacirclePlans,
  DatacirclePlansParams,
  DatacircleProvider,
  DatacircleProviderParams,
} from './types'

export interface DatacircleResourceOptions {
  /** The injector to make the resource in, when you make it outside a constructor or a field's initializer. */
  injector?: Injector
}

/** The parameters of `datacircleBestResource`: the API's slug and how many plans. */
export interface DatacircleBestRequest extends DatacircleBestParams {
  /** The API's slug, like "email-finder". */
  slug: string
}

/** The parameters of `datacircleProviderResource`: the provider's slug and which plans. */
export interface DatacircleProviderRequest extends DatacircleProviderParams {
  /** The provider's slug, like "bright-data". */
  slug: string
}

/** Parameters as they are, or a function of signals that gives them: undefined makes no call. */
export type DatacircleParams<P> = P | (() => P | undefined)

function make<P extends object, T>(
  maker: (...args: never[]) => unknown,
  params: DatacircleParams<P>,
  load: (service: DatacircleService, params: P) => Observable<T>,
  options: DatacircleResourceOptions | undefined,
): ResourceRef<T | undefined> {
  if (!options?.injector) assertInInjectionContext(maker)
  const injector = options?.injector ?? inject(Injector)
  const service = injector.get(DatacircleService)
  const read = typeof params === 'function' ? params as () => P | undefined : () => params
  return rxResource<T, P | undefined>({
    params: () => {
      const sent = read()
      // A slug left empty makes no call.
      if (!sent || ('slug' in sent && !String((sent as { slug?: unknown }).slug ?? '').trim())) return undefined
      return sent
    },
    stream: ({ params: sent }) => load(service, sent as P),
    injector,
  })
}

/** Every API on Datacircle's sheet: `GET /apis`. */
export function datacircleApisResource(options?: DatacircleResourceOptions): ResourceRef<DatacircleApi[] | undefined> {
  return make(datacircleApisResource, {}, service => service.apis(), options)
}

/** An API's plans, best first: `GET /apis/{slug}/best`. */
export function datacircleBestResource(
  params: DatacircleParams<DatacircleBestRequest>,
  options?: DatacircleResourceOptions,
): ResourceRef<DatacircleBest | undefined> {
  return make(datacircleBestResource, params, (service, { slug, ...rest }) => service.best(slug, rest), options)
}

/** Plans found by API, provider or plan name, sorted by score, provider or price: `GET /plans`. */
export function datacirclePlansResource(
  params: DatacircleParams<DatacirclePlansParams>,
  options?: DatacircleResourceOptions,
): ResourceRef<DatacirclePlans | undefined> {
  return make(datacirclePlansResource, params, (service, sent) => service.plans(sent), options)
}

/** One provider on every API it sells: `GET /providers/{slug}`. */
export function datacircleProviderResource(
  params: DatacircleParams<DatacircleProviderRequest>,
  options?: DatacircleResourceOptions,
): ResourceRef<DatacircleProvider | undefined> {
  return make(datacircleProviderResource, params, (service, { slug, ...rest }) => service.provider(slug, rest), options)
}
