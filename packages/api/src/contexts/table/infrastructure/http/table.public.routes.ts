import { Router } from 'express'
import { tableController } from '@table/infrastructure/http/dependencies.js'
import { authenticate, authorize } from '@shared/infrastructure/http/middlewares.js'

const router = Router({ mergeParams: true })

router.get('/', tableController.listAvailable)
router.post('/:id/occupy', authenticate, authorize(['cliente']), tableController.occupy)

export default router
