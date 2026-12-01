// The service and the resources on a stand-in: HttpTestingController for each call's request, then a server of ours on
// 127.0.0.1 behind Angular's own fetch backend for what the wire does (gzip, a 429, a page that isn't JSON, a timeout).
import './setup.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { provideHttpClient, withFetch } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { ApplicationRef, PLATFORM_ID, provideZonelessChangeDetection, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { firstValueFrom } from 'rxjs'
import {
  datacircleApisResource, datacircleBestResource, datacirclePlansResource, datacircleProviderResource,
  DatacircleError, DatacircleService, provideDatacircle, VERSION,
} from '../dist/fesm2022/datacircle-angular.mjs'

const fixture = name => JSON.parse(readFileSync(new URL(`fixtures/${name}`, import.meta.url)))
const API = 'https://api.datacircle.dev/v1'

function testing(platform = 'browser', ...providers) {
  TestBed.resetTestingModule()
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(), { provide: PLATFORM_ID, useValue: platform },
      provideHttpClient(), provideHttpClientTesting(), ...providers,
    ],
  })
  return { service: TestBed.inject(DatacircleService), http: TestBed.inject(HttpTestingController) }
}

const settle = () => TestBed.inject(ApplicationRef).whenStable()
const tick = async () => { TestBed.tick(); await new Promise(resolve => setTimeout(resolve, 0)); TestBed.tick() }

test('each call asks its address, only the parameters given', async () => {
  const { service, http } = testing()
  const calls = [
    [service.apis(), '/apis', 'apis.json'],
    [service.best(' email-finder ', { limit: 3 }), '/apis/email-finder/best?limit=3', 'best-email-finder.json'],
    [service.best('email-finder'), '/apis/email-finder/best', 'best-email-finder.json'],
    [service.best('a/b c'), '/apis/a%2Fb%20c/best', 'best-email-finder.json'],
    [service.plans({ api: 'email-finder', query: 'bright data', sort: 'price', limit: 5, offset: 10 }),
      '/plans?api=email-finder&query=bright+data&sort=price&limit=5&offset=10', 'plans.json'],
    [service.plans({ api: '', query: '  ', sort: undefined, limit: null }), '/plans', 'plans.json'],
    [service.plans(), '/plans', 'plans.json'],
    [service.provider('bright-data', { plans: 'none' }), '/providers/bright-data?plans=none', 'provider-bright-data.json'],
  ]
  for (const [call, path, answer] of calls) {
    const got = firstValueFrom(call)
    const request = http.expectOne(API + path)
    assert.equal(request.request.method, 'GET')
    assert.equal(request.request.headers.has('user-agent'), false, 'no User-Agent of ours from a browser')
    request.flush(fixture(answer))
    assert.deepEqual(await got, fixture(answer))
  }
  http.verify()
})

test('on the server each call names the package in its User-Agent', async () => {
  const { service, http } = testing('server')
  const got = firstValueFrom(service.apis())
  const request = http.expectOne(`${API}/apis`)
  assert.equal(request.request.headers.get('user-agent'), `datacircle-angular/${VERSION}`)
  request.flush([])
  assert.deepEqual(await got, [])
})

test('provideDatacircle sets the address', async () => {
  const { service, http } = testing('browser', provideDatacircle({ baseUrl: 'https://proxy.example/v1/' }))
  assert.equal(service.baseUrl, 'https://proxy.example/v1')
  const got = firstValueFrom(service.provider('hunter'))
  http.expectOne('https://proxy.example/v1/providers/hunter').flush({ provider: 'Hunter' })
  assert.deepEqual(await got, { provider: 'Hunter' })
})

