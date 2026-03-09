import { Router } from 'express';
import { authMiddleware } from '../../shared/middleware/auth.middleware';
import * as couplesController from './couples.controller';

const router = Router();

router.post('/invite', authMiddleware, couplesController.createInvite);
router.post('/accept', authMiddleware, couplesController.acceptInvite);
router.get('/me', authMiddleware, couplesController.getMyCouple);
router.delete('/me', authMiddleware, couplesController.breakCouple);

export default router;
