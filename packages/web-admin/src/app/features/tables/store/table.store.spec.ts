import { TestBed } from '@angular/core/testing'
import { of, Subject, throwError } from 'rxjs'
import { vi } from 'vitest'
import { TableStore } from './table.store'
import { TableService } from '../services/table.service'
import type { CreateTableDto, Table } from '../models/table.model'

const RESTAURANT_ID = 'rest-1'

const TABLE_1: Table = { id: 't-1', restaurantId: RESTAURANT_ID, number: 1, description: 'Terraza', capacity: 4, status: 'libre' }
const TABLE_2: Table = { id: 't-2', restaurantId: RESTAURANT_ID, number: 2, description: null, capacity: 2, status: 'ocupada' }

function setup() {
  const service = {
    getAll: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn()
  }
  TestBed.configureTestingModule({ providers: [{ provide: TableService, useValue: service }] })
  const store = TestBed.inject(TableStore)
  return { store, service }
}

describe('TableStore', () => {
  it('empieza vacío, sin cargar y sin error', () => {
    const { store } = setup()

    expect(store.tables()).toEqual([])
    expect(store.loading()).toBe(false)
    expect(store.error()).toBeNull()
  })

  describe('loadByRestaurant', () => {
    it('carga las mesas del restaurante', async () => {
      const { store, service } = setup()
      service.getAll.mockReturnValue(of([TABLE_1, TABLE_2]))

      await store.loadByRestaurant(RESTAURANT_ID)

      expect(service.getAll).toHaveBeenCalledWith(RESTAURANT_ID)
      expect(store.tables()).toEqual([TABLE_1, TABLE_2])
      expect(store.loading()).toBe(false)
      expect(store.error()).toBeNull()
    })

    it('marca loading mientras carga', async () => {
      const { store, service } = setup()
      const response$ = new Subject<Table[]>()
      service.getAll.mockReturnValue(response$)

      const promise = store.loadByRestaurant(RESTAURANT_ID)
      expect(store.loading()).toBe(true)

      response$.next([TABLE_1])
      response$.complete()
      await promise

      expect(store.loading()).toBe(false)
    })

    it('guarda un error si la carga falla', async () => {
      const { store, service } = setup()
      service.getAll.mockReturnValue(throwError(() => new Error('boom')))

      await store.loadByRestaurant(RESTAURANT_ID)

      expect(store.error()).toBe('No se pudieron cargar las mesas.')
      expect(store.loading()).toBe(false)
    })

    it('vacía la lista al cambiar de restaurante', async () => {
      const { store, service } = setup()
      service.getAll.mockReturnValueOnce(of([TABLE_1]))
      await store.loadByRestaurant(RESTAURANT_ID)

      service.getAll.mockReturnValueOnce(of([]))
      await store.loadByRestaurant('rest-2')

      expect(store.tables()).toEqual([])
    })
  })

  describe('create', () => {
    it('crea la mesa y la añade a la lista', async () => {
      const { store, service } = setup()
      service.getAll.mockReturnValue(of([TABLE_1]))
      await store.loadByRestaurant(RESTAURANT_ID)
      const dto: CreateTableDto = { number: 2, description: null, capacity: 2 }
      service.create.mockReturnValue(of(TABLE_2))

      await store.create(RESTAURANT_ID, dto)

      expect(service.create).toHaveBeenCalledWith(RESTAURANT_ID, dto)
      expect(store.tables()).toEqual([TABLE_1, TABLE_2])
    })

    it('propaga el error de la API y no modifica la lista', async () => {
      const { store, service } = setup()
      service.create.mockReturnValue(throwError(() => ({ status: 400, error: { message: 'duplicada' } })))

      await expect(store.create(RESTAURANT_ID, { number: 1, description: null, capacity: 4 }))
        .rejects.toMatchObject({ status: 400 })
      expect(store.tables()).toEqual([])
    })
  })

  describe('update', () => {
    it('edita la mesa y reemplaza la de la lista', async () => {
      const { store, service } = setup()
      service.getAll.mockReturnValue(of([TABLE_1, TABLE_2]))
      await store.loadByRestaurant(RESTAURANT_ID)
      const updated: Table = { ...TABLE_1, capacity: 6 }
      service.update.mockReturnValue(of(updated))

      await store.update(RESTAURANT_ID, 't-1', { number: 1, description: 'Terraza', capacity: 6 })

      expect(service.update).toHaveBeenCalledWith(RESTAURANT_ID, 't-1', { number: 1, description: 'Terraza', capacity: 6 })
      expect(store.tables()).toEqual([updated, TABLE_2])
    })
  })

  describe('delete', () => {
    it('borra la mesa y la quita de la lista', async () => {
      const { store, service } = setup()
      service.getAll.mockReturnValue(of([TABLE_1, TABLE_2]))
      await store.loadByRestaurant(RESTAURANT_ID)
      service.delete.mockReturnValue(of(undefined))

      await store.delete(RESTAURANT_ID, 't-1')

      expect(service.delete).toHaveBeenCalledWith(RESTAURANT_ID, 't-1')
      expect(store.tables()).toEqual([TABLE_2])
    })

    it('si la API falla mantiene la mesa en la lista', async () => {
      const { store, service } = setup()
      service.getAll.mockReturnValue(of([TABLE_1]))
      await store.loadByRestaurant(RESTAURANT_ID)
      service.delete.mockReturnValue(throwError(() => new Error('boom')))

      await expect(store.delete(RESTAURANT_ID, 't-1')).rejects.toThrow()
      expect(store.tables()).toEqual([TABLE_1])
    })
  })
})
