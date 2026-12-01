import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import { HOME } from './constants'

/** A link to https://datacircle.dev that says "Data from Datacircle", the credit the API's data asks for (CC BY 4.0). */
@Component({
  selector: 'datacircle-credit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a class="datacircle-credit" [href]="link()"><ng-content>Data from Datacircle</ng-content></a>`,
})
export class DatacircleCredit {
  /** The page the link opens, like an answer's `bestPage`: https://datacircle.dev when left out or null. */
  readonly href = input<string | null | undefined>(HOME)
  protected readonly link = computed(() => this.href() || HOME)
}
