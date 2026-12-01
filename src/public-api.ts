/*
 * @datacircle/angular: Datacircle's open API, https://api.datacircle.dev/v1, in Angular. No key and no account.
 * https://datacircle.dev
 */
export { DatacircleBestPlans, DatacircleBestPlansTable } from './lib/best-plans.component'
export { BASE_URL, HOME, VERSION } from './lib/constants'
export { DatacircleCredit } from './lib/credit.component'
export { DatacircleError } from './lib/error'
export { formatPerThousand } from './lib/format'
export { DATACIRCLE_OPTIONS, provideDatacircle } from './lib/options'
export type { DatacircleOptions } from './lib/options'
export {
  datacircleApisResource,
  datacircleBestResource,
  datacirclePlansResource,
  datacircleProviderResource,
} from './lib/resources'
export type { DatacircleBestRequest, DatacircleParams, DatacircleProviderRequest, DatacircleResourceOptions } from './lib/resources'
export { DatacircleService } from './lib/service'
export type * from './lib/types'
