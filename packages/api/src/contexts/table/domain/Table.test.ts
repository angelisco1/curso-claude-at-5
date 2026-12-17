import { Table } from '@table/domain/Table.js'
import { InvalidTableCapacityError, InvalidTableNumberError, InvalidTableStatusError, TableNotAvailableError } from '@errors/DomainErrors.js'
import { describe, it, expect } from 'vitest'

const baseProps = { id: 't1', restaurantId: 'r1', number: 1, capacity: 4 }

describe('Table Entity', () => {
    describe('create', () => {
        it('should create a table with status libre and no description by default', () => {
            const table = Table.create(baseProps)
            expect(table.id).toBe('t1')
            expect(table.restaurantId).toBe('r1')
            expect(table.number).toBe(1)
            expect(table.capacity).toBe(4)
            expect(table.description).toBeNull()
            expect(table.status).toBe('libre')
        })

        it('should keep the description trimmed and turn blank descriptions into null', () => {
            expect(Table.create({ ...baseProps, description: '  Terraza  ' }).description).toBe('Terraza')
            expect(Table.create({ ...baseProps, description: '   ' }).description).toBeNull()
        })

        it('should rehydrate a table with an explicit status', () => {
            expect(Table.create({ ...baseProps, status: 'reservada' }).status).toBe('reservada')
        })

        it('should validate number, capacity and status', () => {
            expect(() => Table.create({ ...baseProps, number: 0 })).toThrow(InvalidTableNumberError)
            expect(() => Table.create({ ...baseProps, capacity: 1.5 })).toThrow(InvalidTableCapacityError)
            expect(() => Table.create({ ...baseProps, status: 'rota' })).toThrow(InvalidTableStatusError)
        })
    })

    describe('occupy', () => {
        it('should occupy a free table', () => {
            const table = Table.create(baseProps)
            table.occupy()
            expect(table.status).toBe('ocupada')
        })

        it.each(['ocupada', 'reservada'])('should throw TableNotAvailableError when the table is %s', (status) => {
            const table = Table.create({ ...baseProps, status })
            expect(() => table.occupy()).toThrow(TableNotAvailableError)
            expect(table.status).toBe(status)
        })
    })

    describe('changeStatus', () => {
        it('should change to any valid status', () => {
            const table = Table.create(baseProps)
            table.changeStatus('reservada')
            expect(table.status).toBe('reservada')
            table.changeStatus('LIBRE')
            expect(table.status).toBe('libre')
        })

        it('should reject an invalid status and keep the current one', () => {
            const table = Table.create(baseProps)
            expect(() => table.changeStatus('rota')).toThrow(InvalidTableStatusError)
            expect(table.status).toBe('libre')
        })
    })

    describe('canSeat', () => {
        it('should be true only when the table is free and has enough capacity', () => {
            const table = Table.create(baseProps)
            expect(table.canSeat(4)).toBe(true)
            expect(table.canSeat(2)).toBe(true)
            expect(table.canSeat(5)).toBe(false)
            table.changeStatus('ocupada')
            expect(table.canSeat(2)).toBe(false)
        })
    })

    describe('update', () => {
        it('should update number, description and capacity but keep the status', () => {
            const table = Table.create({ ...baseProps, status: 'ocupada' })
            table.update({ number: 7, description: 'Ventana', capacity: 6 })
            expect(table.number).toBe(7)
            expect(table.description).toBe('Ventana')
            expect(table.capacity).toBe(6)
            expect(table.status).toBe('ocupada')
        })

        it('should clear the description when it is omitted', () => {
            const table = Table.create({ ...baseProps, description: 'Ventana' })
            table.update({ number: 1, capacity: 4 })
            expect(table.description).toBeNull()
        })

        it('should validate and leave the table untouched on error', () => {
            const table = Table.create(baseProps)
            expect(() => table.update({ number: 0, capacity: 2 })).toThrow(InvalidTableNumberError)
            expect(() => table.update({ number: 2, capacity: 0 })).toThrow(InvalidTableCapacityError)
            expect(table.number).toBe(1)
            expect(table.capacity).toBe(4)
        })
    })
})
