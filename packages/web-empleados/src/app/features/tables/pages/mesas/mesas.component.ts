import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { AuthStore } from '@resttek/web-shared';
import { TableStore } from '../../store/table.store';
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

  readonly statuses: { value: TableStatus; label: string }[] = [
    { value: 'libre', label: 'Libre' },
    { value: 'ocupada', label: 'Ocupada' },
    { value: 'reservada', label: 'Reservada' },
  ];

  /** Mensaje para el lector de pantalla tras cambiar el estado de una mesa. */
  readonly announcement = signal('');

  ngOnInit(): void {
    const restaurantId = this.authStore.user()?.restaurantId;
    if (restaurantId) {
      this.tableStore.startPolling(restaurantId);
    }
  }

  ngOnDestroy(): void {
    this.tableStore.stopPolling();
  }

  async changeStatus(table: Table, status: TableStatus): Promise<void> {
    const restaurantId = this.authStore.user()?.restaurantId;
    if (!restaurantId || table.status === status) return;
    await this.tableStore.updateStatus(restaurantId, table.id, status);
    if (!this.tableStore.error()) {
      this.announcement.set(`Mesa ${table.number} marcada como ${status}`);
    }
  }

  statusLabel(status: TableStatus): string {
    return this.statuses.find(s => s.value === status)?.label ?? status;
  }
}
