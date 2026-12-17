import { Router } from 'express'
import { tableController } from '@table/infrastructure/http/dependencies.js'
import { authenticate, authorize } from '@shared/infrastructure/http/middlewares.js'

const router = Router({ mergeParams: true })

router.post('/', authenticate, authorize(['admin', 'manager']), tableController.createTable)
router.get('/', authenticate, authorize(['admin', 'manager', 'camarero', 'cocinero']), tableController.listTables)
router.get('/:id', authenticate, authorize(['admin', 'manager', 'camarero', 'cocinero']), tableController.getTable)
router.put('/:id', authenticate, authorize(['admin', 'manager']), tableController.updateTable)
router.delete('/:id', authenticate, authorize(['admin', 'manager']), tableController.deleteTable)
router.patch('/:id/status', authenticate, authorize(['admin', 'manager', 'camarero']), tableController.changeStatus)

export default router
