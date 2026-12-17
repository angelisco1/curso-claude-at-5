import type { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { findTableOrFail } from '@table/application/findTableOrFail.js'

export class GetTableUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(restaurantId: string, id: string): Promise<Table> {
        return findTableOrFail(this.tableRepo, restaurantId, id)
    }
}
