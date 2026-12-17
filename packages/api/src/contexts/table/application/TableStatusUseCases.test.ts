import { CreateTableUseCase } from '@table/application/CreateTableUseCase.js'
import { ChangeTableStatusUseCase } from '@table/application/ChangeTableStatusUseCase.js'
import { ListAvailableTablesUseCase } from '@table/application/ListAvailableTablesUseCase.js'
import { OccupyTableUseCase } from '@table/application/OccupyTableUseCase.js'
import { MockTableRepository } from '@table/application/mocks/MockTableRepository.js'
import { InvalidPeopleCountError, InvalidTableStatusError, TableNotAvailableError, TableNotFoundError } from '@errors/DomainErrors.js'
import { describe, it, expect, beforeEach } from 'vitest'

describe('Table status use cases', () => {
    let repo: MockTableRepository
    let createTable: CreateTableUseCase
    let changeStatus: ChangeTableStatusUseCase
    let listAvailable: ListAvailableTablesUseCase
    let occupy: OccupyTableUseCase

    beforeEach(() => {
        repo = new MockTableRepository()
        createTable = new CreateTableUseCase(repo)
        changeStatus = new ChangeTableStatusUseCase(repo)
        listAvailable = new ListAvailableTablesUseCase(repo)
        occupy = new OccupyTableUseCase(repo)
    })

    describe('ChangeTableStatusUseCase', () => {
        it('should change and persist the status', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            const table = await changeStatus.execute('r1', created.id, 'reservada')

            expect(table.status).toBe('reservada')
            expect((await repo.findById(created.id))?.status).toBe('reservada')
        })

        it('should reject an invalid status without persisting', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            await expect(changeStatus.execute('r1', created.id, 'rota')).rejects.toThrow(InvalidTableStatusError)
            expect((await repo.findById(created.id))?.status).toBe('libre')
        })

        it('should throw TableNotFoundError when it does not exist', async () => {
            await expect(changeStatus.execute('r1', 'nope', 'libre')).rejects.toThrow(TableNotFoundError)
        })
    })

    describe('ListAvailableTablesUseCase', () => {
        it('should return only free tables with enough capacity', async () => {
            await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 2 })
            await createTable.execute({ restaurantId: 'r1', number: 2, capacity: 4 })
            const busy = await createTable.execute({ restaurantId: 'r1', number: 3, capacity: 6 })
            await createTable.execute({ restaurantId: 'r1', number: 4, capacity: 8 })
            await createTable.execute({ restaurantId: 'r2', number: 1, capacity: 10 })
            await changeStatus.execute('r1', busy.id, 'ocupada')

            const tables = await listAvailable.execute('r1', 4)
            expect(tables.map(t => t.number)).toEqual([2, 4])
        })

        it.each([0, -1, 1.5, NaN])('should reject %s people', async (people) => {
            await expect(listAvailable.execute('r1', people)).rejects.toThrow(InvalidPeopleCountError)
        })
    })

    describe('OccupyTableUseCase', () => {
        it('should occupy a free table and persist it', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            const table = await occupy.execute('r1', created.id)

            expect(table.status).toBe('ocupada')
            expect((await repo.findById(created.id))?.status).toBe('ocupada')
        })

        it('should throw TableNotAvailableError when it is no longer free', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            await occupy.execute('r1', created.id)
            await expect(occupy.execute('r1', created.id)).rejects.toThrow(TableNotAvailableError)
        })

        it('should throw TableNotAvailableError when saveIfStatus loses the race', async () => {
            const created = await createTable.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            const calls: Array<[string, string]> = []
            repo.saveIfStatus = async (table, expectedStatus) => {
                calls.push([table.id, expectedStatus])
                return false
            }

            await expect(occupy.execute('r1', created.id)).rejects.toThrow(TableNotAvailableError)
            expect(calls).toEqual([[created.id, 'libre']])
            expect((await repo.findById(created.id))?.status).toBe('libre')
        })

        it('should throw TableNotFoundError when it does not exist', async () => {
            await expect(occupy.execute('r1', 'nope')).rejects.toThrow(TableNotFoundError)
        })
    })
})
