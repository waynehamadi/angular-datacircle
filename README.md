# Datacircle for Angular

Find the best GTM APIs. We benchmark all the GTM APIs and we put the results on our website.

Our website: https://datacircle.dev

This library gives your Angular app a service, four signal resources and two components. They call Datacircle's open API, https://api.datacircle.dev/v1. You need no key and no account.

| Service method | Resource | Answer | Call |
| --- | --- | --- | --- |
| `apis()` | `datacircleApisResource()` | Every GTM API on Datacircle, with the API's slug, number of plans, number of providers and best plan | `GET /apis` |
| `best(slug, { limit })` | `datacircleBestResource({ slug, limit })` | One API's plans, sorted by score out of 100, best first. Each plan comes with a rank | `GET /apis/{slug}/best` |
| `plans({ api, query, sort, limit, offset })` | `datacirclePlansResource({ api, query, sort, limit, offset })` | Search plans by API, provider name or plan name. You can sort them by score, provider or price | `GET /plans` |
| `provider(slug, { plans })` | `datacircleProviderResource({ slug, plans })` | The APIs a provider sells, and the provider's rank and plans on each API | `GET /providers/{slug}` |

## Install

```bash
npm install @datacircle/angular
```

The library works with Angular 20, 21 and 22. The Datacircle service sends each request through your app's `HttpClient`. Add `provideHttpClient(withFetch())` to your app's providers:

```ts
import { provideHttpClient, withFetch } from '@angular/common/http'
import { ApplicationConfig } from '@angular/core'
import { provideDatacircle } from '@datacircle/angular'

export const appConfig: ApplicationConfig = {
  providers: [provideHttpClient(withFetch()), provideDatacircle()],
}
```

`provideDatacircle()` is optional. Use `provideDatacircle()` to set your own API address or timeout.

## Show the best plans

`<datacircle-best-plans>` shows an API's best plans as a table:

```ts
import { Component } from '@angular/core'
import { DatacircleBestPlans } from '@datacircle/angular'

@Component({
  selector: 'app-email-finders',
  imports: [DatacircleBestPlans],
  template: `<datacircle-best-plans api="email-finder" [limit]="5" />`,
})
export class EmailFinders {}
```

The table shows each plan's rank, provider, name, score and price for 1,000 results. Each plan name links to the plan's page on datacircle.dev. A credit line under the table links to the page of the API's best plans. During loading, the component shows "Loading…". On a failed call, the component shows the error message from that call.

## Use the resources

Each resource is a signal resource. Each resource has `value()`, `error()`, `isLoading()`, `status()`, `hasValue()` and `reload()`. Make a resource in a field or in a constructor:

```ts
import { Component, signal } from '@angular/core'
import { datacircleBestResource } from '@datacircle/angular'

@Component({
  selector: 'app-best',
  template: `
    @if (best.hasValue()) {
      <ol>
        @for (plan of best.value()!.plans; track $index) {
          <li><a [href]="plan.page">{{ plan.provider }} {{ plan.plan }}</a>: {{ plan.score }}/100, \${{ plan.perThousand }} per 1,000</li>
        }
      </ol>
    } @else if (best.error(); as error) {
      <p>{{ error.message }}</p>
    } @else {
      <p>Loading…</p>
    }
    <button (click)="limit.set(10)">Show 10</button>
  `,
})
export class Best {
  readonly limit = signal(5)
  readonly best = datacircleBestResource(() => ({ slug: 'email-finder', limit: this.limit() }))
}
```

Give a resource the parameters as an object, or as a function that reads signals. Change a signal and the resource calls the API again. Return `undefined` from the function and the resource makes no call. The resource makes no call for an empty slug.

