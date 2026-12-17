import type { Table } from '@table/domain/Table.js'

export interface ITableRepository {
    findById(id: string): Promise<Table | null>
    findByRestaurant(restaurantId: string): Promise<Table[]>
    findByRestaurantAndNumber(restaurantId: string, number: number): Promise<Table | null>
    findAvailable(restaurantId: string, people: number): Promise<Table[]>
    save(table: Table): Promise<void>
    /**
     * Guarda la mesa solo si en el almacén sigue teniendo `expectedStatus`.
     * Devuelve `false` si el estado ya no coincide (o la mesa no existe) y no se guarda nada.
     */
    saveIfStatus(table: Table, expectedStatus: string): Promise<boolean>
    delete(id: string): Promise<void>
}
