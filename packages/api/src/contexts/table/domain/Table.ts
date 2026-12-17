import { TableNumber } from '@table/domain/value-objects/TableNumber.js'
import { Capacity } from '@table/domain/value-objects/Capacity.js'
import { TableStatus } from '@table/domain/value-objects/TableStatus.js'
import type { TableStatusType } from '@table/domain/value-objects/TableStatus.js'
import { TableNotAvailableError } from '@errors/DomainErrors.js'

export interface TableProps {
    id: string
    restaurantId: string
    number: number
    description?: string | null
    capacity: number
    status?: string
}

export interface TableDetails {
    number: number
    description?: string | null
    capacity: number
}

const normalizeDescription = (description?: string | null): string | null => {
    const trimmed = description?.trim()
    return trimmed ? trimmed : null
}

export class Table {
    private _id: string
    private _restaurantId: string
    private _number: TableNumber
    private _description: string | null
    private _capacity: Capacity
    private _status: TableStatus

    private constructor(props: {
        id: string
        restaurantId: string
        number: TableNumber
        description: string | null
        capacity: Capacity
        status: TableStatus
    }) {
        this._id = props.id
        this._restaurantId = props.restaurantId
        this._number = props.number
        this._description = props.description
        this._capacity = props.capacity
        this._status = props.status
    }

    public static create(props: TableProps): Table {
        return new Table({
            id: props.id,
            restaurantId: props.restaurantId,
            number: new TableNumber(props.number),
            description: normalizeDescription(props.description),
            capacity: new Capacity(props.capacity),
            status: new TableStatus(props.status ?? 'libre')
        })
    }

    public occupy(): void {
        if (this._status.getValue() !== 'libre') {
            throw new TableNotAvailableError()
        }
        this._status = new TableStatus('ocupada')
    }

    public changeStatus(status: string): void {
        this._status = new TableStatus(status)
    }

    public canSeat(people: number): boolean {
        return this._status.getValue() === 'libre' && this._capacity.getValue() >= people
    }

    public update(details: TableDetails): void {
        const number = new TableNumber(details.number)
        const capacity = new Capacity(details.capacity)
        this._number = number
        this._capacity = capacity
        this._description = normalizeDescription(details.description)
    }

    get id(): string { return this._id }
    get restaurantId(): string { return this._restaurantId }
    get number(): number { return this._number.getValue() }
    get description(): string | null { return this._description }
    get capacity(): number { return this._capacity.getValue() }
    get status(): TableStatusType { return this._status.getValue() }
}