- **datacircleApisResource()** lists every API on our sheet, with the best plan for each.
- **datacircleBestResource({ slug, limit })** gives one API's plans, best first. Set `slug` to an API's slug, like `email-finder`. Set `limit` from 1 to 50 plans. Leave `limit` out and you get 10.
- **datacirclePlansResource({ api, query, sort, limit, offset })** searches every plan. Set `api` to an API's slug or name. Set `query` to words that must all be in the provider name or the plan name, like `bright data`. Sort by `score`, `provider` or `price`. Set `limit` from 1 to 50. Leave `limit` out and you get 10. Set `offset` to the number of plans to skip.
- **datacircleProviderResource({ slug, plans })** gives one provider, like `bright-data`, with the provider's rank on each API. Set `plans` to `all` for every plan on each API. Set `plans` to `best` for the best plan alone. Set `plans` to `none` for no plans.

To make a resource outside a field or a constructor, pass your injector: `datacircleApisResource({ injector })`.

The resources use Angular's `rxResource`. In Angular 20 and 21, Angular marks `rxResource` as experimental.

## Use the service

`DatacircleService` has four methods, one for each API call. Each method returns an Observable of the answer:

```ts
import { Component, inject } from '@angular/core'
import { AsyncPipe } from '@angular/common'
import { map } from 'rxjs'
import { DatacircleService } from '@datacircle/angular'

@Component({
  selector: 'app-bright-data',
  imports: [AsyncPipe],
  template: `<p>{{ apis | async }}</p>`,
})
export class BrightData {
  readonly apis = inject(DatacircleService)
    .provider('bright-data', { plans: 'none' })
    .pipe(map(provider => `${provider.provider} sells ${provider.apis.length} APIs`))
}
```

You can inject the service in components, in other services, in route resolvers and on the server.

## Server-side rendering

On a server-rendered page, the server calls the API and renders the answers into the HTML. Angular's `HttpClient` hands each answer to the browser. In the browser, the resources show the server's answers and make no call. After a failed call on the server, the browser calls the API again.

On the server, each call has the User-Agent `datacircle-angular/0.1.0`. In the browser, the calls keep the browser's own User-Agent.

## Credit

The API's data is under the CC BY 4.0 license. `<datacircle-credit />` gives the credit: a link to https://datacircle.dev that says "Data from Datacircle". Set `href` to the data's source page, like `best.bestPage`. To change the link text, put your words between the tags.

`<datacircle-best-plans-table [best]="answer" />` shows the `answer` from your code as the best plans table. The table also shows the credit link.

## Types

Each answer from the API has a TypeScript type. You can import the types:

```ts
import type { DatacircleApi, DatacirclePlan, DatacircleProvider } from '@datacircle/angular'
```

Each plan comes with `provider`, `plan`, `rank`, `score` and `perThousand`, the price of 1,000 results in dollars. Plans hold `pay`, the price of the plan, and `currency`, the currency of `pay`. The `page` field holds the link to the plan's page on datacircle.dev. The `pricingPage` and `docs` fields link the provider's pages. Read what each key means at https://datacircle.dev/fields.

## Errors

On a refused call, the resource's `error()` is a `DatacircleError`. `error.status` holds the status, like 404. `error.message` holds the API's words, like `no API has the slug nope`. The service's Observables fail with a `DatacircleError`. On a failed connection to the API, `error.status` is 0.

## Network

Each call is one HTTPS GET request to https://api.datacircle.dev/v1. The request holds only the call's parameters, and no key. Each call goes through your app's `HttpClient` and your app's interceptors. The API takes up to 60 calls a minute from one IP address. After a 429, the library waits for the delay in the API's answer. The library waits 30 seconds at most. Then the library calls again once. A call fails after 30 seconds without an answer. The library stores nothing.

To call the API through a proxy, set the address: `provideDatacircle({ baseUrl: 'https://your-proxy.example/v1' })`. To change the 30-second limit before a call fails, set `timeout` in milliseconds.

## Links

- Datacircle: https://datacircle.dev
- The API: https://datacircle.dev/api
- The API's spec: https://api.datacircle.dev/v1/openapi.json
- What each key means: https://datacircle.dev/fields

MIT license.
