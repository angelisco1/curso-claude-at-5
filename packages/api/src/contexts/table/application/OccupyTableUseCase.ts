import type { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { findTableOrFail } from '@table/application/findTableOrFail.js'
import { TableNotAvailableError } from '@errors/DomainErrors.js'

export class OccupyTableUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(restaurantId: string, id: string): Promise<Table> {
        const table = await findTableOrFail(this.tableRepo, restaurantId, id)
        const expectedStatus = table.status

        table.occupy()

        // Guardado condicional: si otro cliente la ocupó entre la lectura y el guardado, no se pisa.
        const saved = await this.tableRepo.saveIfStatus(table, expectedStatus)
        if (!saved) {
            throw new TableNotAvailableError()
        }
        return table
    }
}
