import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { DatacircleCredit } from './credit.component'
import { formatPerThousand } from './format'
import { datacircleBestResource } from './resources'
import type { DatacircleBest } from './types'

/**
 * The plans of an answer of `best()`, best first: rank, provider, plan (a link to its page on datacircle.dev), score
 * out of 100, $ per 1,000, and a credit linking the API's best page.
 */
@Component({
  selector: 'datacircle-best-plans-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatacircleCredit],
  template: `
    <figure class="datacircle-best">
      <table>
        @if (caption() !== null) {
          <caption>{{ caption() ?? 'Best ' + best().api + ' plans' }}</caption>
        }
        <thead>
          <tr>
            <th scope="col">Rank</th>
            <th scope="col">Provider</th>
            <th scope="col">Plan</th>
            <th scope="col">Score /100</th>
            <th scope="col">$ per 1,000</th>
          </tr>
        </thead>
        <tbody>
          @for (plan of best().plans; track $index) {
            <tr>
              <td>{{ plan.rank ?? '–' }}</td>
              <td>{{ plan.provider }}</td>
              <td>
                @if (plan.page) {
                  <a [href]="plan.page">{{ plan.plan }}</a>
                } @else {
                  {{ plan.plan }}
                }
              </td>
              <td>{{ plan.score ?? '–' }}</td>
              <td>{{ price(plan.perThousand) }}</td>
            </tr>
          }
        </tbody>
      </table>
      <figcaption><datacircle-credit [href]="best().bestPage" /></figcaption>
    </figure>
  `,
})
export class DatacircleBestPlansTable {
  /** An answer of `best()` or `datacircleBestResource`. */
  readonly best = input.required<DatacircleBest>()
  /** The table's caption: "Best <API> plans" when left out, none when null. */
  readonly caption = input<string | null | undefined>(undefined)
  protected readonly price = formatPerThousand
}

/** An API's best plans as a table, called through `datacircleBestResource`. A failed call shows the API's words. */
@Component({
  selector: 'datacircle-best-plans',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatacircleBestPlansTable],
  template: `
    @if (plans.error(); as error) {
      <p class="datacircle-error" role="alert">{{ error.message }}</p>
    } @else if (plans.hasValue()) {
      <datacircle-best-plans-table [best]="plans.value()!" [caption]="caption()" />
    } @else {
      <p class="datacircle-loading" aria-busy="true">Loading…</p>
    }
  `,
})
export class DatacircleBestPlans {
  /** The API's slug, like "email-finder". */
  readonly api = input.required<string>()
  /** How many plans to show, 1 to 50: 5 when left out. */
  readonly limit = input<number>(5)
  /** The table's caption: "Best <API> plans" when left out, none when null. */
  readonly caption = input<string | null | undefined>(undefined)
  protected readonly plans = datacircleBestResource(() => ({ slug: this.api(), limit: this.limit() }))
}
