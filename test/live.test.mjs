// The four calls on live, https://api.datacircle.dev/v1, through Angular's fetch backend in Node, as a server-rendered
// page makes them. Five calls in all, well under the API's 60 a minute.
import './setup.mjs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { provideHttpClient, withFetch } from '@angular/common/http'
import { provideZonelessChangeDetection } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { firstValueFrom } from 'rxjs'
import { DatacircleError, DatacircleService } from '../dist/fesm2022/datacircle-angular.mjs'

TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(withFetch())] })
const service = () => TestBed.inject(DatacircleService)

test('live: every API, who is best for one, plan search, a provider, a refusal', async () => {
  const apis = await firstValueFrom(service().apis())
  assert.ok(apis.length > 10, `${apis.length} APIs`)
  const finder = apis.find(api => api.slug === 'email-finder')
  assert.ok(finder?.plans > 0 && finder.best?.provider, JSON.stringify(finder))

  const best = await firstValueFrom(service().best('email-finder', { limit: 3 }))
  assert.equal(best.plans.length, 3)
  assert.deepEqual(best.plans.map(plan => plan.rank), [1, 2, 3])
  assert.match(best.bestPage, /^https:\/\/datacircle\.dev\//)

  const plans = await firstValueFrom(service().plans({ api: 'email-finder', sort: 'price', limit: 5 }))
  assert.equal(plans.plans.length, 5)
  const prices = plans.plans.map(plan => plan.perThousand).filter(price => price !== null)
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b))

  const provider = await firstValueFrom(service().provider('bright-data', { plans: 'none' }))
  assert.equal(provider.slug, 'bright-data')
  assert.ok(provider.apis.length > 0 && provider.apis.every(api => !('plans' in api)))

  await assert.rejects(firstValueFrom(service().best('nope')), error => {
    assert.ok(error instanceof DatacircleError)
    assert.equal(error.status, 404)
    assert.match(error.message, /nope/)
    assert.ok(error.body.slugs.includes('email-finder'))
    return true
  })
  console.log(`live: ${apis.length} APIs; best email finder ${best.plans[0].provider} ${best.plans[0].plan} ${best.plans[0].score}/100; cheapest ${plans.plans[0].provider} $${plans.plans[0].perThousand}; Bright Data on ${provider.apis.length} APIs`)
})
