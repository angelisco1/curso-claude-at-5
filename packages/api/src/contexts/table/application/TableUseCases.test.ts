import { CreateTableUseCase } from '@table/application/CreateTableUseCase.js'
import { GetTableUseCase } from '@table/application/GetTableUseCase.js'
import { ListTablesUseCase } from '@table/application/ListTablesUseCase.js'
import { UpdateTableUseCase } from '@table/application/UpdateTableUseCase.js'
import { DeleteTableUseCase } from '@table/application/DeleteTableUseCase.js'
import { MockTableRepository } from '@table/application/mocks/MockTableRepository.js'
import { DuplicatedTableNumberError, InvalidTableCapacityError, TableNotFoundError } from '@errors/DomainErrors.js'
import { describe, it, expect, beforeEach } from 'vitest'

describe('Table use cases', () => {
    let repo: MockTableRepository
    let createTable: CreateTableUseCase
    let getTable: GetTableUseCase
    let listTables: ListTablesUseCase
    let updateTable: UpdateTableUseCase
    let deleteTable: DeleteTableUseCase

    beforeEach(() => {
        repo = new MockTableRepository()
        createTable = new CreateTableUseCase(repo)
        getTable = new GetTableUseCase(repo)
        listTables = new ListTablesUseCase(repo)
        updateTable = new UpdateTableUseCase(repo)
        deleteTable = new DeleteTableUseCase(repo)
    })

    describe('GetTableUseCase', () => {
        it('should return the table', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            const found = await getTable.execute('r1', created.id)
            expect(found.id).toBe(created.id)
        })

        it('should throw TableNotFoundError when it does not exist', async () => {
            await expect(getTable.execute('r1', 'nope')).rejects.toThrow(TableNotFoundError)
        })

        it('should throw TableNotFoundError when the table belongs to another restaurant', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            await expect(getTable.execute('r2', created.id)).rejects.toThrow(TableNotFoundError)
        })
    })

    describe('ListTablesUseCase', () => {
        it('should list only the tables of the restaurant ordered by number', async () => {
            await createTable.execute({ restaurantId: 'r1', number: 2, capacity: 4 })
            await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 2 })
            await createTable.execute({ restaurantId: 'r2', number: 1, capacity: 2 })

            const tables = await listTables.execute('r1')
            expect(tables.map(t => t.number)).toEqual([1, 2])
        })
    })

    describe('UpdateTableUseCase', () => {
        it('should update and persist the table', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            const updated = await updateTable.execute('r1', created.id, { number: 5, description: 'Barra', capacity: 2 })

            expect(updated.number).toBe(5)
            const saved = await repo.findById(created.id)
            expect(saved?.number).toBe(5)
            expect(saved?.description).toBe('Barra')
            expect(saved?.capacity).toBe(2)
        })

        it('should allow keeping the own number', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            const updated = await updateTable.execute('r1', created.id, { number: 1, capacity: 6 })
            expect(updated.capacity).toBe(6)
        })

        it('should throw DuplicatedTableNumberError when another table has that number', async () => {
            await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            const second = await createTable.execute({ restaurantId: 'r1', number: 2, capacity: 4 })
            await expect(updateTable.execute('r1', second.id, { number: 1, capacity: 4 }))
                .rejects.toThrow(DuplicatedTableNumberError)
        })

        it('should revalidate the data', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            await expect(updateTable.execute('r1', created.id, { number: 1, capacity: 0 }))
                .rejects.toThrow(InvalidTableCapacityError)
        })

        it('should throw TableNotFoundError when it does not exist', async () => {
            await expect(updateTable.execute('r1', 'nope', { number: 1, capacity: 4 }))
                .rejects.toThrow(TableNotFoundError)
        })
    })

    describe('DeleteTableUseCase', () => {
        it('should delete the table', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            await deleteTable.execute('r1', created.id)
            expect(await repo.findById(created.id)).toBeNull()
        })

        it('should throw TableNotFoundError when it does not exist or belongs to another restaurant', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            await expect(deleteTable.execute('r1', 'nope')).rejects.toThrow(TableNotFoundError)
            await expect(deleteTable.execute('r2', created.id)).rejects.toThrow(TableNotFoundError)
            expect(await repo.findById(created.id)).not.toBeNull()
        })
    })
})
