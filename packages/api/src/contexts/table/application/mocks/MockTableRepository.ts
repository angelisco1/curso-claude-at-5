import { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'

const snapshot = (table: Table): Table => Table.create({
    id: table.id,
    restaurantId: table.restaurantId,
    number: table.number,
    description: table.description,
    capacity: table.capacity,
    status: table.status
})

export class MockTableRepository implements ITableRepository {
    private tables: Map<string, Table> = new Map()

    async findById(id: string): Promise<Table | null> {
        const table = this.tables.get(id)
        return table ? snapshot(table) : null
    }

    async findByRestaurant(restaurantId: string): Promise<Table[]> {
        return Array.from(this.tables.values())
            .filter(t => t.restaurantId === restaurantId)
            .sort((a, b) => a.number - b.number)
            .map(snapshot)
    }

    async findByRestaurantAndNumber(restaurantId: string, number: number): Promise<Table | null> {
        for (const table of this.tables.values()) {
            if (table.restaurantId === restaurantId && table.number === number) {
                return snapshot(table)
            }
        }
        return null
    }

    async findAvailable(restaurantId: string, people: number): Promise<Table[]> {
        return (await this.findByRestaurant(restaurantId)).filter(t => t.canSeat(people))
    }

    async save(table: Table): Promise<void> {
        this.tables.set(table.id, snapshot(table))
    }

    async saveIfStatus(table: Table, expectedStatus: string): Promise<boolean> {
        const stored = this.tables.get(table.id)
        if (!stored || stored.status !== expectedStatus) {
            return false
        }
        this.tables.set(table.id, snapshot(table))
        return true
    }

    async delete(id: string): Promise<void> {
        this.tables.delete(id)
    }
}
