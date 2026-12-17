import type { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { TableNotFoundError } from '@errors/DomainErrors.js'

export const findTableOrFail = async (
    tableRepo: ITableRepository,
    restaurantId: string,
    id: string
): Promise<Table> => {
    const table = await tableRepo.findById(id)
    if (!table || table.restaurantId !== restaurantId) {
        throw new TableNotFoundError()
    }
    return table
}
