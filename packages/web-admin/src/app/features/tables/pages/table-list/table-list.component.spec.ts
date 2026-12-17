import { provideZonelessChangeDetection, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { LucideAngularModule, Edit, Plus, Trash2, Utensils } from 'lucide-angular'
import { vi } from 'vitest'
import { TableListComponent } from './table-list.component'
import { TableStore } from '../../store/table.store'
import type { Table } from '../../models/table.model'

const RESTAURANT_ID = 'rest-1'

const TABLES: Table[] = [
  { id: 't-1', restaurantId: RESTAURANT_ID, number: 1, description: 'Terraza', capacity: 4, status: 'libre' },
  { id: 't-2', restaurantId: RESTAURANT_ID, number: 2, description: null, capacity: 2, status: 'ocupada' },
  { id: 't-3', restaurantId: RESTAURANT_ID, number: 3, description: 'Ventana', capacity: 6, status: 'reservada' }
]

async function setup(tables: Table[] = TABLES, options: { loading?: boolean, error?: string | null } = {}) {
  const tablesSignal = signal<Table[]>(tables)
  const store = {
    tables: tablesSignal.asReadonly(),
    loading: signal(options.loading ?? false).asReadonly(),
    error: signal(options.error ?? null).asReadonly(),
    loadByRestaurant: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockImplementation(async (_restaurantId: string, id: string) => {
      tablesSignal.update(list => list.filter(t => t.id !== id))
    })
  }

  TestBed.configureTestingModule({
    imports: [LucideAngularModule.pick({ Edit, Plus, Trash2, Utensils })],
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([
        {
          path: 'restaurants/:restaurantId/tables',
          children: [{ path: '', component: TableListComponent }]
        }
      ]),
      { provide: TableStore, useValue: store }
    ]
  })

  const harness = await RouterTestingHarness.create()
  const component = await harness.navigateByUrl(`/restaurants/${RESTAURANT_ID}/tables`, TableListComponent)
  await harness.fixture.whenStable()
  harness.detectChanges()

  const el: HTMLElement = harness.routeNativeElement as HTMLElement
  return { harness, component, el, store }
}

describe('TableListComponent', () => {
  afterEach(() => vi.restoreAllMocks())

  it('carga las mesas del restaurante de la ruta', async () => {
    const { store } = await setup()

    expect(store.loadByRestaurant).toHaveBeenCalledWith(RESTAURANT_ID)
  })

  it('tiene un único h1 "Mesas" y un enlace real para crear una mesa', async () => {
    const { el } = await setup()
    const headings = el.querySelectorAll('h1')
    const link = Array.from(el.querySelectorAll('a')).find(a => a.textContent?.includes('Nueva mesa'))

    expect(headings.length).toBe(1)
    expect(headings[0].textContent?.trim()).toBe('Mesas')
    expect(link?.getAttribute('href')).toBe(`/restaurants/${RESTAURANT_ID}/tables/new`)
  })

  it('muestra número, capacidad, estado y descripción de cada mesa', async () => {
    const { el } = await setup()
    const rows = el.querySelectorAll('tbody tr')

    expect(rows.length).toBe(3)
    expect(rows[0].textContent).toContain('1')
    expect(rows[0].textContent).toContain('4')
    expect(rows[0].textContent).toContain('Libre')
    expect(rows[0].textContent).toContain('Terraza')
    expect(rows[1].textContent).toContain('Ocupada')
    expect(rows[2].textContent).toContain('Reservada')
  })

  it('cada fila tiene un <button type="button"> de borrar con nombre accesible', async () => {
    const { el } = await setup()
    const button = el.querySelector<HTMLButtonElement>('button[aria-label="Eliminar mesa 1"]')

    expect(button).not.toBeNull()
    expect(button!.type).toBe('button')
  })

  it('cada fila tiene un enlace de editar con nombre accesible', async () => {
    const { el } = await setup()
    const link = el.querySelector('a[aria-label="Editar mesa 2"]')

    expect(link?.getAttribute('href')).toBe(`/restaurants/${RESTAURANT_ID}/tables/t-2/edit`)
  })

  it('los iconos son decorativos y no hay botones simulados con div', async () => {
    const { el } = await setup()
    const icons = el.querySelectorAll('lucide-icon')

    expect(icons.length).toBeGreaterThan(0)
    icons.forEach(icon => expect(icon.getAttribute('aria-hidden')).toBe('true'))
    expect(el.querySelectorAll('div.btn').length).toBe(0)
  })

  describe('borrar', () => {
    it('borra la mesa tras confirmar', async () => {
      const { el, store, harness } = await setup()
      vi.spyOn(window, 'confirm').mockReturnValue(true)

      el.querySelector<HTMLButtonElement>('button[aria-label="Eliminar mesa 1"]')!.click()
      await harness.fixture.whenStable()
      harness.detectChanges()

      expect(store.delete).toHaveBeenCalledWith(RESTAURANT_ID, 't-1')
      expect(el.querySelectorAll('tbody tr').length).toBe(2)
    })

    it('anuncia el borrado en una región role="status" y deja el foco en el siguiente botón de borrar', async () => {
      const { el, harness } = await setup()
      vi.spyOn(window, 'confirm').mockReturnValue(true)

      el.querySelector<HTMLButtonElement>('button[aria-label="Eliminar mesa 1"]')!.click()
      await harness.fixture.whenStable()
      harness.detectChanges()
      await harness.fixture.whenStable()

      expect(el.querySelector('[role="status"]')?.textContent).toContain('Mesa 1 eliminada')
      expect(document.activeElement).toBe(el.querySelector('button[aria-label="Eliminar mesa 2"]'))
    })

    it('no borra si el usuario cancela', async () => {
      const { el, store } = await setup()
      vi.spyOn(window, 'confirm').mockReturnValue(false)

      el.querySelector<HTMLButtonElement>('button[aria-label="Eliminar mesa 1"]')!.click()

      expect(store.delete).not.toHaveBeenCalled()
    })

    it('muestra un error con role="alert" si la API falla', async () => {
      const { el, store, harness } = await setup()
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      store.delete.mockRejectedValue(new Error('boom'))

      el.querySelector<HTMLButtonElement>('button[aria-label="Eliminar mesa 1"]')!.click()
      await harness.fixture.whenStable()
      harness.detectChanges()

      expect(el.querySelector('[role="alert"]')?.textContent).toContain('Error al eliminar la mesa')
      expect(el.querySelectorAll('tbody tr').length).toBe(3)
    })
  })

  it('muestra el estado vacío si no hay mesas', async () => {
    const { el } = await setup([])

    expect(el.querySelector('table')).toBeNull()
    expect(el.textContent).toContain('No hay mesas')
  })

  it('muestra el error de carga con role="alert"', async () => {
    const { el } = await setup([], { error: 'No se pudieron cargar las mesas.' })

    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudieron cargar las mesas.')
  })
})
