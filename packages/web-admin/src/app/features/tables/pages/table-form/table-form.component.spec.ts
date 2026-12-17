import { provideZonelessChangeDetection } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, provideRouter } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { LucideAngularModule, ChevronLeft } from 'lucide-angular'
import { of, throwError, type Observable } from 'rxjs'
import { vi } from 'vitest'
import { TableFormComponent } from './table-form.component'
import { TableStore } from '../../store/table.store'
import { TableService } from '../../services/table.service'
import type { Table } from '../../models/table.model'

const RESTAURANT_ID = 'rest-1'

const TABLE: Table = {
  id: 't-1',
  restaurantId: RESTAURANT_ID,
  number: 7,
  description: 'Terraza',
  capacity: 4,
  status: 'libre'
}

interface SetupOptions {
  table?: Table
  getById?: Observable<Table>
}

async function setup(options: SetupOptions = {}) {
  const store = {
    create: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined)
  }
  const service = { getById: vi.fn().mockReturnValue(options.getById ?? of(options.table ?? TABLE)) }

  TestBed.configureTestingModule({
    imports: [LucideAngularModule.pick({ ChevronLeft })],
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([
        {
          path: 'restaurants/:restaurantId/tables',
          children: [
            { path: '', component: TableFormComponent },
            { path: 'new', component: TableFormComponent },
            { path: ':id/edit', component: TableFormComponent }
          ]
        }
      ]),
      { provide: TableStore, useValue: store },
      { provide: TableService, useValue: service }
    ]
  })

  const url = options.table
    ? `/restaurants/${RESTAURANT_ID}/tables/${options.table.id}/edit`
    : `/restaurants/${RESTAURANT_ID}/tables/new`

  const harness = await RouterTestingHarness.create()
  const component = await harness.navigateByUrl(url, TableFormComponent)
  await harness.fixture.whenStable()
  harness.detectChanges()

  const el: HTMLElement = harness.routeNativeElement as HTMLElement
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true)

  return { harness, component, el, store, service, navigate }
}

