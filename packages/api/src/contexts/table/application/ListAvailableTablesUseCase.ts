import type { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { InvalidPeopleCountError } from '@errors/DomainErrors.js'

export class ListAvailableTablesUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(restaurantId: string, people: number): Promise<Table[]> {
        if (!Number.isInteger(people) || people < 1) {
            throw new InvalidPeopleCountError()
        }
        return this.tableRepo.findAvailable(restaurantId, people)
    }
}
