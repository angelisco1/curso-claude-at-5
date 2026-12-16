import { provideZonelessChangeDetection, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { LucideAngularModule, ChevronLeft, Plus, Trash2 } from 'lucide-angular'
import { of } from 'rxjs'
import { vi } from 'vitest'
import { DishFormComponent } from './dish-form.component'
import { DishStore } from '../../store/dish.store'
import { DishService } from '../../services/dish.service'
import { IngredientStore } from '../../../ingredients/store/ingredient.store'
import type { Dish } from '../../models/dish.model'
import type { Ingredient } from '../../../ingredients/models/ingredient.model'

const RESTAURANT_ID = 'rest-1'

const INGREDIENTS: Ingredient[] = [
  { id: 'ing-1', name: 'Tomate', unit: 'kg', currentStock: 10, restaurantId: RESTAURANT_ID, createdAt: '', updatedAt: '' },
  { id: 'ing-2', name: 'Queso mozzarella', unit: 'kg', currentStock: 5, restaurantId: RESTAURANT_ID, createdAt: '', updatedAt: '' },
  { id: 'ing-3', name: 'Albahaca', unit: 'g', currentStock: 500, restaurantId: RESTAURANT_ID, createdAt: '', updatedAt: '' }
]

const DISH: Dish = {
  id: 'dish-1',
  name: 'Pizza margarita',
  description: 'Clásica',
  price: 9.5,
  category: 'principal',
  available: true,
  restaurantId: RESTAURANT_ID,
  ingredients: [{ ingredientId: 'ing-1', quantity: 0.3 }],
  createdAt: '',
  updatedAt: ''
}

interface SetupOptions {
  dish?: Dish
}

async function setup(options: SetupOptions = {}) {
  const store = {
    create: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined)
  }
  const service = { getById: vi.fn().mockReturnValue(of(options.dish ?? DISH)) }
  const ingredientStore = {
    ingredients: signal<Ingredient[]>(INGREDIENTS).asReadonly(),
    loadByRestaurant: vi.fn()
  }

  TestBed.configureTestingModule({
    imports: [LucideAngularModule.pick({ ChevronLeft, Plus, Trash2 })],
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([
        {
          path: 'restaurants/:restaurantId/dishes',
          children: [
            { path: 'new', component: DishFormComponent },
            { path: ':id/edit', component: DishFormComponent }
          ]
        }
      ]),
      { provide: DishStore, useValue: store },
      { provide: DishService, useValue: service },
      { provide: IngredientStore, useValue: ingredientStore }
    ]
  })

  const url = options.dish
    ? `/restaurants/${RESTAURANT_ID}/dishes/${options.dish.id}/edit`
    : `/restaurants/${RESTAURANT_ID}/dishes/new`

  const harness = await RouterTestingHarness.create()
  const component = await harness.navigateByUrl(url, DishFormComponent)
  await harness.fixture.whenStable()
  harness.detectChanges()

  const el: HTMLElement = harness.routeNativeElement as HTMLElement

  return { harness, component, el, store, service, ingredientStore }
}

function getByLabel(el: HTMLElement, text: string): HTMLElement | null {
  const label = Array.from(el.querySelectorAll('label')).find(l => l.textContent?.includes(text))
  if (!label || !label.htmlFor) return null
  return el.querySelector<HTMLElement>(`#${label.htmlFor}`)
}

describe('DishFormComponent', () => {
  it('se crea y renderiza el título "Nuevo plato"', async () => {
    const { component, el } = await setup()

    expect(component).toBeTruthy()
    expect(el.textContent).toContain('Nuevo plato')
  })

  describe('estructura semántica', () => {
    it('tiene un único h1 con "Nuevo plato" al crear', async () => {
      const { el } = await setup()
      const headings = el.querySelectorAll('h1')

      expect(headings.length).toBe(1)
      expect(headings[0].textContent?.trim()).toBe('Nuevo plato')
    })

    it('tiene un único h1 con "Editar plato" al editar', async () => {
      const { el } = await setup({ dish: DISH })
      const headings = el.querySelectorAll('h1')

      expect(headings.length).toBe(1)
      expect(headings[0].textContent?.trim()).toBe('Editar plato')
    })

    it('envuelve los campos en un <form> con novalidate', async () => {
      const { el } = await setup()
      const form = el.querySelector('form')

      expect(form).not.toBeNull()
      expect(form!.hasAttribute('novalidate')).toBe(true)
      expect(form!.querySelector('input[name="name"]')).not.toBeNull()
    })

    it.each([
      ['Nombre del plato', 'INPUT'],
      ['Precio', 'INPUT'],
      ['Categoría', 'SELECT'],
      ['Disponible', 'SELECT'],
      ['Descripción', 'TEXTAREA']
    ])('el campo "%s" tiene un <label for> asociado a su control', async (labelText, tag) => {
      const { el } = await setup()
      const control = getByLabel(el, labelText)

      expect(control).not.toBeNull()
      expect(control!.tagName).toBe(tag)
    })

    it('ya no quedan elementos fake-label, fake-title ni fake-subtitle', async () => {
      const { el } = await setup()

      expect(el.querySelectorAll('.fake-label, .fake-title, .fake-subtitle').length).toBe(0)
    })
  })
})