test('a refusal is a DatacircleError in the API\'s words', async () => {
  const { service, http } = testing()
  const missing = firstValueFrom(service.best('nope'))
  http.expectOne(`${API}/apis/nope/best`).flush(fixture('error-404.json'), { status: 404, statusText: 'Not Found' })
  await assert.rejects(missing, error => {
    assert.ok(error instanceof DatacircleError)
    assert.equal(error.status, 404)
    assert.equal(error.message, fixture('error-404.json').error)
    assert.ok(error.body.slugs.includes('email-finder'))
    assert.equal(error.url, `${API}/apis/nope/best`)
    return true
  })
  const wrong = firstValueFrom(service.best('email-finder', { limit: 99 }))
  http.expectOne(`${API}/apis/email-finder/best?limit=99`).flush({ error: 'limit must be 1 to 50' }, { status: 400, statusText: 'Bad Request' })
  await assert.rejects(wrong, { name: 'DatacircleError', status: 400, message: 'limit must be 1 to 50' })
  const html = firstValueFrom(service.apis())
  http.expectOne(`${API}/apis`).flush('<html>Bad gateway</html>', { status: 502, statusText: 'Bad Gateway' })
  await assert.rejects(html, { name: 'DatacircleError', status: 502, message: "Datacircle's API answered 502 with no JSON" })
})

test('a 429 is waited for once, as long as Retry-After says, then called again', async () => {
  const { service, http } = testing()
  const got = firstValueFrom(service.apis())
  http.expectOne(`${API}/apis`).flush({ error: 'too many calls' }, { status: 429, statusText: 'Too Many Requests', headers: { 'retry-after': '1' } })
  const asked = Date.now()
  await new Promise(resolve => setTimeout(resolve, 900))
  http.expectNone(`${API}/apis`)
  await new Promise(resolve => setTimeout(resolve, 200))
  http.expectOne(`${API}/apis`).flush([{ slug: 'email-finder' }])
  assert.deepEqual(await got, [{ slug: 'email-finder' }])
  assert.ok(Date.now() - asked >= 1000)

  const twice = firstValueFrom(service.apis())
  http.expectOne(`${API}/apis`).flush({ error: 'too many calls' }, { status: 429, statusText: 'Too Many Requests', headers: { 'retry-after': '1' } })
  await new Promise(resolve => setTimeout(resolve, 1100))
  http.expectOne(`${API}/apis`).flush({ error: 'too many calls' }, { status: 429, statusText: 'Too Many Requests', headers: { 'retry-after': '1' } })
  await assert.rejects(twice, { name: 'DatacircleError', status: 429, message: 'too many calls' })
  http.verify()
})

test('a resource calls again when its parameters change, and makes no call for an empty slug', async () => {
  const { http } = testing()
  const slug = signal('email-finder')
  const limit = signal(3)
  const best = TestBed.runInInjectionContext(() => datacircleBestResource(() => ({ slug: slug(), limit: limit() })))
  await tick()
  assert.equal(best.isLoading(), true)
  http.expectOne(`${API}/apis/email-finder/best?limit=3`).flush(fixture('best-email-finder.json'))
  await settle()
  assert.equal(best.hasValue(), true)
  assert.equal(best.value().api, fixture('best-email-finder.json').api)

  limit.set(5)
  await tick()
  http.expectOne(`${API}/apis/email-finder/best?limit=5`).flush(fixture('best-email-finder.json'))
  await settle()

  slug.set('  ')
  await tick()
  http.expectNone(req => true)
  assert.equal(best.status(), 'idle')

  slug.set('nope')
  await tick()
  http.expectOne(`${API}/apis/nope/best?limit=5`).flush(fixture('error-404.json'), { status: 404, statusText: 'Not Found' })
  await settle()
  assert.equal(best.status(), 'error')
  assert.ok(best.error() instanceof DatacircleError)
  assert.equal(best.error().status, 404)

  best.reload()
  await tick()
  http.expectOne(`${API}/apis/nope/best?limit=5`).flush(fixture('error-404.json'), { status: 404, statusText: 'Not Found' })
  await settle()
  http.verify()
})

