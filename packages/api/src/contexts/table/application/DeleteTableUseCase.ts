import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { findTableOrFail } from '@table/application/findTableOrFail.js'

export class DeleteTableUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(restaurantId: string, id: string): Promise<void> {
        const table = await findTableOrFail(this.tableRepo, restaurantId, id)
        await this.tableRepo.delete(table.id)
    }
}
