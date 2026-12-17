import { randomUUID } from 'crypto'
import { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { DuplicatedTableNumberError } from '@errors/DomainErrors.js'

export interface CreateTableDTO {
    restaurantId: string
    number: number
    description?: string | null
    capacity: number
}

export class CreateTableUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(dto: CreateTableDTO): Promise<Table> {
        const table = Table.create({
            id: randomUUID(),
            restaurantId: dto.restaurantId,
            number: dto.number,
            description: dto.description ?? null,
            capacity: dto.capacity
        })

        const existing = await this.tableRepo.findByRestaurantAndNumber(table.restaurantId, table.number)
        if (existing) {
            throw new DuplicatedTableNumberError()
        }

        await this.tableRepo.save(table)
        return table
    }
}
