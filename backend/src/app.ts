import express from 'express';
import cors from 'cors';
import { errorMiddleware } from './shared/middleware/error.middleware';
import authRoutes from './modules/auth/auth.routes';
import musicRoutes from './modules/music/music.routes';
import couplesRoutes from './modules/couples/couples.routes';

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
 
app.get('/health', (_req, res) => {
  res.json({ success: true, message: 'We API запущен', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/music', musicRoutes);
app.use('/api/couples', couplesRoutes);

app.use(errorMiddleware);

export default app;
