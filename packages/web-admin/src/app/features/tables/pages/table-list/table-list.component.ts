import { afterNextRender, Component, DestroyRef, ElementRef, inject, Injector, OnInit, signal, viewChild, viewChildren } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { TableStore } from '../../store/table.store'
import type { TableStatus } from '../../models/table.model'

const STATUS_LABELS: Record<TableStatus, string> = {
  libre: 'Libre',
  ocupada: 'Ocupada',
  reservada: 'Reservada'
}

@Component({
  selector: 'app-table-list',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './table-list.component.html',
  styleUrl: './table-list.component.css'
})
export class TableListComponent implements OnInit {
  readonly store = inject(TableStore)
  private readonly route = inject(ActivatedRoute)
  private readonly destroyRef = inject(DestroyRef)
  private readonly injector = inject(Injector)

  private readonly newLink = viewChild<ElementRef<HTMLAnchorElement>>('newLink')
  private readonly deleteButtons = viewChildren<ElementRef<HTMLButtonElement>>('deleteButton')

  restaurantId = ''
  readonly deleteError = signal<string | null>(null)
  readonly statusMessage = signal('')

  ngOnInit(): void {
    // Al cambiar de restaurante Angular reutiliza el componente: hay que reaccionar al cambio del parámetro
    this.route.parent?.params
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        this.restaurantId = params['restaurantId'] ?? ''
        if (this.restaurantId) {
          this.store.loadByRestaurant(this.restaurantId)
        }
      })
  }

  getStatusLabel(status: TableStatus): string {
    return STATUS_LABELS[status] ?? status
  }

  async onDelete(id: string, number: number): Promise<void> {
    if (!this.restaurantId) return
    if (!confirm(`¿Estás seguro de eliminar la mesa ${number}?`)) return

    const index = this.store.tables().findIndex(t => t.id === id)
    this.deleteError.set(null)
    try {
      await this.store.delete(this.restaurantId, id)
    } catch {
      this.deleteError.set('Error al eliminar la mesa.')
      return
    }
    this.statusMessage.set(`Mesa ${number} eliminada`)
    // El foco pasa al siguiente botón de borrar (o al anterior, o al enlace de alta) para no perderlo en body
    afterNextRender(() => {
      const buttons = this.deleteButtons()
      if (buttons.length === 0) {
        this.newLink()?.nativeElement.focus()
        return
      }
      buttons[Math.min(index, buttons.length - 1)].nativeElement.focus()
    }, { injector: this.injector })
  }
}
