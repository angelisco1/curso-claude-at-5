import type { Table, TableDetails } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { findTableOrFail } from '@table/application/findTableOrFail.js'
import { DuplicatedTableNumberError } from '@errors/DomainErrors.js'

export class UpdateTableUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(restaurantId: string, id: string, details: TableDetails): Promise<Table> {
        const table = await findTableOrFail(this.tableRepo, restaurantId, id)
        table.update(details)

        const sameNumber = await this.tableRepo.findByRestaurantAndNumber(restaurantId, table.number)
        if (sameNumber && sameNumber.id !== table.id) {
            throw new DuplicatedTableNumberError()
        }

        await this.tableRepo.save(table)
        return table
    }
}
