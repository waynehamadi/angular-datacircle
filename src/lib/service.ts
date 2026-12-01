// A client of Datacircle's open API, https://api.datacircle.dev/v1: no key and no account. It calls through the app's
// HttpClient, so its calls pass the app's interceptors, and a server-rendered page hands its answers to the browser.
import { isPlatformServer } from '@angular/common'
import { HttpClient, HttpErrorResponse } from '@angular/common/http'
import { inject, Injectable, PendingTasks, PLATFORM_ID } from '@angular/core'
import { catchError, defer, finalize, Observable, switchMap, throwError, timeout, timer } from 'rxjs'
import { BASE_URL, VERSION } from './constants'
import { DatacircleError, toDatacircleError } from './error'
import { DATACIRCLE_OPTIONS } from './options'
import type {
  DatacircleApi,
  DatacircleBest,
  DatacircleBestParams,
  DatacirclePlans,
  DatacirclePlansParams,
  DatacircleProvider,
  DatacircleProviderParams,
} from './types'

// A 429 is waited for once, this long at most, so that a page never hangs on the limit.
const LONGEST_WAIT_S = 30
const TIMEOUT_MS = 30_000

/** The query sent: a value left out, null or empty is no parameter. */
function query(params: object | undefined): string {
  const search = new URLSearchParams()
  for (const [name, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null) continue
    const sent = String(value).trim()
    if (sent !== '') search.set(name, sent)
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

/** The path of a slug: trimmed, its characters escaped. */
function slugPath(slug: string): string {
  return encodeURIComponent(String(slug ?? '').trim())
}

/** The four calls of Datacircle's API, each an Observable of its answer that fails with a `DatacircleError`. */
@Injectable({ providedIn: 'root' })
export class DatacircleService {
  private readonly http = inject(HttpClient)
  private readonly pendingTasks = inject(PendingTasks)
  private readonly options = inject(DATACIRCLE_OPTIONS, { optional: true }) ?? {}
  // Only the server sends a User-Agent of ours: in a browser the header would add a CORS preflight to each call.
  private readonly onServer = isPlatformServer(inject(PLATFORM_ID))

  /** The API's address, without a trailing slash. */
  readonly baseUrl = (this.options.baseUrl || BASE_URL).replace(/\/+$/, '')
  private readonly timeout = this.options.timeout ?? TIMEOUT_MS

  /** The address of a call: the API's address, the path and its parameters. */
  url(path: string, params?: object): string {
    return `${this.baseUrl}${path}${query(params)}`
  }

  /**
   * Every API on Datacircle's sheet, with its slug, how many plans and providers it has, its best plan and its pages.
   * `GET /apis`
   */
  apis(): Observable<DatacircleApi[]> {
    return this.get(this.url('/apis'))
  }

  /**
   * An API's plans, best first by their score out of 100, each with its rank. `GET /apis/{slug}/best`
   * @param slug The API's slug, like "email-finder": `apis()` gives every slug.
   */
  best(slug: string, params?: DatacircleBestParams): Observable<DatacircleBest> {
    return this.get(this.url(`/apis/${slugPath(slug)}/best`, { limit: params?.limit }))
  }

  /**
   * Every plan, or one API's, or those whose provider or plan name holds every word of `query`, sorted by score, provider
   * or price. `GET /plans`
   */
  plans(params?: DatacirclePlansParams): Observable<DatacirclePlans> {
    return this.get(this.url('/plans', {
      api: params?.api, query: params?.query, sort: params?.sort, limit: params?.limit, offset: params?.offset,
    }))
  }

  /**
   * One provider on every API it sells: its rank on each and its plans there. `GET /providers/{slug}`
   * @param slug The provider's slug, like "bright-data".
   */
  provider(slug: string, params?: DatacircleProviderParams): Observable<DatacircleProvider> {
    return this.get(this.url(`/providers/${slugPath(slug)}`, { plans: params?.plans }))
  }

  /** One GET of an address of the API, its JSON answer, a 429 waited for once. */
  get<T>(url: string): Observable<T> {
    return this.send<T>(url).pipe(
      catchError((error: unknown) => {
        if (!(error instanceof HttpErrorResponse) || error.status !== 429) return throwError(() => error)
        const seconds = Number(error.headers.get('retry-after'))
        const wait = Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, LONGEST_WAIT_S) * 1000 : 1000
        // A server-rendered page waits for the call again, as it waits for HttpClient's own calls.
        return defer(() => {
          const done = this.pendingTasks.add()
          return timer(wait).pipe(finalize(done))
        }).pipe(switchMap(() => this.send<T>(url)))
      }),
      catchError((error: unknown) => throwError(() => toDatacircleError(error, url))),
    )
  }

  /** One request, its answer within the timeout. */
  private send<T>(url: string): Observable<T> {
    const headers: Record<string, string> = this.onServer ? { 'user-agent': `datacircle-angular/${VERSION}` } : {}
    return this.http.get<T>(url, { headers }).pipe(
      timeout({
        first: this.timeout,
        with: () => throwError(() => new DatacircleError(`Datacircle's API didn't answer in ${this.timeout / 1000} s`, 0, url)),
      }),
    )
  }
}
