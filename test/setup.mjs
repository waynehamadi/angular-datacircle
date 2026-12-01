// Angular in Node for the tests: the JIT compiler reads the built package's partial declarations, as an app's build does.
import '@angular/compiler'
import { TestBed } from '@angular/core/testing'
import { platformServerTesting, ServerTestingModule } from '@angular/platform-server/testing'

TestBed.initTestEnvironment(ServerTestingModule, platformServerTesting(), { teardown: { destroyAfterEach: true } })
