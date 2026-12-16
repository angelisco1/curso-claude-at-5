import { Component, computed, inject } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { map } from 'rxjs'
import { RestaurantStore } from '../../store/restaurant.store'

@Component({
  selector: 'app-restaurant-dashboard',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './restaurant-dashboard.component.html',
  styleUrl: './restaurant-dashboard.component.css'
})
export class RestaurantDashboardComponent {
  private readonly route = inject(ActivatedRoute)
  private readonly restaurantStore = inject(RestaurantStore)

  // Al cambiar de restaurante Angular reutiliza el componente: el id se deriva del parámetro de la ruta
  readonly restaurantId = toSignal(
    this.route.parent!.params.pipe(map(params => (params['restaurantId'] as string | undefined) ?? '')),
    { initialValue: '' }
  )
  readonly restaurantName = computed(
    () => this.restaurantStore.restaurants().find(r => r.id === this.restaurantId())?.name ?? 'Restaurante'
  )
}
