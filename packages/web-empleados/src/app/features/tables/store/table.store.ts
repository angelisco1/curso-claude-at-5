import { Injectable, inject, signal, computed } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Table, TableStatus } from '../models/table.model';
import { TableService } from '../services/table.service';

@Injectable({ providedIn: 'root' })
export class TableStore {
  private readonly tableService = inject(TableService);

  private readonly _tables = signal<Table[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  private pollingInterval: ReturnType<typeof setInterval> | null = null;

  readonly tables = this._tables.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  /** Mesas indexadas por id, para cruzar con `order.tableId`. */
  readonly tablesById = computed(() => new Map(this._tables().map(table => [table.id, table])));

  /** Número de mesa (o `null` si el id no corresponde a ninguna mesa cargada). */
  tableNumber(tableId: string | null): number | null {
    if (!tableId) return null;
    return this.tablesById().get(tableId)?.number ?? null;
  }

  /** Texto del badge de un pedido: «Mesa N», o el valor tal cual si es un texto corto heredado. */
  tableLabel(tableId: string | null): string {
    if (!tableId) return '';
    const number = this.tableNumber(tableId);
    if (number !== null) return `Mesa ${number}`;
    return tableId.length <= 8 ? `Mesa ${tableId}` : 'Mesa';
  }

  async loadTables(restaurantId: string): Promise<void> {
    this._loading.set(true);
    this._error.set(null);
    try {
      const tables = await firstValueFrom(this.tableService.getTables(restaurantId));
      this._tables.set(tables);
    } catch (err: any) {
      this._error.set(err.message || 'Error al cargar mesas');
    } finally {
      this._loading.set(false);
    }
  }

  async updateStatus(restaurantId: string, tableId: string, status: TableStatus): Promise<void> {
    this._error.set(null);
    try {
      const updated = await firstValueFrom(this.tableService.updateStatus(restaurantId, tableId, { status }));
      this._tables.update(tables => tables.map(table => (table.id === tableId ? updated : table)));
    } catch (err: any) {
      this._error.set(err.message || 'Error al actualizar el estado de la mesa');
    }
  }

  startPolling(restaurantId: string): void {
    this.stopPolling();
    this.loadTables(restaurantId);
    this.pollingInterval = setInterval(() => {
      this.loadTables(restaurantId);
    }, 30000);
  }

  stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }
}
