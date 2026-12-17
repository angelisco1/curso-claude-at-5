import { SqliteTableRepository } from '@table/infrastructure/SqliteTableRepository.js'
import { Database } from '@config/database.js'
import { Table } from '@table/domain/Table.js'
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'

const makeTable = (id: string, restaurantId: string, number: number, capacity: number, status = 'libre', description: string | null = null) =>
    Table.create({ id, restaurantId, number, capacity, status, description })

describe('SqliteTableRepository (Integration)', () => {
    let db: Database
    let repo: SqliteTableRepository

    beforeAll(async () => {
        process.env.NODE_ENV = 'test'
        db = new Database()
        await db.initialize()
        repo = new SqliteTableRepository(db)

        for (const id of ['r1', 'r2']) {
            await db.run(
                'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [id, `Restaurante ${id}`, 'Calle Mayor 10', `${id}@resttek.com`, '+34 612345678', 'Carlos', 'García', new Date().toISOString(), new Date().toISOString()]
            )
        }
    })

    beforeEach(async () => {
        await db.run('DELETE FROM tables')
    })

    afterAll(async () => {
        await db.close()
    })

    it('should save and find a table by id', async () => {
        await repo.save(makeTable('t1', 'r1', 1, 4, 'libre', 'Terraza'))

        const found = await repo.findById('t1')
        expect(found).not.toBeNull()
        expect(found?.restaurantId).toBe('r1')
        expect(found?.number).toBe(1)
        expect(found?.capacity).toBe(4)
        expect(found?.description).toBe('Terraza')
        expect(found?.status).toBe('libre')
    })

    it('should return null for a non-existent table', async () => {
        expect(await repo.findById('nope')).toBeNull()
    })

    it('should update an existing table on save', async () => {
        await repo.save(makeTable('t1', 'r1', 1, 4))
        await repo.save(makeTable('t1', 'r1', 2, 6, 'reservada', 'Ventana'))

        const found = await repo.findById('t1')
        expect(found?.number).toBe(2)
        expect(found?.capacity).toBe(6)
        expect(found?.status).toBe('reservada')
        expect(found?.description).toBe('Ventana')
    })

    it('should find the tables of a restaurant ordered by number', async () => {
        await repo.save(makeTable('t2', 'r1', 2, 4))
        await repo.save(makeTable('t1', 'r1', 1, 2))
        await repo.save(makeTable('t3', 'r2', 1, 2))

        const tables = await repo.findByRestaurant('r1')
        expect(tables.map(t => t.id)).toEqual(['t1', 't2'])
    })

    it('should find a table by restaurant and number', async () => {
        await repo.save(makeTable('t1', 'r1', 1, 4))
        await repo.save(makeTable('t2', 'r2', 1, 4))

        expect((await repo.findByRestaurantAndNumber('r2', 1))?.id).toBe('t2')
        expect(await repo.findByRestaurantAndNumber('r1', 9)).toBeNull()
    })

    it('should find only free tables with enough capacity', async () => {
        await repo.save(makeTable('t1', 'r1', 1, 2))
        await repo.save(makeTable('t2', 'r1', 2, 4))
        await repo.save(makeTable('t3', 'r1', 3, 6, 'ocupada'))
        await repo.save(makeTable('t4', 'r1', 4, 8, 'reservada'))
        await repo.save(makeTable('t5', 'r1', 5, 10))
        await repo.save(makeTable('t6', 'r2', 1, 10))

        const tables = await repo.findAvailable('r1', 4)
        expect(tables.map(t => t.id)).toEqual(['t2', 't5'])
    })

    it('should enforce UNIQUE(restaurant_id, number)', async () => {
        await repo.save(makeTable('t1', 'r1', 1, 4))
        await expect(repo.save(makeTable('t2', 'r1', 1, 2))).rejects.toThrow(/UNIQUE/)
        await expect(repo.save(makeTable('t3', 'r2', 1, 2))).resolves.toBeUndefined()
    })

    it('should delete a table', async () => {
        await repo.save(makeTable('t1', 'r1', 1, 4))
        await repo.delete('t1')
        expect(await repo.findById('t1')).toBeNull()
    })

    describe('saveIfStatus', () => {
        it('should save when the stored status matches the expected one', async () => {
            await repo.save(makeTable('t1', 'r1', 1, 4))

            const occupied = makeTable('t1', 'r1', 1, 4, 'ocupada')
            expect(await repo.saveIfStatus(occupied, 'libre')).toBe(true)
            expect((await repo.findById('t1'))?.status).toBe('ocupada')
        })

        it('should not save when the stored status differs', async () => {
            await repo.save(makeTable('t1', 'r1', 1, 4, 'ocupada'))

            const attempt = makeTable('t1', 'r1', 1, 4, 'ocupada')
            expect(await repo.saveIfStatus(attempt, 'libre')).toBe(false)
        })

        it('should only let one of two concurrent occupations win', async () => {
            await repo.save(makeTable('t1', 'r1', 1, 4))

            const results = await Promise.all([
                repo.saveIfStatus(makeTable('t1', 'r1', 1, 4, 'ocupada'), 'libre'),
                repo.saveIfStatus(makeTable('t1', 'r1', 1, 4, 'ocupada'), 'libre')
            ])
            expect(results.filter(Boolean)).toHaveLength(1)
        })

        it('should return false when the table does not exist', async () => {
            expect(await repo.saveIfStatus(makeTable('nope', 'r1', 1, 4, 'ocupada'), 'libre')).toBe(false)
        })
    })
})