function getByLabel(el: HTMLElement, text: string): HTMLInputElement | HTMLTextAreaElement | null {
  const label = Array.from(el.querySelectorAll('label')).find(l => l.textContent?.includes(text))
  if (!label || !label.htmlFor) return null
  return el.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${label.htmlFor}`)
}

function type(control: HTMLInputElement | HTMLTextAreaElement, value: string) {
  control.value = value
  control.dispatchEvent(new Event('input'))
}

async function submit(ctx: Awaited<ReturnType<typeof setup>>) {
  ctx.el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
  await ctx.harness.fixture.whenStable()
  ctx.harness.detectChanges()
}

describe('TableFormComponent', () => {
  describe('estructura semántica', () => {
    it('tiene un único h1 "Nueva mesa" al crear', async () => {
      const { el } = await setup()
      const headings = el.querySelectorAll('h1')

      expect(headings.length).toBe(1)
      expect(headings[0].textContent?.trim()).toBe('Nueva mesa')
    })

    it('tiene un único h1 "Editar mesa" al editar', async () => {
      const { el } = await setup({ table: TABLE })
      const headings = el.querySelectorAll('h1')

      expect(headings.length).toBe(1)
      expect(headings[0].textContent?.trim()).toBe('Editar mesa')
    })

    it('envuelve los campos en un <form> con novalidate', async () => {
      const { el } = await setup()
      const form = el.querySelector('form')

      expect(form).not.toBeNull()
      expect(form!.hasAttribute('novalidate')).toBe(true)
    })

    it.each([
      ['Número de mesa', 'INPUT'],
      ['Capacidad', 'INPUT'],
      ['Descripción', 'TEXTAREA']
    ])('el campo "%s" tiene un <label for> asociado a su control', async (labelText, tag) => {
      const { el } = await setup()
      const control = getByLabel(el, labelText)

      expect(control).not.toBeNull()
      expect(control!.tagName).toBe(tag)
    })

    it('los campos obligatorios indican "(obligatorio)" y aria-required', async () => {
      const { el } = await setup()

      for (const text of ['Número de mesa', 'Capacidad']) {
        const label = Array.from(el.querySelectorAll('label')).find(l => l.textContent?.includes(text))!
        expect(label.textContent).toContain('(obligatorio)')
        expect(getByLabel(el, text)!.getAttribute('aria-required')).toBe('true')
      }
    })

    it('número y capacidad son inputs numéricos con mínimo 1', async () => {
      const { el } = await setup()

      for (const text of ['Número de mesa', 'Capacidad']) {
        const input = getByLabel(el, text)!
        expect(input.type).toBe('number')
        expect(input.getAttribute('min')).toBe('1')
        expect(input.getAttribute('step')).toBe('1')
      }
    })
  })

  describe('botones y enlaces reales', () => {
    it('"Guardar" es un <button type="submit">', async () => {
      const { el } = await setup()
      const button = Array.from(el.querySelectorAll('button')).find(b => b.textContent?.includes('Guardar'))

      expect(button?.type).toBe('submit')
    })

    it('"Cancelar" es un enlace al listado y el de volver tiene nombre accesible', async () => {
      const { el } = await setup()
      const cancel = Array.from(el.querySelectorAll('a')).find(a => a.textContent?.includes('Cancelar'))
      const back = el.querySelector('a.back-link')

      expect(cancel?.getAttribute('href')).toBe(`/restaurants/${RESTAURANT_ID}/tables`)
      expect(back?.getAttribute('aria-label')).toBe('Volver al listado de mesas')
    })

    it('los iconos son decorativos', async () => {
      const { el } = await setup()
      const icons = el.querySelectorAll('lucide-icon')

      expect(icons.length).toBeGreaterThan(0)
      icons.forEach(icon => expect(icon.getAttribute('aria-hidden')).toBe('true'))
    })

    it('mientras guarda el botón mantiene el foco (aria-disabled, no disabled)', async () => {
      const { component, el, harness } = await setup()
      component.loading.set(true)
      harness.detectChanges()
      const button = el.querySelector<HTMLButtonElement>('button[type="submit"]')!

      expect(button.disabled).toBe(false)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.textContent).toContain('Guardando…')
    })
  })

  describe('edición', () => {
    it('carga la mesa y rellena el formulario', async () => {
      const { el, service } = await setup({ table: TABLE })

      expect(service.getById).toHaveBeenCalledWith(RESTAURANT_ID, 't-1')
      expect(getByLabel(el, 'Número de mesa')!.value).toBe('7')
      expect(getByLabel(el, 'Capacidad')!.value).toBe('4')
      expect(getByLabel(el, 'Descripción')!.value).toBe('Terraza')
    })

    it('muestra un error con role="alert" si no se puede cargar', async () => {
      const { el } = await setup({ table: TABLE, getById: throwError(() => new Error('boom')) })

      expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar la mesa')
    })

    it('al guardar llama a store.update y vuelve al listado', async () => {
      const ctx = await setup({ table: TABLE })
      type(getByLabel(ctx.el, 'Capacidad')!, '6')

      await submit(ctx)

      expect(ctx.store.update).toHaveBeenCalledWith(RESTAURANT_ID, 't-1', { number: 7, description: 'Terraza', capacity: 6 })
      expect(ctx.navigate).toHaveBeenCalledWith(['/restaurants', RESTAURANT_ID, 'tables'])
    })
  })

  describe('validación', () => {
    it('enviar vacío muestra errores asociados a cada campo y no llama a la API', async () => {
      const ctx = await setup()
      await submit(ctx)

      for (const text of ['Número de mesa', 'Capacidad']) {
        const input = getByLabel(ctx.el, text)!
        const errorId = input.getAttribute('aria-describedby')
        expect(input.getAttribute('aria-invalid')).toBe('true')
        expect(errorId).toBeTruthy()
        expect(ctx.el.querySelector(`#${errorId}`)?.textContent).toContain('entero')
      }
      expect(ctx.store.create).not.toHaveBeenCalled()
    })

    it('el foco va al primer campo inválido', async () => {
      const ctx = await setup()
      type(getByLabel(ctx.el, 'Número de mesa')!, '3')
      await submit(ctx)

      expect(document.activeElement).toBe(getByLabel(ctx.el, 'Capacidad'))
    })

    it.each(['0', '-2', '1.5'])('rechaza el número %s', async value => {
      const ctx = await setup()
      type(getByLabel(ctx.el, 'Número de mesa')!, value)
      type(getByLabel(ctx.el, 'Capacidad')!, '4')
      await submit(ctx)

      expect(getByLabel(ctx.el, 'Número de mesa')!.getAttribute('aria-invalid')).toBe('true')
      expect(ctx.store.create).not.toHaveBeenCalled()
    })

    it.each(['0', '-2', '2.5'])('rechaza la capacidad %s', async value => {
      const ctx = await setup()
      type(getByLabel(ctx.el, 'Número de mesa')!, '3')
      type(getByLabel(ctx.el, 'Capacidad')!, value)
      await submit(ctx)

      expect(getByLabel(ctx.el, 'Capacidad')!.getAttribute('aria-invalid')).toBe('true')
      expect(ctx.store.create).not.toHaveBeenCalled()
    })

    it('los errores desaparecen al corregir el campo', async () => {
      const ctx = await setup()
      await submit(ctx)

      type(getByLabel(ctx.el, 'Número de mesa')!, '3')
      ctx.harness.detectChanges()

      expect(getByLabel(ctx.el, 'Número de mesa')!.getAttribute('aria-invalid')).toBe('false')
      expect(getByLabel(ctx.el, 'Capacidad')!.getAttribute('aria-invalid')).toBe('true')
    })
  })

  describe('envío', () => {
    it('crea la mesa con store.create y vuelve al listado', async () => {
      const ctx = await setup()
      type(getByLabel(ctx.el, 'Número de mesa')!, '3')
      type(getByLabel(ctx.el, 'Capacidad')!, '4')
      type(getByLabel(ctx.el, 'Descripción')!, 'Junto a la ventana')

      await submit(ctx)

      expect(ctx.store.create).toHaveBeenCalledWith(RESTAURANT_ID, { number: 3, description: 'Junto a la ventana', capacity: 4 })
      expect(ctx.navigate).toHaveBeenCalledWith(['/restaurants', RESTAURANT_ID, 'tables'])
    })

    it('envía description null si se deja vacía', async () => {
      const ctx = await setup()
      type(getByLabel(ctx.el, 'Número de mesa')!, '3')
      type(getByLabel(ctx.el, 'Capacidad')!, '2')

      await submit(ctx)

      expect(ctx.store.create).toHaveBeenCalledWith(RESTAURANT_ID, { number: 3, description: null, capacity: 2 })
    })

    it('muestra el mensaje de la API (número duplicado) con role="alert" y no navega', async () => {
      const ctx = await setup()
      ctx.store.create.mockRejectedValue({ status: 400, error: { message: 'Ya existe una mesa con ese número' } })
      type(getByLabel(ctx.el, 'Número de mesa')!, '3')
      type(getByLabel(ctx.el, 'Capacidad')!, '4')

      await submit(ctx)

      expect(ctx.el.querySelector('[role="alert"]')?.textContent).toContain('Ya existe una mesa con ese número')
      expect(ctx.navigate).not.toHaveBeenCalled()
    })

    it('muestra un mensaje genérico si la API falla sin mensaje', async () => {
      const ctx = await setup()
      ctx.store.create.mockRejectedValue(new Error('boom'))
      type(getByLabel(ctx.el, 'Número de mesa')!, '3')
      type(getByLabel(ctx.el, 'Capacidad')!, '4')

      await submit(ctx)

      expect(ctx.el.querySelector('[role="alert"]')?.textContent).toContain('Error al guardar la mesa')
    })
  })
})
