import { InvalidTableNumberError } from '@errors/DomainErrors.js'

export class TableNumber {
    private readonly value: number

    constructor(value: number) {
        if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
            throw new InvalidTableNumberError()
        }
        this.value = value
    }

    public getValue(): number {
        return this.value
    }
}
