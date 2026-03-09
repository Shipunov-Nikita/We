import { Router } from 'express';
import * as authController from './auth.controller';

const router = Router();

router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/me', authController.me);
router.post('/refresh', authController.refreshTokens);
router.post('/logout', authController.logout);

export default router;
