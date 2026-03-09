import 'api_service.dart';

// Сервис музыки — загрузка треков, список, удаление, стриминг через S3 (MinIO)
class MusicService {
  static Future<Map<String, dynamic>> getTracks() async {
    return ApiService.get('/music/tracks');
  }

  static Future<Map<String, dynamic>> uploadTrack(
    String filePath,
    String fileName,
    String title,
    String artist,
  ) async {
    return ApiService.uploadFile(
      '/music/tracks',
      filePath,
      fileName,
      {'title': title, 'artist': artist},
    );
  }

  static Future<Map<String, dynamic>> deleteTrack(int trackId) async {
    return ApiService.delete('/music/tracks/$trackId');
  }

  // Получить presigned URL из MinIO S3 для стриминга
  static Future<Map<String, dynamic>> getStreamUrl(int trackId) async {
    return ApiService.get('/music/tracks/$trackId/stream');
  }

  static Future<Map<String, dynamic>> createSession(int trackId) async {
    return ApiService.post('/music/sessions', body: {'trackId': trackId});
  }

  static Future<Map<String, dynamic>> updateSession(
    int sessionId,
    String status,
    int currentTime,
  ) async {
    return ApiService.put(
      '/music/sessions/$sessionId',
      body: {'status': status, 'currentTime': currentTime},
    );
  }
}
