import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/constants.dart';
import 'storage_service.dart';

// Базовый API клиент с авторизацией
class ApiService {
  static Future<Map<String, String>> _authHeaders() async {
    final token = await StorageService.read('accessToken');
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  static Future<Map<String, dynamic>> get(String path) async {
    final response = await http.get(
      Uri.parse('$apiUrl$path'),
      headers: await _authHeaders(),
    );
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  static Future<Map<String, dynamic>> post(
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final response = await http.post(
      Uri.parse('$apiUrl$path'),
      headers: await _authHeaders(),
      body: body != null ? jsonEncode(body) : null,
    );
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  static Future<Map<String, dynamic>> put(
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final response = await http.put(
      Uri.parse('$apiUrl$path'),
      headers: await _authHeaders(),
      body: body != null ? jsonEncode(body) : null,
    );
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  static Future<Map<String, dynamic>> delete(String path) async {
    final response = await http.delete(
      Uri.parse('$apiUrl$path'),
      headers: await _authHeaders(),
    );
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  // Загрузка файла (multipart)
  static Future<Map<String, dynamic>> uploadFile(
    String path,
    String filePath,
    String fileName,
    Map<String, String> fields,
  ) async {
    final token = await StorageService.read('accessToken');
    final request = http.MultipartRequest('POST', Uri.parse('$apiUrl$path'));
    if (token != null) {
      request.headers['Authorization'] = 'Bearer $token';
    }
    request.fields.addAll(fields);
    request.files.add(await http.MultipartFile.fromPath('file', filePath, filename: fileName));

    final streamResponse = await request.send();
    final response = await http.Response.fromStream(streamResponse);
    return jsonDecode(response.body) as Map<String, dynamic>;
  }
}
