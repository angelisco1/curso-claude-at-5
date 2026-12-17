import { TableNumber } from '@table/domain/value-objects/TableNumber.js'
import { InvalidTableNumberError } from '@errors/DomainErrors.js'
import { describe, it, expect } from 'vitest'

describe('TableNumber Value Object', () => {
    it('should accept integers greater than or equal to 1', () => {
        expect(new TableNumber(1).getValue()).toBe(1)
        expect(new TableNumber(25).getValue()).toBe(25)
    })

    it.each([0, -1, 1.5, NaN, Infinity, '3', 'abc', null, undefined])(
        'should throw InvalidTableNumberError for %s',
        (value) => {
            expect(() => new TableNumber(value as any)).toThrow(InvalidTableNumberError)
        }
    )
})
