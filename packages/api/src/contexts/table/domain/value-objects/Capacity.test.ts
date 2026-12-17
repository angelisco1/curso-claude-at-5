import { Capacity } from '@table/domain/value-objects/Capacity.js'
import { InvalidTableCapacityError } from '@errors/DomainErrors.js'
import { describe, it, expect } from 'vitest'

describe('Capacity Value Object', () => {
    it('should accept integers greater than or equal to 1', () => {
        expect(new Capacity(1).getValue()).toBe(1)
        expect(new Capacity(8).getValue()).toBe(8)
    })

    it.each([0, -2, 2.5, NaN, Infinity, '4', 'abc', null, undefined])(
        'should throw InvalidTableCapacityError for %s',
        (value) => {
            expect(() => new Capacity(value as any)).toThrow(InvalidTableCapacityError)
        }
    )
})
