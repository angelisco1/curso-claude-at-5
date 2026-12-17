import type { Request, Response, NextFunction } from 'express'
import type { Table } from '@table/domain/Table.js'
import type { CreateTableUseCase } from '@table/application/CreateTableUseCase.js'
import type { GetTableUseCase } from '@table/application/GetTableUseCase.js'
import type { ListTablesUseCase } from '@table/application/ListTablesUseCase.js'
import type { UpdateTableUseCase } from '@table/application/UpdateTableUseCase.js'
import type { DeleteTableUseCase } from '@table/application/DeleteTableUseCase.js'
import type { ChangeTableStatusUseCase } from '@table/application/ChangeTableStatusUseCase.js'
import type { ListAvailableTablesUseCase } from '@table/application/ListAvailableTablesUseCase.js'
import type { OccupyTableUseCase } from '@table/application/OccupyTableUseCase.js'

const toResponse = (table: Table) => ({
    id: table.id,
    restaurantId: table.restaurantId,
    number: table.number,
    description: table.description,
    capacity: table.capacity,
    status: table.status
})

export class TableController {
    constructor(
        private createTableUseCase: CreateTableUseCase,
        private getTableUseCase: GetTableUseCase,
        private listTablesUseCase: ListTablesUseCase,
        private updateTableUseCase: UpdateTableUseCase,
        private deleteTableUseCase: DeleteTableUseCase,
        private changeTableStatusUseCase: ChangeTableStatusUseCase,
        private listAvailableTablesUseCase: ListAvailableTablesUseCase,
        private occupyTableUseCase: OccupyTableUseCase
    ) {}

    createTable = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { number, description, capacity } = req.body ?? {}
            const table = await this.createTableUseCase.execute({
                restaurantId: req.params['restaurantId'] as string,
                number,
                description: description ?? null,
                capacity
            })
            res.status(201).json(toResponse(table))
        } catch (error) {
            next(error)
        }
    }

    listTables = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const tables = await this.listTablesUseCase.execute(req.params['restaurantId'] as string)
            res.status(200).json(tables.map(toResponse))
        } catch (error) {
            next(error)
        }
    }

    getTable = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.getTableUseCase.execute(
                req.params['restaurantId'] as string,
                req.params['id'] as string
            )
            res.status(200).json(toResponse(table))
        } catch (error) {
            next(error)
        }
    }

    updateTable = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { number, description, capacity } = req.body ?? {}
            const table = await this.updateTableUseCase.execute(
                req.params['restaurantId'] as string,
                req.params['id'] as string,
                { number, description: description ?? null, capacity }
            )
            res.status(200).json(toResponse(table))
        } catch (error) {
            next(error)
        }
    }

    deleteTable = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            await this.deleteTableUseCase.execute(
                req.params['restaurantId'] as string,
                req.params['id'] as string
            )
            res.status(204).send()
        } catch (error) {
            next(error)
        }
    }

    changeStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.changeTableStatusUseCase.execute(
                req.params['restaurantId'] as string,
                req.params['id'] as string,
                req.body?.status
            )
            res.status(200).json(toResponse(table))
        } catch (error) {
            next(error)
        }
    }

    listAvailable = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const raw = req.query['people']
            const people = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN
            const tables = await this.listAvailableTablesUseCase.execute(req.params['restaurantId'] as string, people)
            res.status(200).json(tables.map(toResponse))
        } catch (error) {
            next(error)
        }
    }

    occupy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.occupyTableUseCase.execute(
                req.params['restaurantId'] as string,
                req.params['id'] as string
            )
            res.status(200).json(toResponse(table))
        } catch (error) {
            next(error)
        }
    }
}
