import { dbConfig } from '@config/database.js'
import { SqliteTableRepository } from '@table/infrastructure/SqliteTableRepository.js'
import { CreateTableUseCase } from '@table/application/CreateTableUseCase.js'
import { GetTableUseCase } from '@table/application/GetTableUseCase.js'
import { ListTablesUseCase } from '@table/application/ListTablesUseCase.js'
import { UpdateTableUseCase } from '@table/application/UpdateTableUseCase.js'
import { DeleteTableUseCase } from '@table/application/DeleteTableUseCase.js'
import { ChangeTableStatusUseCase } from '@table/application/ChangeTableStatusUseCase.js'
import { ListAvailableTablesUseCase } from '@table/application/ListAvailableTablesUseCase.js'
import { OccupyTableUseCase } from '@table/application/OccupyTableUseCase.js'
import { TableController } from '@table/infrastructure/http/TableController.js'

const tableRepository = new SqliteTableRepository(dbConfig)

export const tableController = new TableController(
    new CreateTableUseCase(tableRepository),
    new GetTableUseCase(tableRepository),
    new ListTablesUseCase(tableRepository),
    new UpdateTableUseCase(tableRepository),
    new DeleteTableUseCase(tableRepository),
    new ChangeTableStatusUseCase(tableRepository),
    new ListAvailableTablesUseCase(tableRepository),
    new OccupyTableUseCase(tableRepository)
)
