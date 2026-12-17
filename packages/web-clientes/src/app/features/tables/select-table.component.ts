import { Component, inject, OnInit, signal, computed } from '@angular/core'
import { HttpErrorResponse } from '@angular/common/http'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { RestaurantService } from '../../core/services/restaurant.service'
import { TableService } from '../../core/services/table.service'
import { CartStore } from '../../core/store/cart.store'
import { Restaurant } from '../../core/models/restaurant.model'
import { Table } from '../../core/models/table.model'

@Component({
  selector: 'app-select-table',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  template: `
    <div class="container">
      <a routerLink="/restaurants" class="back-link">← Volver a restaurantes</a>

      <div class="page-header">
        <div>
          <h1>{{ restaurant()?.name || 'Cargando...' }}</h1>
          @if (restaurant(); as r) {
            <p class="subtitle">{{ r.address }} · Elige dónde vas a sentarte antes de pedir</p>
          }
        </div>
        <ol class="steps" aria-label="Pasos del pedido">
          <li class="step done">
            <span class="step-num" aria-hidden="true"><lucide-icon name="check" [size]="14"></lucide-icon></span>
            Restaurante
          </li>
          <li class="step current" aria-current="step">
            <span class="step-num" aria-hidden="true">2</span>
            Mesa
          </li>
          <li class="step">
            <span class="step-num" aria-hidden="true">3</span>
            Carta
          </li>
        </ol>
      </div>

      <div class="mode-tabs" role="group" aria-label="Cómo quieres sentarte">
        <button type="button" class="mode-tab active" aria-pressed="true">Elegir una mesa libre</button>
        <button type="button" class="mode-tab" disabled aria-disabled="true">
          Tengo una reserva <span class="soon">Próximamente</span>
        </button>
      </div>

      <div class="layout">
        <div class="main-col">
          <form class="card people-card" (submit)="search($event)" novalidate>
            <div class="form-group">
              <label for="people">Número de personas</label>
              <div class="people-row">
                <input id="people" name="people" type="number" min="1" step="1" inputmode="numeric"
                       class="form-control" required aria-required="true"
                       [value]="people()" (input)="onPeopleInput($event)"
                       [attr.aria-invalid]="peopleError() ? 'true' : null"
                       [attr.aria-describedby]="peopleError() ? 'people-error' : null" />
                <button type="submit" class="btn btn-primary">Ver mesas</button>
              </div>
              @if (peopleError()) {
                <p id="people-error" class="field-error">{{ peopleError() }}</p>
              }
            </div>
          </form>

          <ul class="legend" aria-label="Leyenda">
            <li><span class="legend-box free" aria-hidden="true"></span> Libre</li>
            <li><span class="legend-box mine" aria-hidden="true"></span> Tu mesa</li>
          </ul>

          <section class="card" aria-labelledby="tables-title">
            <div class="tables-head">
              <h2 id="tables-title">Mesas disponibles</h2>
              @if (!loading() && !error()) {
                <p class="count" role="status">
                  {{ tables().length }} {{ tables().length === 1 ? 'mesa libre' : 'mesas libres' }}
                  para {{ searchedPeople() }} {{ searchedPeople() === 1 ? 'persona' : 'personas' }}
                </p>
              }
            </div>

            @if (notice()) {
              <div class="alert-error" role="alert">{{ notice() }}</div>
            }

            @if (loading()) {
              <div class="spinner"></div>
            } @else if (error()) {
              <div class="alert-error" role="alert">{{ error() }}</div>
            } @else if (tables().length === 0) {
              <div class="empty-state">
                <p>No hay mesas libres con capacidad para {{ searchedPeople() }} personas.</p>
              </div>
            } @else {
              <ul class="floor">
                @for (table of tables(); track table.id) {
                  <li>
                    <button type="button" class="table-btn"
                            [class.selected]="selected()?.id === table.id"
                            [attr.aria-pressed]="selected()?.id === table.id"
                            [attr.aria-label]="tableLabel(table)"
                            (click)="select(table)">
                      <span class="seats" aria-hidden="true">
                        @for (s of seatsOf(table); track $index) { <i></i> }
                      </span>
                      <span class="table-box" aria-hidden="true">
                        <strong>M{{ table.number }}</strong>
                        <span class="cap"><lucide-icon name="users" [size]="12"></lucide-icon> {{ table.capacity }}</span>
                      </span>
                      <span class="seats" aria-hidden="true">
                        @for (s of seatsOf(table); track $index) { <i></i> }
                      </span>
                      <span class="table-state" aria-hidden="true">
                        {{ selected()?.id === table.id ? 'Tu mesa' : 'Libre' }}
                      </span>
                    </button>
                  </li>
                }
              </ul>
            }
          </section>
        </div>

        <aside class="card side" aria-labelledby="mytable-title">
          <h2 id="mytable-title">Tu mesa</h2>
          @if (selected(); as t) {
            <div class="my-table">
              <strong class="my-table-name">Mesa {{ t.number }}</strong>
              <p>Capacidad: {{ t.capacity }} {{ t.capacity === 1 ? 'persona' : 'personas' }}</p>
              @if (t.description) {
                <p class="muted">{{ t.description }}</p>
              }
            </div>
          } @else {
            <div class="my-table placeholder">
              <p>Elige una mesa libre y te la reservamos al continuar.</p>
            </div>
          }
          <button type="button" class="btn btn-primary continue"
                  [disabled]="!selected()"
                  [attr.aria-busy]="occupying() ? 'true' : null"
                  (click)="continueToMenu()">
            {{ occupying() ? 'Ocupando mesa...' : 'Continuar a la carta' }}
          </button>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    .container { max-width: 1200px; margin: 0 auto; }
    .back-link { font-size: 13px; color: var(--text-secondary); margin-bottom: 8px; display: inline-block; }
    .subtitle { color: var(--text-secondary); font-size: 14px; margin-top: 4px; }
    .page-header { align-items: flex-start; gap: 16px; flex-wrap: wrap; }

    .steps { list-style: none; display: flex; align-items: center; gap: 12px; }
    .step { display: flex; align-items: center; gap: 8px; color: var(--text-secondary); }
    .step:not(:last-child)::after { content: ''; width: 28px; height: 1px; background: var(--border-color); margin-left: 4px; }
    .step-num {
      width: 24px; height: 24px; border-radius: 50%;
      display: inline-flex; align-items: center; justify-content: center;
      border: 1px solid var(--border-color); font-size: 12px;
    }
    .step.done .step-num { background: var(--green-glow); color: var(--green-light); border-color: var(--green-dark); }
    .step.current { color: var(--text-primary); font-weight: 600; }
    .step.current .step-num { background: var(--green-medium); color: #0c0e14; border-color: var(--green-medium); }

    .mode-tabs {
      display: inline-flex; gap: 4px; padding: 4px; margin-bottom: 24px;
      background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius);
    }
    .mode-tab {
      padding: 10px 18px; border-radius: var(--radius-sm); background: transparent;
      color: var(--text-secondary); font-weight: 500;
    }
    .mode-tab.active { background: var(--bg-hover); color: var(--text-primary); }
    .mode-tab:disabled { cursor: not-allowed; opacity: 0.7; }
    .soon {
      margin-left: 8px; padding: 2px 8px; border-radius: 20px; font-size: 11px;
      background: rgba(250, 204, 21, 0.12); color: var(--yellow);
    }

    .layout { display: grid; grid-template-columns: 1fr 300px; gap: 24px; align-items: start; }
    @media (max-width: 900px) { .layout { grid-template-columns: 1fr; } }
    .main-col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }

    .people-row { display: flex; gap: 12px; }
    .people-row .form-control { flex: 1; max-width: 160px; }
    .field-error { color: #f87171; font-size: 13px; }

    .legend { list-style: none; display: flex; gap: 20px; color: var(--text-secondary); }
    .legend li { display: flex; align-items: center; gap: 8px; }
    .legend-box { width: 20px; height: 14px; border-radius: 4px; border: 2px solid var(--green-light); }
    .legend-box.free { background: #1b3025; }
    .legend-box.mine { background: var(--green-medium); }

    .tables-head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
    .tables-head h2, .side h2 { font-size: 16px; font-weight: 600; }
    .count { color: var(--text-secondary); font-size: 13px; }

    .floor { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 24px 12px; }
    .table-btn {
      width: 100%; display: flex; flex-direction: column; align-items: center; gap: 6px;
      padding: 8px 4px; background: transparent; color: var(--text-primary); border-radius: var(--radius-sm);
    }
    .seats { display: flex; gap: 6px; height: 4px; }
    .seats i { width: 14px; height: 4px; border-radius: 2px; background: var(--green-light); }
    .table-box {
      min-width: 76px; padding: 8px 14px; display: flex; flex-direction: column; align-items: center;
      background: #1b3025; border: 2px solid var(--green-light); border-radius: var(--radius-sm);
      transition: all var(--transition);
    }
    .cap { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--text-secondary); }
    .table-state { font-size: 12px; font-weight: 600; color: var(--green-light); }
    .table-btn:hover .table-box { box-shadow: var(--shadow-glow); }
    .table-btn.selected .table-box { background: var(--green-medium); color: #0c0e14; }
    .table-btn.selected .cap { color: #0c0e14; }
    .table-btn:focus-visible, .btn:focus-visible, .mode-tab:focus-visible {
      outline: 2px solid var(--green-light); outline-offset: 2px;
    }

    .side { position: sticky; top: 84px; }
    .side h2 { margin-bottom: 16px; }
    .my-table {
      border: 1px dashed var(--border-color); border-radius: var(--radius-sm);
      padding: 20px; text-align: center; margin-bottom: 16px; color: var(--text-secondary);
    }
    .my-table:not(.placeholder) { border-style: solid; border-color: var(--green-dark); color: var(--text-primary); }
    .my-table-name { font-size: 18px; display: block; margin-bottom: 4px; }
    .muted { color: var(--text-secondary); font-size: 13px; margin-top: 4px; }
    .continue { width: 100%; justify-content: center; }
    .continue:disabled { background: var(--bg-hover); color: var(--text-secondary); cursor: not-allowed; box-shadow: none; }
  `]
})
export class SelectTableComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly restaurantService = inject(RestaurantService)
  private readonly tableService = inject(TableService)
  private readonly cartStore = inject(CartStore)

  private restaurantId = ''

  readonly restaurant = signal<Restaurant | null>(null)
  readonly tables = signal<Table[]>([])
  readonly selected = signal<Table | null>(null)
  readonly people = signal(2)
  readonly searchedPeople = signal(2)
  readonly loading = signal(true)
  readonly occupying = signal(false)
  readonly error = signal<string | null>(null)
  readonly notice = signal<string | null>(null)
  readonly peopleError = computed(() =>
    Number.isInteger(this.people()) && this.people() >= 1 ? null : 'Indica un número de personas igual o mayor que 1.'
  )

  ngOnInit(): void {
    this.restaurantId = this.route.snapshot.paramMap.get('id')!
    this.restaurantService.getById(this.restaurantId).subscribe({
      next: (restaurant) => this.restaurant.set(restaurant),
      error: () => {}
    })
    this.loadTables()
  }

  onPeopleInput(event: Event): void {
    this.people.set(Number((event.target as HTMLInputElement).value))
  }

  search(event: Event): void {
    event.preventDefault()
    this.notice.set(null)
    if (this.peopleError()) return
    this.loadTables()
  }

  select(table: Table): void {
    this.selected.set(table)
  }

  continueToMenu(): void {
    const table = this.selected()
    if (!table || this.occupying()) return

    this.occupying.set(true)
    this.notice.set(null)
    this.tableService.occupy(this.restaurantId, table.id).subscribe({
      next: (occupied) => {
        this.cartStore.selectTable(occupied)
        this.router.navigate(['/restaurants', this.restaurantId])
      },
      error: (err: HttpErrorResponse) => {
        this.occupying.set(false)
        if (err.status === 400) {
          this.selected.set(null)
          this.notice.set(`La mesa ${table.number} acaba de ser ocupada por otra persona. Elige otra mesa.`)
          this.loadTables()
        } else {
          this.notice.set('No se ha podido ocupar la mesa. Inténtalo de nuevo.')
        }
      }
    })
  }

  seatsOf(table: Table): number[] {
    return Array.from({ length: Math.min(Math.ceil(table.capacity / 2), 4) })
  }

  tableLabel(table: Table): string {
    const description = table.description ? `, ${table.description}` : ''
    return `Mesa ${table.number}, capacidad ${table.capacity}${description}, libre`
  }

  private loadTables(): void {
    const people = this.people()
    this.loading.set(true)
    this.error.set(null)
    this.tableService.getAvailable(this.restaurantId, people).subscribe({
      next: (tables) => {
        this.tables.set(tables)
        this.searchedPeople.set(people)
        const current = this.selected()
        if (current && !tables.some(t => t.id === current.id)) {
          this.selected.set(null)
        }
        this.loading.set(false)
      },
      error: () => {
        this.error.set('Error al cargar las mesas')
        this.loading.set(false)
      }
    })
  }
}
