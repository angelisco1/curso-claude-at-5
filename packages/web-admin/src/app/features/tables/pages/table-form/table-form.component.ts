import { Component, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { firstValueFrom } from 'rxjs'
import { TableStore } from '../../store/table.store'
import { TableService } from '../../services/table.service'
import type { CreateTableDto } from '../../models/table.model'

interface FieldErrors {
  number?: string
  capacity?: string
}

interface TableFormModel {
  number: number | null
  description: string | null
  capacity: number | null
}

const isPositiveInteger = (value: number | null): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1

@Component({
  selector: 'app-table-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './table-form.component.html',
  styleUrl: './table-form.component.css'
})
export class TableFormComponent implements OnInit {
  private readonly store = inject(TableStore)
  private readonly service = inject(TableService)
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)

  private readonly numberInput = viewChild<ElementRef<HTMLInputElement>>('numberInput')
  private readonly capacityInput = viewChild<ElementRef<HTMLInputElement>>('capacityInput')

  isEditing = false
  tableId: string | null = null
  restaurantId = ''
  loading = signal(false)
  error = signal<string | null>(null)
  fieldErrors = signal<FieldErrors>({})
  private submitted = false

  form: TableFormModel = { number: null, description: null, capacity: null }

  get pageTitle(): string {
    return this.isEditing ? 'Editar mesa' : 'Nueva mesa'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/tables`
  }

  ngOnInit(): void {
    this.restaurantId = this.route.parent?.snapshot.params['restaurantId'] ?? ''
    const id = this.route.snapshot.paramMap.get('id')

    if (id && this.restaurantId) {
      this.isEditing = true
      this.tableId = id
      this.loadTable()
    }
  }

  private async loadTable(): Promise<void> {
    this.loading.set(true)
    try {
      const table = await firstValueFrom(this.service.getById(this.restaurantId, this.tableId!))
      this.form = { number: table.number, description: table.description, capacity: table.capacity }
    } catch {
      this.error.set('No se pudo cargar la mesa.')
    } finally {
      this.loading.set(false)
    }
  }

  validate(): FieldErrors {
    const errors: FieldErrors = {}
    if (!isPositiveInteger(this.form.number)) {
      errors.number = 'El número de mesa debe ser un entero mayor o igual que 1'
    }
    if (!isPositiveInteger(this.form.capacity)) {
      errors.capacity = 'La capacidad debe ser un entero mayor o igual que 1'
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
    if (errors.number || errors.capacity) {
      const firstInvalid = errors.number ? this.numberInput() : this.capacityInput()
      firstInvalid?.nativeElement.focus()
      return
    }

    const description = this.form.description?.trim()
    const dto: CreateTableDto = {
      number: this.form.number!,
      description: description ? description : null,
      capacity: this.form.capacity!
    }

    this.error.set(null)
    this.loading.set(true)
    try {
      if (this.isEditing && this.tableId) {
        await this.store.update(this.restaurantId, this.tableId, dto)
      } else {
        await this.store.create(this.restaurantId, dto)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'tables'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar la mesa.')
    } finally {
      this.loading.set(false)
    }
  }
}
