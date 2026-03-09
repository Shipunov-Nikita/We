import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../shared/middleware/auth.middleware';
import * as musicService from './music.service';
import { uploadTrackSchema, createSessionSchema, updateSessionSchema } from './music.validation';
import { AppError } from '../auth/auth.service';

// POST /api/music/tracks — загрузить трек
export async function uploadTrack(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const file = req.file;
    if (!file) {
      throw new AppError('Файл не прикреплён', 400);
    }

    const parsed = uploadTrackSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.errors[0].message, 400);
    }

    const track = await musicService.uploadTrack(
      req.userId!,
      { buffer: file.buffer, originalname: file.originalname, mimetype: file.mimetype, size: file.size },
      parsed.data.title,
      parsed.data.artist
    );

    res.status(201).json({ success: true, data: { track } });
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ success: false, error: err.message });
    } else {
      next(err);
    }
  }
}

// GET /api/music/tracks — список треков пары
export async function getTracks(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const tracks = await musicService.getTracks(req.userId!);
    res.json({ success: true, data: { tracks } });
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ success: false, error: err.message });
    } else {
      next(err);
    }
  }
}

// DELETE /api/music/tracks/:id — удалить трек
export async function deleteTrack(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const trackId = Number(req.params.id);
    await musicService.deleteTrack(req.userId!, trackId);
    res.json({ success: true, message: 'Трек удалён' });
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ success: false, error: err.message });
    } else {
      next(err);
    }
  }
}

// GET /api/music/tracks/:id/stream — presigned URL
export async function getStreamUrl(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const trackId = Number(req.params.id);
    const url = await musicService.getStreamUrl(req.userId!, trackId);
    res.json({ success: true, data: { url } });
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ success: false, error: err.message });
    } else {
      next(err);
    }
  }
}

// POST /api/music/sessions — создать сессию
export async function createSession(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const parsed = createSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.errors[0].message, 400);
    }

    const session = await musicService.createSession(req.userId!, parsed.data.trackId);
    res.status(201).json({ success: true, data: { session } });
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ success: false, error: err.message });
    } else {
      next(err);
    }
  }
}

// PUT /api/music/sessions/:id — обновить сессию
export async function updateSession(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const sessionId = Number(req.params.id);
    const parsed = updateSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.errors[0].message, 400);
    }

    const session = await musicService.updateSession(
      req.userId!,
      sessionId,
      parsed.data.status,
      parsed.data.currentTime
    );

    res.json({ success: true, data: { session } });
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ success: false, error: err.message });
    } else {
      next(err);
    }
  }
}
