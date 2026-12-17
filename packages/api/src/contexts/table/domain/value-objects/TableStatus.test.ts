import { TableStatus } from '@table/domain/value-objects/TableStatus.js'
import { InvalidTableStatusError } from '@errors/DomainErrors.js'
import { describe, it, expect } from 'vitest'

describe('TableStatus Value Object', () => {
    it('should accept all valid statuses', () => {
        for (const s of ['libre', 'ocupada', 'reservada']) {
            expect(new TableStatus(s).getValue()).toBe(s)
        }
    })

    it('should normalize case and surrounding spaces', () => {
        expect(new TableStatus('  OCUPADA ').getValue()).toBe('ocupada')
    })

    it('should throw InvalidTableStatusError for an invalid status', () => {
        expect(() => new TableStatus('rota')).toThrow(InvalidTableStatusError)
    })

    it('should throw InvalidTableStatusError for an empty or non-string status', () => {
        expect(() => new TableStatus('')).toThrow(InvalidTableStatusError)
        expect(() => new TableStatus(undefined as any)).toThrow(InvalidTableStatusError)
    })
})
