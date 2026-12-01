// The components, rendered by Angular in Node on a stand-in (HttpTestingController).
import './setup.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { Component, provideZonelessChangeDetection } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import {
  DatacircleBestPlans, DatacircleBestPlansTable, DatacircleCredit, formatPerThousand, HOME,
} from '../dist/fesm2022/datacircle-angular.mjs'

const fixture = name => JSON.parse(readFileSync(new URL(`fixtures/${name}`, import.meta.url)))
const API = 'https://api.datacircle.dev/v1'

function testing() {
  TestBed.resetTestingModule()
  TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()] })
  return TestBed.inject(HttpTestingController)
}

const all = (element, selector) => Array.from(element.querySelectorAll(selector))
const rows = element => all(element, 'tbody tr').map(tr => all(tr, 'td').map(td => td.textContent.trim()))
// Effects and the resource's call, before its answer: whenStable would wait for the answer.
const tick = async view => { view.detectChanges(); await new Promise(resolve => setTimeout(resolve, 0)); view.detectChanges() }

test('datacircle-best-plans: loading, then the ranked table with its links and credit', async () => {
  const http = testing()
  const view = TestBed.createComponent(DatacircleBestPlans)
  view.componentRef.setInput('api', 'email-finder')
  view.componentRef.setInput('limit', 3)
  await tick(view)
  assert.equal(view.nativeElement.querySelector('.datacircle-loading')?.textContent, 'Loading…')
  http.expectOne(`${API}/apis/email-finder/best?limit=3`).flush(fixture('best-email-finder.json'))
  await view.whenStable()
  const element = view.nativeElement
  assert.equal(element.querySelector('caption').textContent.trim(), 'Best Employee email plans')
  assert.deepEqual(rows(element), [
    ['1', 'GetProspect', 'Growth 50k', '84.1', '$7.98'],
    ['2', 'GetProspect', 'Growth 20k', '82.2', '$9.95'],
    ['3', 'WizLeads', 'Kingpin', '78.2', '$4.99'],
  ])
  assert.equal(element.querySelector('tbody a').getAttribute('href'), fixture('best-email-finder.json').plans[0].page)
  const credit = element.querySelector('a.datacircle-credit')
  assert.equal(credit.getAttribute('href'), 'https://datacircle.dev/best-email-finder-api')
  assert.equal(credit.textContent.trim(), 'Data from Datacircle')

  view.componentRef.setInput('api', 'nope')
  await tick(view)
  http.expectOne(`${API}/apis/nope/best?limit=3`).flush(fixture('error-404.json'), { status: 404, statusText: 'Not Found' })
  await view.whenStable()
  assert.equal(element.querySelector('.datacircle-error').textContent.trim(), fixture('error-404.json').error)
  assert.equal(element.querySelector('table') ?? null, null)
  http.verify()
})

test('datacircle-best-plans-table: an answer you have, a caption of yours or none', async () => {
  testing()
  const view = TestBed.createComponent(DatacircleBestPlansTable)
  view.componentRef.setInput('best', fixture('best-email-finder.json'))
  view.componentRef.setInput('caption', 'Find email')
  await view.whenStable()
  assert.equal(view.nativeElement.querySelector('caption').textContent.trim(), 'Find email')
  assert.equal(rows(view.nativeElement).length, 3)
  view.componentRef.setInput('caption', null)
  await view.whenStable()
  assert.equal(view.nativeElement.querySelector('caption') ?? null, null)
})

test('datacircle-credit links datacircle.dev, a page of yours, and takes your words', async () => {
  testing()
  const Host = Component({
    selector: 'host-credit',
    imports: [DatacircleCredit],
    template: `<datacircle-credit id="home" /><datacircle-credit id="none" [href]="null" />
      <datacircle-credit id="sheet" href="https://datacircle.dev/email-finder-api-pricing">Prices by Datacircle</datacircle-credit>`,
  })(class {})
  const view = TestBed.createComponent(Host)
  await view.whenStable()
  const link = id => view.nativeElement.querySelector(`#${id} a`)
  assert.equal(link('home').getAttribute('href'), HOME)
  assert.equal(link('home').textContent, 'Data from Datacircle')
  assert.equal(link('none').getAttribute('href'), HOME)
  assert.equal(link('sheet').getAttribute('href'), 'https://datacircle.dev/email-finder-api-pricing')
  assert.equal(link('sheet').textContent, 'Prices by Datacircle')
})

test('formatPerThousand keeps cents below $1', () => {
  assert.equal(formatPerThousand(7.98), '$7.98')
  assert.equal(formatPerThousand(0.017), '$0.017')
  assert.equal(formatPerThousand(0), '$0.00')
  assert.equal(formatPerThousand(1234.5), '$1,234.50')
  assert.equal(formatPerThousand(null), '–')
})
