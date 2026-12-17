import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { AuthStore } from '@resttek/web-shared';
import { TableStore } from '../../store/table.store';
import { OrderStore } from '../../../orders/store/order.store';
import { Order } from '../../../orders/models/order.model';
import { Table, TableStatus } from '../../models/table.model';

@Component({
  selector: 'app-mesas',
  standalone: true,
  templateUrl: './mesas.component.html',
  styleUrl: './mesas.component.css'
})
export class MesasComponent implements OnInit, OnDestroy {
  private readonly authStore = inject(AuthStore);
  readonly tableStore = inject(TableStore);
  readonly orderStore = inject(OrderStore);

  readonly statuses: { value: TableStatus; label: string }[] = [
    { value: 'libre', label: 'Libre' },
    { value: 'ocupada', label: 'Ocupada' },
    { value: 'reservada', label: 'Reservada' },
  ];

  /** Mensaje para el lector de pantalla tras cambiar el estado de una mesa. */
  readonly announcement = signal('');

  /** Pedidos activos agrupados por id de mesa (`order.tableId`). */
  readonly ordersByTable = computed(() => {
    const grouped = new Map<string, Order[]>();
    for (const order of this.orderStore.orders()) {
      if (!order.tableId) continue;
      grouped.set(order.tableId, [...(grouped.get(order.tableId) ?? []), order]);
    }
    return grouped;
  });

  ngOnInit(): void {
    const restaurantId = this.authStore.user()?.restaurantId;
    if (restaurantId) {
      this.tableStore.startPolling(restaurantId);
      this.orderStore.startPolling(restaurantId);
    }
  }

  ngOnDestroy(): void {
    this.tableStore.stopPolling();
    this.orderStore.stopPolling();
  }

  async changeStatus(table: Table, status: TableStatus): Promise<void> {
    const restaurantId = this.authStore.user()?.restaurantId;
    if (!restaurantId || table.status === status) return;
    await this.tableStore.updateStatus(restaurantId, table.id, status);
    if (!this.tableStore.error()) {
      this.announcement.set(`Mesa ${table.number} marcada como ${status}`);
    }
  }

  ordersOf(table: Table): Order[] {
    return this.ordersByTable().get(table.id) ?? [];
  }

  getStatusClass(status: string): string {
    return `badge badge-${status}`;
  }

  statusLabel(status: TableStatus): string {
    return this.statuses.find(s => s.value === status)?.label ?? status;
  }
}
