import { provideZonelessChangeDetection, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { LucideAngularModule, ChevronLeft, Plus, Trash2 } from 'lucide-angular'
import { NEVER, of, throwError, type Observable } from 'rxjs'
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
  getById?: Observable<Dish>
}

async function setup(options: SetupOptions = {}) {
  const store = {
    create: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined)
  }
  const service = { getById: vi.fn().mockReturnValue(options.getById ?? of(options.dish ?? DISH)) }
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

  describe('botones y enlaces reales', () => {
    it('"Guardar" es un <button type="submit">', async () => {
      const { el } = await setup()
      const button = Array.from(el.querySelectorAll('button')).find(b => b.textContent?.includes('Guardar'))

      expect(button).toBeDefined()
      expect(button!.type).toBe('submit')
    })

    it('"Cancelar" es un enlace <a> con href al listado', async () => {
      const { el } = await setup()
      const link = Array.from(el.querySelectorAll('a')).find(a => a.textContent?.includes('Cancelar'))

      expect(link).toBeDefined()
      expect(link!.getAttribute('href')).toBe(`/restaurants/${RESTAURANT_ID}/dishes`)
    })

    it('el enlace de volver tiene nombre accesible', async () => {
      const { el } = await setup()
      const link = el.querySelector('a.back-link')

      expect(link).not.toBeNull()
      expect(link!.getAttribute('aria-label')).toBe('Volver al listado de platos')
    })

    it('todos los iconos son decorativos (aria-hidden)', async () => {
      const { el } = await setup({ dish: DISH })
      const icons = el.querySelectorAll('lucide-icon')

      expect(icons.length).toBeGreaterThan(0)
      icons.forEach(icon => expect(icon.getAttribute('aria-hidden')).toBe('true'))
    })

    it('no quedan botones simulados con div', async () => {
      const { el } = await setup({ dish: DISH })

      expect(el.querySelectorAll('div.btn').length).toBe(0)
    })

    it('enviar el formulario desde un campo (Enter) dispara onSubmit', async () => {
      const { component, el, harness } = await setup()
      const onSubmit = vi.spyOn(component, 'onSubmit').mockResolvedValue()
      const form = el.querySelector('form')!

      form.dispatchEvent(new Event('submit', { cancelable: true }))
      await harness.fixture.whenStable()

      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    it('pulsar el botón Guardar envía el formulario', async () => {
      const { component, el, harness } = await setup()
      const onSubmit = vi.spyOn(component, 'onSubmit').mockResolvedValue()
      const button = el.querySelector<HTMLButtonElement>('button[type="submit"]')!

      button.click()
      await harness.fixture.whenStable()

      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    it('mientras guarda el botón mantiene el foco (aria-disabled, no disabled)', async () => {
      const { component, el, harness } = await setup()
      component.loading.set(true)
      harness.detectChanges()
      const button = el.querySelector<HTMLButtonElement>('button[type="submit"]')!

      expect(button.disabled).toBe(false)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.getAttribute('aria-busy')).toBe('true')
      expect(button.textContent).toContain('Guardando…')
    })
  })

  describe('sección de ingredientes', () => {
    it('es un <fieldset> con <legend> "Ingredientes del plato" que conserva el h2', async () => {
      const { el } = await setup()
      const fieldset = el.querySelector('fieldset')
      const legend = fieldset?.querySelector('legend')

      expect(fieldset).not.toBeNull()
      expect(legend?.textContent?.trim()).toBe('Ingredientes del plato')
      expect(legend?.querySelector('h2')).not.toBeNull()
    })

    it('el select tiene label "Ingrediente" y el input numérico label "Cantidad"', async () => {
      const { el } = await setup()
      const select = getByLabel(el, 'Ingrediente')
      const qty = getByLabel(el, 'Cantidad') as HTMLInputElement | null

      expect(select?.tagName).toBe('SELECT')
      expect(qty?.tagName).toBe('INPUT')
      expect(qty!.type).toBe('number')
      expect(Number(qty!.min)).toBeGreaterThan(0)
      expect(qty!.step).not.toBe('')
    })

    it('el botón de añadir es button type=button con nombre accesible', async () => {
      const { el } = await setup()
      const button = el.querySelector<HTMLButtonElement>('button[aria-label="Añadir ingrediente"]')

      expect(button).not.toBeNull()
      expect(button!.type).toBe('button')
    })

    it('los ingredientes añadidos se renderizan como ul/li', async () => {
      const { el } = await setup({ dish: DISH })
      const items = el.querySelectorAll('fieldset ul > li')

      expect(items.length).toBe(1)
      expect(items[0].textContent).toContain('Tomate (kg)')
    })

    it('añadir sin seleccionar ingrediente muestra un error asociado al select', async () => {
      const { el, harness } = await setup()
      el.querySelector<HTMLButtonElement>('button[aria-label="Añadir ingrediente"]')!.click()
      harness.detectChanges()

      const select = getByLabel(el, 'Ingrediente')!
      const errorId = select.getAttribute('aria-describedby')

      expect(select.getAttribute('aria-invalid')).toBe('true')
      expect(errorId).toBeTruthy()
      expect(el.querySelector(`#${errorId}`)?.textContent).toContain('Selecciona un ingrediente')
    })

    it('añadir con cantidad <= 0 muestra un error asociado a la cantidad', async () => {
      const { component, el, harness } = await setup()
      component.newIngredientId = 'ing-1'
      component.newIngredientQty = 0
      el.querySelector<HTMLButtonElement>('button[aria-label="Añadir ingrediente"]')!.click()
      harness.detectChanges()

      const qty = getByLabel(el, 'Cantidad')!
      const errorId = qty.getAttribute('aria-describedby')

      expect(qty.getAttribute('aria-invalid')).toBe('true')
      expect(el.querySelector(`#${errorId}`)?.textContent).toContain('mayor que 0')
      expect(getByLabel(el, 'Ingrediente')!.getAttribute('aria-invalid')).not.toBe('true')
      expect(component.form.ingredients.length).toBe(0)
    })

    it('un ingrediente válido se añade y los errores desaparecen', async () => {
      const { component, el, harness } = await setup()
      const addButton = el.querySelector<HTMLButtonElement>('button[aria-label="Añadir ingrediente"]')!
      addButton.click()
      harness.detectChanges()

      component.newIngredientId = 'ing-2'
      component.newIngredientQty = 0.2
      addButton.click()
      harness.detectChanges()

      expect(component.form.ingredients).toEqual([{ ingredientId: 'ing-2', quantity: 0.2 }])
      expect(el.querySelectorAll('fieldset ul > li').length).toBe(1)
      expect(getByLabel(el, 'Ingrediente')!.getAttribute('aria-invalid')).not.toBe('true')
    })
  })

  describe('añadir y quitar ingredientes', () => {
    const THREE: Dish = {
      ...DISH,
      ingredients: [
        { ingredientId: 'ing-1', quantity: 0.3 },
        { ingredientId: 'ing-2', quantity: 0.2 },
        { ingredientId: 'ing-3', quantity: 50 }
      ]
    }

    const removeButton = (el: HTMLElement, name: string) =>
      el.querySelector<HTMLButtonElement>(`button[aria-label="Quitar ${name}"]`)

    async function remove(ctx: Awaited<ReturnType<typeof setup>>, name: string) {
      removeButton(ctx.el, name)!.click()
      ctx.harness.detectChanges()
      await ctx.harness.fixture.whenStable()
      ctx.harness.detectChanges()
    }

    it('cada chip tiene un <button type="button"> con nombre "Quitar <ingrediente>"', async () => {
      const { el } = await setup({ dish: DISH })
      const button = removeButton(el, 'Tomate (kg)')

      expect(button).not.toBeNull()
      expect(button!.type).toBe('button')
      expect(el.querySelectorAll('div.chip-remove').length).toBe(0)
    })

    it('pulsar el botón elimina el ingrediente', async () => {
      const ctx = await setup({ dish: THREE })
      await remove(ctx, 'Queso mozzarella (kg)')

      expect(ctx.component.form.ingredients.map(i => i.ingredientId)).toEqual(['ing-1', 'ing-3'])
      expect(ctx.el.querySelectorAll('fieldset ul > li').length).toBe(2)
    })

    it('tras quitar uno intermedio el foco pasa al botón del siguiente chip', async () => {
      const ctx = await setup({ dish: THREE })
      await remove(ctx, 'Queso mozzarella (kg)')

      expect(document.activeElement).toBe(removeButton(ctx.el, 'Albahaca (g)'))
    })

    it('tras quitar el último el foco pasa al botón del chip anterior', async () => {
      const ctx = await setup({ dish: THREE })
      await remove(ctx, 'Albahaca (g)')

      expect(document.activeElement).toBe(removeButton(ctx.el, 'Queso mozzarella (kg)'))
    })

    it('tras quitar el único chip el foco pasa al select de ingrediente', async () => {
      const ctx = await setup({ dish: DISH })
      await remove(ctx, 'Tomate (kg)')

      expect(document.activeElement).toBe(getByLabel(ctx.el, 'Ingrediente'))
    })

    it('existe una región role=status aria-live=polite', async () => {
      const { el } = await setup()
      const status = el.querySelector('[role="status"]')

      expect(status).not.toBeNull()
      expect(status!.getAttribute('aria-live')).toBe('polite')
    })

    it('anuncia el ingrediente quitado', async () => {
      const ctx = await setup({ dish: DISH })
      await remove(ctx, 'Tomate (kg)')

      expect(ctx.el.querySelector('[role="status"]')!.textContent).toContain('Ingrediente Tomate (kg) quitado')
    })

    it('anuncia el ingrediente añadido y devuelve el foco al select', async () => {
      const ctx = await setup()
      ctx.component.newIngredientId = 'ing-1'
      ctx.component.newIngredientQty = 0.3
      ctx.el.querySelector<HTMLButtonElement>('button[aria-label="Añadir ingrediente"]')!.click()
      ctx.harness.detectChanges()
      await ctx.harness.fixture.whenStable()
      ctx.harness.detectChanges()

      expect(ctx.el.querySelector('[role="status"]')!.textContent).toContain('Ingrediente Tomate (kg) añadido')
      expect(document.activeElement).toBe(getByLabel(ctx.el, 'Ingrediente'))
    })
  })

  describe('validación en cliente', () => {
    type Ctx = Awaited<ReturnType<typeof setup>>

    const nameInput = (ctx: Ctx) => getByLabel(ctx.el, 'Nombre del plato') as HTMLInputElement
    const priceInput = (ctx: Ctx) => getByLabel(ctx.el, 'Precio') as HTMLInputElement

    async function type(ctx: Ctx, input: HTMLInputElement, value: string) {
      input.value = value
      input.dispatchEvent(new Event('input'))
      ctx.harness.detectChanges()
      await ctx.harness.fixture.whenStable()
      ctx.harness.detectChanges()
    }

    async function submit(ctx: Ctx) {
      ctx.el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
      ctx.harness.detectChanges()
      await ctx.harness.fixture.whenStable()
      ctx.harness.detectChanges()
    }

    const errorOf = (ctx: Ctx, input: HTMLElement) => {
      const id = input.getAttribute('aria-describedby')
      return id ? ctx.el.querySelector(`#${id}`) : null
    }

    it('enviar con nombre vacío y precio 0 no llama a store.create', async () => {
      const ctx = await setup()
      await submit(ctx)

      expect(ctx.store.create).not.toHaveBeenCalled()
    })

    it('muestra los mensajes "El nombre es obligatorio" y "El precio debe ser mayor que 0"', async () => {
      const ctx = await setup()
      await submit(ctx)

      expect(errorOf(ctx, nameInput(ctx))?.textContent).toContain('El nombre es obligatorio')
      expect(errorOf(ctx, priceInput(ctx))?.textContent).toContain('El precio debe ser mayor que 0')
    })

    it('los campos inválidos tienen aria-invalid y aria-describedby al id de su mensaje', async () => {
      const ctx = await setup()
      await submit(ctx)

      expect(nameInput(ctx).getAttribute('aria-invalid')).toBe('true')
      expect(nameInput(ctx).getAttribute('aria-describedby')).toBe('name-error')
      expect(priceInput(ctx).getAttribute('aria-invalid')).toBe('true')
      expect(priceInput(ctx).getAttribute('aria-describedby')).toBe('price-error')
    })

    it('antes de enviar no hay errores y aria-invalid es false', async () => {
      const ctx = await setup()

      expect(ctx.el.querySelectorAll('.field-error').length).toBe(0)
      expect(nameInput(ctx).getAttribute('aria-invalid')).toBe('false')
    })

    it('los campos obligatorios llevan required, aria-required y "(obligatorio)" en su etiqueta', async () => {
      const { el } = await setup()

      for (const text of ['Nombre del plato', 'Precio']) {
        const label = Array.from(el.querySelectorAll('label')).find(l => l.textContent?.includes(text))!
        const control = el.querySelector<HTMLInputElement>(`#${label.htmlFor}`)!

        expect(control.required).toBe(true)
        expect(control.getAttribute('aria-required')).toBe('true')
        expect(label.textContent).toContain('(obligatorio)')
      }
    })

    it('al corregir un campo desaparece su mensaje y aria-invalid pasa a false', async () => {
      const ctx = await setup()
      await submit(ctx)

      await type(ctx, nameInput(ctx), 'Tarta')

      expect(ctx.el.querySelector('#name-error')).toBeNull()
      expect(nameInput(ctx).getAttribute('aria-invalid')).toBe('false')
      expect(ctx.el.querySelector('#price-error')).not.toBeNull()

      await type(ctx, priceInput(ctx), '6.5')

      expect(ctx.el.querySelector('#price-error')).toBeNull()
      expect(priceInput(ctx).getAttribute('aria-invalid')).toBe('false')
    })

    it('un nombre con solo espacios sigue siendo inválido', async () => {
      const ctx = await setup()
      await type(ctx, nameInput(ctx), '   ')
      await type(ctx, priceInput(ctx), '6.5')
      await submit(ctx)

      expect(ctx.store.create).not.toHaveBeenCalled()
      expect(ctx.el.querySelector('#name-error')).not.toBeNull()
      expect(ctx.el.querySelector('#price-error')).toBeNull()
    })

    it('con datos válidos llama a store.create', async () => {
      const ctx = await setup()
      await type(ctx, nameInput(ctx), 'Tarta de queso')
      await type(ctx, priceInput(ctx), '6.5')
      await submit(ctx)

      expect(ctx.store.create).toHaveBeenCalledTimes(1)
      expect(ctx.store.create.mock.calls[0][1]).toMatchObject({ name: 'Tarta de queso', price: 6.5 })
    })
  })

  describe('foco, errores de la API y estado de carga', () => {
    type Ctx = Awaited<ReturnType<typeof setup>>

    async function settle(ctx: Ctx) {
      ctx.harness.detectChanges()
      await ctx.harness.fixture.whenStable()
      ctx.harness.detectChanges()
    }

    async function submit(ctx: Ctx) {
      ctx.el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
      await settle(ctx)
    }

    async function type(ctx: Ctx, input: HTMLInputElement, value: string) {
      input.value = value
      input.dispatchEvent(new Event('input'))
      await settle(ctx)
    }

    it('tras enviar vacío el foco está en "Nombre"', async () => {
      const ctx = await setup()
      await submit(ctx)

      expect(document.activeElement).toBe(getByLabel(ctx.el, 'Nombre del plato'))
    })

    it('si solo el precio es inválido el foco está en "Precio"', async () => {
      const ctx = await setup()
      await type(ctx, getByLabel(ctx.el, 'Nombre del plato') as HTMLInputElement, 'Tarta')
      await submit(ctx)

      expect(document.activeElement).toBe(getByLabel(ctx.el, 'Precio'))
    })

    it('el error de la API se muestra en un elemento role=alert', async () => {
      const ctx = await setup()
      ctx.store.create.mockRejectedValue({ error: { message: 'Precio inválido' } })
      await type(ctx, getByLabel(ctx.el, 'Nombre del plato') as HTMLInputElement, 'Tarta')
      await type(ctx, getByLabel(ctx.el, 'Precio') as HTMLInputElement, '6.5')
      await submit(ctx)

      const alert = ctx.el.querySelector('[role="alert"]')
      expect(alert?.textContent).toContain('Precio inválido')
    })

    it('mientras guarda, un segundo envío no vuelve a llamar al store', async () => {
      const ctx = await setup()
      let resolve!: () => void
      ctx.store.create.mockReturnValue(new Promise<void>(r => (resolve = r)))
      await type(ctx, getByLabel(ctx.el, 'Nombre del plato') as HTMLInputElement, 'Tarta')
      await type(ctx, getByLabel(ctx.el, 'Precio') as HTMLInputElement, '6.5')

      await submit(ctx)
      await submit(ctx)

      const button = ctx.el.querySelector('button[type="submit"]')!
      expect(button.getAttribute('aria-busy')).toBe('true')
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(ctx.store.create).toHaveBeenCalledTimes(1)
      resolve()
    })

    it('en edición, mientras se carga el plato el contenedor tiene aria-busy', async () => {
      const ctx = await setup({ dish: DISH, getById: NEVER })

      expect(ctx.el.querySelector('.fade-in')!.getAttribute('aria-busy')).toBe('true')
    })

    it('en edición, si falla la carga el error es role=alert', async () => {
      const ctx = await setup({ dish: DISH, getById: throwError(() => new Error('fallo')) })
      await settle(ctx)

      expect(ctx.el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar el plato.')
      expect(ctx.el.querySelector('.fade-in')!.getAttribute('aria-busy')).toBeNull()
    })
  })

  describe('modo edición', () => {
    it('muestra "Editar plato" y carga los valores en los campos con su etiqueta', async () => {
      const { el, harness } = await setup({ dish: DISH })
      await harness.fixture.whenStable()
      harness.detectChanges()
      await harness.fixture.whenStable()

      expect(el.querySelector('h1')?.textContent?.trim()).toBe('Editar plato')
      expect((getByLabel(el, 'Nombre del plato') as HTMLInputElement).value).toBe('Pizza margarita')
      expect((getByLabel(el, 'Precio') as HTMLInputElement).value).toBe('9.5')
      expect((getByLabel(el, 'Descripción') as HTMLTextAreaElement).value).toBe('Clásica')
    })

    it('al enviar llama a store.update con el id del plato y los cambios (no a create)', async () => {
      const { el, harness, store } = await setup({ dish: DISH })
      await harness.fixture.whenStable()
      harness.detectChanges()

      const name = getByLabel(el, 'Nombre del plato') as HTMLInputElement
      name.value = 'Pizza margarita XL'
      name.dispatchEvent(new Event('input'))
      el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
      await harness.fixture.whenStable()

      expect(store.create).not.toHaveBeenCalled()
      expect(store.update).toHaveBeenCalledTimes(1)
      expect(store.update.mock.calls[0][0]).toBe(RESTAURANT_ID)
      expect(store.update.mock.calls[0][1]).toBe('dish-1')
      expect(store.update.mock.calls[0][2]).toMatchObject({ name: 'Pizza margarita XL', price: 9.5 })
    })
  })
})
