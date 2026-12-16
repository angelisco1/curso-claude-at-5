import { afterNextRender, Component, ElementRef, inject, Injector, OnInit, signal, viewChild, viewChildren } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { firstValueFrom } from 'rxjs'
import { DishStore } from '../../store/dish.store'
import { DishService } from '../../services/dish.service'
import { IngredientStore } from '../../../ingredients/store/ingredient.store'
import type { CreateDishDto, DishCategory } from '../../models/dish.model'

interface FieldErrors {
  name?: string
  price?: string
}

@Component({
  selector: 'app-dish-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './dish-form.component.html',
  styleUrl: './dish-form.component.css'
})
export class DishFormComponent implements OnInit {
  private readonly store = inject(DishStore)
  private readonly service = inject(DishService)
  readonly ingredientStore = inject(IngredientStore)
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly injector = inject(Injector)

  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput')
  private readonly priceInput = viewChild<ElementRef<HTMLInputElement>>('priceInput')
  private readonly ingredientSelect = viewChild<ElementRef<HTMLSelectElement>>('ingredientSelect')
  private readonly removeButtons = viewChildren<ElementRef<HTMLButtonElement>>('removeButton')

  isEditing = false
  dishId: string | null = null
  restaurantId: string = ''
  loading = signal(false)
  error = signal<string | null>(null)

  categories: DishCategory[] = ['entrante', 'principal', 'postre', 'bebida']

  form: CreateDishDto = {
    name: '',
    description: null,
    price: 0,
    category: 'principal',
    available: true,
    ingredients: []
  }

  newIngredientId = ''
  newIngredientQty = 1
  fieldErrors = signal<FieldErrors>({})
  private submitted = false
  statusMessage = signal('')
  addError = signal<{ ingredient?: string, quantity?: string }>({})

  get pageTitle(): string {
    return this.isEditing ? 'Editar plato' : 'Nuevo plato'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/dishes`
  }

  getCategoryLabel(category: string): string {
    const labels: Record<string, string> = {
      'entrante': 'Entrante',
      'principal': 'Principal',
      'postre': 'Postre',
      'bebida': 'Bebida'
    }
    return labels[category] ?? category
  }

  ngOnInit(): void {
    this.restaurantId = this.route.parent?.snapshot.params['restaurantId'] ?? ''
    const id = this.route.snapshot.paramMap.get('id')

    if (this.restaurantId) {
      this.ingredientStore.loadByRestaurant(this.restaurantId)
    }

    if (id && this.restaurantId) {
      this.isEditing = true
      this.dishId = id
      this.loadDish()
    }
  }

  private async loadDish(): Promise<void> {
    this.loading.set(true)
    try {
      const dish = await firstValueFrom(this.service.getById(this.restaurantId, this.dishId!))
      this.form = {
        name: dish.name,
        description: dish.description,
        price: dish.price,
        category: dish.category,
        available: dish.available,
        ingredients: [...dish.ingredients]
      }
    } catch {
      this.error.set('No se pudo cargar el plato.')
    } finally {
      this.loading.set(false)
    }
  }

  addIngredient(): void {
    const errors: { ingredient?: string, quantity?: string } = {}
    if (!this.newIngredientId) {
      errors.ingredient = 'Selecciona un ingrediente'
    } else if (this.form.ingredients.some(i => i.ingredientId === this.newIngredientId)) {
      errors.ingredient = 'Ese ingrediente ya está en el plato'
    }
    if (!(this.newIngredientQty > 0)) {
      errors.quantity = 'La cantidad debe ser mayor que 0'
    }
    this.addError.set(errors)
    if (errors.ingredient || errors.quantity) return

    const addedId = this.newIngredientId
    this.form.ingredients = [
      ...this.form.ingredients,
      { ingredientId: addedId, quantity: this.newIngredientQty }
    ]
    this.newIngredientId = ''
    this.newIngredientQty = 1
    this.statusMessage.set(`Ingrediente ${this.getIngredientName(addedId)} añadido`)
    this.ingredientSelect()?.nativeElement.focus()
  }

  removeIngredient(ingredientId: string): void {
    const index = this.form.ingredients.findIndex(i => i.ingredientId === ingredientId)
    this.form.ingredients = this.form.ingredients.filter(i => i.ingredientId !== ingredientId)
    this.statusMessage.set(`Ingrediente ${this.getIngredientName(ingredientId)} quitado`)

    afterNextRender(() => {
      const buttons = this.removeButtons()
      if (buttons.length === 0) {
        this.ingredientSelect()?.nativeElement.focus()
        return
      }
      buttons[Math.min(index, buttons.length - 1)].nativeElement.focus()
    }, { injector: this.injector })
  }

  getIngredientName(ingredientId: string): string {
    const ingredient = this.ingredientStore.ingredients().find(i => i.id === ingredientId)
    return ingredient ? `${ingredient.name} (${ingredient.unit})` : ingredientId
  }

  validate(): FieldErrors {
    const errors: FieldErrors = {}
    if (!this.form.name || this.form.name.trim() === '') {
      errors.name = 'El nombre es obligatorio'
    }
    if (!(this.form.price > 0)) {
      errors.price = 'El precio debe ser mayor que 0'
    }
    return errors
  }

  onFieldChange(): void {
    if (this.submitted) {
      this.fieldErrors.set(this.validate())
    }
  }

  async onSubmit(): Promise<void> {
    if (this.loading()) return

    this.submitted = true
    const errors = this.validate()
    this.fieldErrors.set(errors)
    if (errors.name || errors.price) {
      const firstInvalid = errors.name ? this.nameInput() : this.priceInput()
      firstInvalid?.nativeElement.focus()
      return
    }

    this.error.set(null)
    this.loading.set(true)
    try {
      if (this.isEditing && this.dishId) {
        await this.store.update(this.restaurantId, this.dishId, this.form)
      } else {
        await this.store.create(this.restaurantId, this.form)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'dishes'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar el plato.')
    } finally {
      this.loading.set(false)
    }
  }
}
