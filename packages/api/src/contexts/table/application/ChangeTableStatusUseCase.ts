import type { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { findTableOrFail } from '@table/application/findTableOrFail.js'

export class ChangeTableStatusUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(restaurantId: string, id: string, status: string): Promise<Table> {
        const table = await findTableOrFail(this.tableRepo, restaurantId, id)
        table.changeStatus(status)
        await this.tableRepo.save(table)
        return table
    }
}
