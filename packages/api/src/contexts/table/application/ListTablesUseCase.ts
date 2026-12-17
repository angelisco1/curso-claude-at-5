import type { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'

export class ListTablesUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(restaurantId: string): Promise<Table[]> {
        return this.tableRepo.findByRestaurant(restaurantId)
    }
}
