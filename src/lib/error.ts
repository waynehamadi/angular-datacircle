import { HttpErrorResponse } from '@angular/common/http'
import type { DatacircleErrorBody } from './types'

/** A call that failed: the API's answer when it gave one, its status 0 when the API gave none. */
export class DatacircleError extends Error {
  /** The API's status, like 404, or 0 when the API couldn't be reached or didn't answer in time. */
  readonly status: number
  /** The API's answer, like `{"error": "no API has the slug nope", "slugs": [...]}`, or null. */
  readonly body: DatacircleErrorBody | null
  /** The address called. */
  readonly url: string

  constructor(message: string, status: number, url: string, body: DatacircleErrorBody | null = null, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'DatacircleError'
    this.status = status
    this.url = url
    this.body = body
  }
}

/** The JSON of a failed answer: HttpClient gives it parsed, as text, or as a parse failure of a 2xx. */
function json(error: HttpErrorResponse): { ok: boolean, body: unknown } {
  const sent = error.error
  if (typeof sent === 'string') {
    try {
      return { ok: true, body: JSON.parse(sent) }
    } catch {
      return { ok: false, body: null }
    }
  }
  // A 2xx that isn't JSON comes as the SyntaxError (fetch) or as { error: SyntaxError, text } (XMLHttpRequest).
  if (sent instanceof Error || (sent as { error?: unknown } | null)?.error instanceof Error) return { ok: false, body: null }
  if (sent && typeof sent === 'object') return { ok: true, body: sent }
  return { ok: false, body: null }
}

/** HttpClient's failure as a DatacircleError in the API's words. */
export function toDatacircleError(error: unknown, url: string): unknown {
  if (error instanceof DatacircleError || !(error instanceof HttpErrorResponse)) return error
  if (error.status === 0) {
    return new DatacircleError(`Datacircle's API couldn't be reached: ${error.message}`, 0, url, null, { cause: error })
  }
  const { ok, body } = json(error)
  if (!ok) return new DatacircleError(`Datacircle's API answered ${error.status} with no JSON`, error.status, url, null, { cause: error })
  const words = (body as DatacircleErrorBody | null)?.error
  return new DatacircleError(typeof words === 'string' ? words : `Datacircle's API answered ${error.status}`,
    error.status, url, (body ?? null) as DatacircleErrorBody | null, { cause: error })
}
