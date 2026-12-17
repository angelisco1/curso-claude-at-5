import { Database } from '@config/database.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { Table } from '@table/domain/Table.js'

const SELECT_TABLE = 'SELECT id, restaurant_id as restaurantId, number, description, capacity, status FROM tables'

export class SqliteTableRepository implements ITableRepository {
    constructor(private db: Database) {}

    async findById(id: string): Promise<Table | null> {
        const row = await this.db.get<any>(`${SELECT_TABLE} WHERE id = ?`, [id])
        if (!row) return null
        return this.mapToDomain(row)
    }

    async findByRestaurant(restaurantId: string): Promise<Table[]> {
        const rows = await this.db.all<any>(`${SELECT_TABLE} WHERE restaurant_id = ? ORDER BY number`, [restaurantId])
        return rows.map(row => this.mapToDomain(row))
    }

    async findByRestaurantAndNumber(restaurantId: string, number: number): Promise<Table | null> {
        const row = await this.db.get<any>(`${SELECT_TABLE} WHERE restaurant_id = ? AND number = ?`, [restaurantId, number])
        if (!row) return null
        return this.mapToDomain(row)
    }

    async findAvailable(restaurantId: string, people: number): Promise<Table[]> {
        const rows = await this.db.all<any>(
            `${SELECT_TABLE} WHERE restaurant_id = ? AND status = 'libre' AND capacity >= ? ORDER BY number`,
            [restaurantId, people]
        )
        return rows.map(row => this.mapToDomain(row))
    }

    async save(table: Table): Promise<void> {
        await this.db.run(
            `INSERT INTO tables (id, restaurant_id, number, description, capacity, status) VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET restaurant_id = excluded.restaurant_id, number = excluded.number,
                description = excluded.description, capacity = excluded.capacity, status = excluded.status`,
            [table.id, table.restaurantId, table.number, table.description, table.capacity, table.status]
        )
    }

    async saveIfStatus(table: Table, expectedStatus: string): Promise<boolean> {
        const result = await this.db.run(
            'UPDATE tables SET restaurant_id = ?, number = ?, description = ?, capacity = ?, status = ? WHERE id = ? AND status = ?',
            [table.restaurantId, table.number, table.description, table.capacity, table.status, table.id, expectedStatus]
        )
        return result.changes > 0
    }

    async delete(id: string): Promise<void> {
        await this.db.run('DELETE FROM tables WHERE id = ?', [id])
    }

    private mapToDomain(row: any): Table {
        return Table.create({
            id: row.id,
            restaurantId: row.restaurantId,
            number: row.number,
            description: row.description ?? null,
            capacity: row.capacity,
            status: row.status
        })
    }
}
