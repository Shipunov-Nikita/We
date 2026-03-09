import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/constants.dart';
import 'storage_service.dart';

// Сервис авторизации — login, register, logout, getMe, refresh
class AuthService {
  static Future<Map<String, dynamic>> login(String email, String password) async {
    final response = await http.post(
      Uri.parse('$apiUrl/auth/login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email, 'password': password}),
    );
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  static Future<Map<String, dynamic>> register(
    String email,
    String password,
    String name,
  ) async {
    final response = await http.post(
      Uri.parse('$apiUrl/auth/register'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email, 'password': password, 'name': name}),
    );
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  static Future<Map<String, dynamic>> getMe(String accessToken) async {
    final response = await http.get(
      Uri.parse('$apiUrl/auth/me'),
      headers: {'Authorization': 'Bearer $accessToken'},
    );
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  static Future<Map<String, dynamic>> refreshTokens(String refreshToken) async {
    final response = await http.post(
      Uri.parse('$apiUrl/auth/refresh'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'refreshToken': refreshToken}),
    );
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  static Future<void> logout(String refreshToken) async {
    await http.post(
      Uri.parse('$apiUrl/auth/logout'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'refreshToken': refreshToken}),
    );
  }

  // Сохранение токенов в secure storage
  static Future<void> saveTokens(String accessToken, String refreshToken) async {
    await StorageService.write('accessToken', accessToken);
    await StorageService.write('refreshToken', refreshToken);
  }

  // Очистка токенов
  static Future<void> clearTokens() async {
    await StorageService.delete('accessToken');
    await StorageService.delete('refreshToken');
  }
}
