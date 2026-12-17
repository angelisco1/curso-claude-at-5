export type TableStatus = 'libre' | 'ocupada' | 'reservada'

export interface Table {
  id: string
  restaurantId: string
  number: number
  description: string | null
  capacity: number
  status: TableStatus
}

export interface CreateTableDto {
  number: number
  description: string | null
  capacity: number
}
