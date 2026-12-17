import { CreateTableUseCase } from '@table/application/CreateTableUseCase.js'
import { MockTableRepository } from '@table/application/mocks/MockTableRepository.js'
import { DuplicatedTableNumberError, InvalidTableCapacityError } from '@errors/DomainErrors.js'
import { describe, it, expect, beforeEach } from 'vitest'

describe('CreateTableUseCase', () => {
    let repo: MockTableRepository
    let useCase: CreateTableUseCase

    beforeEach(() => {
        repo = new MockTableRepository()
        useCase = new CreateTableUseCase(repo)
    })

    it('should create a free table and save it', async () => {
        const table = await useCase.execute({ restaurantId: 'r1', number: 1, description: 'Terraza', capacity: 4 })

        expect(table.id).toBeTruthy()
        expect(table.status).toBe('libre')
        expect(table.description).toBe('Terraza')
        const saved = await repo.findById(table.id)
        expect(saved?.number).toBe(1)
        expect(saved?.status).toBe('libre')
    })

    it('should create a table without description', async () => {
        const table = await useCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })
        expect(table.description).toBeNull()
    })

    it('should throw DuplicatedTableNumberError when the number exists in the same restaurant', async () => {
        await useCase.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
        await expect(useCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 }))
            .rejects.toThrow(DuplicatedTableNumberError)
    })

    it('should allow the same number in another restaurant', async () => {
        await useCase.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
        const other = await useCase.execute({ restaurantId: 'r2', number: 1, capacity: 4 })
        expect(other.restaurantId).toBe('r2')
    })

    it('should not save an invalid table', async () => {
        await expect(useCase.execute({ restaurantId: 'r1', number: 1, capacity: 0 }))
            .rejects.toThrow(InvalidTableCapacityError)
        expect(await repo.findByRestaurant('r1')).toHaveLength(0)
    })
})