test('every resource, with parameters as they are or as a function', async () => {
  const { http } = testing()
  const [apis, plans, provider, none] = TestBed.runInInjectionContext(() => [
    datacircleApisResource(),
    datacirclePlansResource({ api: 'email-finder', sort: 'price', limit: 5 }),
    datacircleProviderResource(() => ({ slug: 'bright-data', plans: 'best' })),
    datacircleProviderResource(() => undefined),
  ])
  await tick()
  http.expectOne(`${API}/apis`).flush(fixture('apis.json'))
  http.expectOne(`${API}/plans?api=email-finder&sort=price&limit=5`).flush(fixture('plans.json'))
  http.expectOne(`${API}/providers/bright-data?plans=best`).flush(fixture('provider-bright-data.json'))
  await settle()
  assert.equal(apis.value().length, fixture('apis.json').length)
  assert.equal(plans.value().total, fixture('plans.json').total)
  assert.equal(provider.value().slug, 'bright-data')
  assert.equal(none.status(), 'idle')
  http.verify()
})

test('a resource made outside an injection context needs its injector', () => {
  testing()
  assert.throws(() => datacircleApisResource(), /NG0203|injection context/)
  const apis = datacircleApisResource({ injector: TestBed.inject(ApplicationRef).injector })
  assert.equal(typeof apis.reload, 'function')
})

// What the wire does, through Angular's fetch backend: a stand-in server of ours on 127.0.0.1.
function stand(handler) {
  const seen = []
  const server = createServer((request, response) => { seen.push(request); handler(request, response, seen.length) })
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({
    base: `http://127.0.0.1:${server.address().port}/v1`, seen, close: () => { server.closeAllConnections(); server.close() },
  })))
}

function onFetch(base, timeout) {
  TestBed.resetTestingModule()
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection(), provideHttpClient(withFetch()), provideDatacircle({ baseUrl: base, timeout })],
  })
  return TestBed.inject(DatacircleService)
}

test('gzip is asked for and unpacked', async () => {
  const server = await stand((request, response) => {
    response.writeHead(200, { 'content-type': 'application/json', 'content-encoding': 'gzip' })
    response.end(gzipSync(JSON.stringify(fixture('apis.json'))))
  })
  try {
    const service = onFetch(server.base)
    assert.deepEqual(await firstValueFrom(service.apis()), fixture('apis.json'))
    assert.match(server.seen[0].headers['accept-encoding'], /gzip/)
    assert.equal(server.seen[0].headers['user-agent'], `datacircle-angular/${VERSION}`)
    assert.equal(server.seen[0].url, '/v1/apis')
  } finally { server.close() }
})

test('a 429 over the wire, then the answer', async () => {
  const server = await stand((request, response, count) => {
    if (count === 1) {
      response.writeHead(429, { 'content-type': 'application/json', 'retry-after': '1' })
      return response.end(JSON.stringify({ error: 'too many calls' }))
    }
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify(fixture('plans.json')))
  })
  try {
    const service = onFetch(server.base)
    assert.deepEqual(await firstValueFrom(service.plans({ api: 'email-finder' })), fixture('plans.json'))
    assert.equal(server.seen.length, 2)
  } finally { server.close() }
})

test('a 200 that is not JSON, a server that never answers, a refused port', async () => {
  const server = await stand((request, response) => {
    if (request.url.startsWith('/v1/apis')) {
      response.writeHead(200, { 'content-type': 'text/html' })
      return response.end('<html>a login page</html>')
    }
    // /v1/plans: never answered.
  })
  try {
    const service = onFetch(server.base, 300)
    await assert.rejects(firstValueFrom(service.apis()), { name: 'DatacircleError', status: 200, message: "Datacircle's API answered 200 with no JSON" })
    const asked = Date.now()
    await assert.rejects(firstValueFrom(service.plans()), { name: 'DatacircleError', status: 0, message: "Datacircle's API didn't answer in 0.3 s" })
    assert.ok(Date.now() - asked < 2000)
  } finally { server.close() }
  const port = await new Promise(resolve => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)) }) })
  const service = onFetch(`http://127.0.0.1:${port}/v1`)
  await assert.rejects(firstValueFrom(service.apis()), error => error instanceof DatacircleError && error.status === 0 && /couldn't be reached/.test(error.message))
})
