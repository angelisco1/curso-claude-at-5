import { inject } from '@angular/core'
import { CanActivateFn, Router } from '@angular/router'
import { CartStore } from '../store/cart.store'

/** Exige haber elegido mesa en este restaurante antes de ver la carta. */
export const tableGuard: CanActivateFn = (route) => {
  const restaurantId = route.paramMap.get('id')
  const table = inject(CartStore).selectedTable()
  if (table && table.restaurantId === restaurantId) return true
  return inject(Router).createUrlTree(['/restaurants', restaurantId, 'mesa'])
}
