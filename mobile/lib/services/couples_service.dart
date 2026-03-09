import 'api_service.dart';

// Сервис управления парой — создание инвайта, принятие, просмотр, разрыв
class CouplesService {
  static Future<Map<String, dynamic>> createInvite() async {
    return ApiService.post('/couples/invite');
  }

  static Future<Map<String, dynamic>> acceptInvite(String inviteCode) async {
    return ApiService.post('/couples/accept', body: {'inviteCode': inviteCode});
  }

  static Future<Map<String, dynamic>> getMyCouple() async {
    return ApiService.get('/couples/me');
  }

  static Future<Map<String, dynamic>> breakCouple() async {
    return ApiService.delete('/couples/me');
  }
}
