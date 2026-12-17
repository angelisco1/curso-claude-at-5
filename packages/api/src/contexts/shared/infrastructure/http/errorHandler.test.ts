import { errorHandler } from '@shared/infrastructure/http/errorHandler.js'
import { DuplicatedTableNumberError, TableNotAvailableError, TableNotFoundError } from '@errors/DomainErrors.js'
import { describe, it, expect, vi } from 'vitest'

const handle = (err: unknown) => {
    const res: any = {}
    res.status = vi.fn().mockReturnValue(res)
    res.json = vi.fn().mockReturnValue(res)
    errorHandler(err, {} as any, res, vi.fn())
    return res
}

describe('errorHandler', () => {
    it('should respond 404 for TableNotFoundError', () => {
        const res = handle(new TableNotFoundError())
        expect(res.status).toHaveBeenCalledWith(404)
        expect(res.json).toHaveBeenCalledWith({ error: 'TableNotFoundError', message: 'Table not found' })
    })

    it.each([new DuplicatedTableNumberError(), new TableNotAvailableError()])(
        'should respond 400 for $name',
        (err) => {
            expect(handle(err).status).toHaveBeenCalledWith(400)
        }
    )

    it('should respond 500 for unknown errors', () => {
        expect(handle(new Error('boom')).status).toHaveBeenCalledWith(500)
    })
})
