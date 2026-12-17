import { InvalidTableStatusError } from '@errors/DomainErrors.js'

export type TableStatusType = 'libre' | 'ocupada' | 'reservada'

const VALID_STATUSES = ['libre', 'ocupada', 'reservada']

export class TableStatus {
    private readonly value: TableStatusType

    constructor(value: string) {
        if (!value || typeof value !== 'string') {
            throw new InvalidTableStatusError('Table status must be provided')
        }

        const normalizedValue = value.trim().toLowerCase()
        if (!VALID_STATUSES.includes(normalizedValue)) {
            throw new InvalidTableStatusError(`Invalid table status: ${value}. Must be one of: ${VALID_STATUSES.join(', ')}`)
        }
        this.value = normalizedValue as TableStatusType
    }

    public getValue(): TableStatusType {
        return this.value
    }
}
