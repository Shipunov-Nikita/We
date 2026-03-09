import { Router } from 'express';
import multer from 'multer';
import { authMiddleware } from '../../shared/middleware/auth.middleware';
import * as musicController from './music.controller';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['audio/mpeg', 'audio/mp4', 'audio/m4a', 'audio/wav', 'audio/ogg', 'audio/x-m4a'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Допустимые форматы: mp3, m4a, wav, ogg'));
    }
  },
});

router.use(authMiddleware);

router.post('/tracks', upload.single('file'), musicController.uploadTrack);
router.get('/tracks', musicController.getTracks);
router.delete('/tracks/:id', musicController.deleteTrack);
router.get('/tracks/:id/stream', musicController.getStreamUrl);

router.post('/sessions', musicController.createSession);
router.put('/sessions/:id', musicController.updateSession);

export default router;
