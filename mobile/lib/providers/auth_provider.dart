import 'package:flutter/foundation.dart';
import '../models/user.dart';
import '../services/auth_service.dart';
import '../services/storage_service.dart';

// Провайдер авторизации — хранит user, isLoading, методы login/register/logout
class AuthProvider extends ChangeNotifier {
  User? _user;
  bool _isLoading = true;

  User? get user => _user;
  bool get isLoading => _isLoading;
  bool get isAuthenticated => _user != null;

  // Автологин при запуске приложения
  Future<void> tryAutoLogin() async {
    _isLoading = true;
    notifyListeners();

    try {
      final accessToken = await StorageService.read('accessToken');
      if (accessToken == null) {
        _isLoading = false;
        notifyListeners();
        return;
      }

      final res = await AuthService.getMe(accessToken);
      if (res['success'] == true && res['data'] != null) {
        _user = User.fromJson(res['data'] as Map<String, dynamic>);
      } else {
        final refreshToken = await StorageService.read('refreshToken');
        if (refreshToken != null) {
          final refreshRes = await AuthService.refreshTokens(refreshToken);
          if (refreshRes['success'] == true && refreshRes['data'] != null) {
            final data = refreshRes['data'] as Map<String, dynamic>;
            await AuthService.saveTokens(
              data['accessToken'] as String,
              data['refreshToken'] as String,
            );
            final meRes = await AuthService.getMe(data['accessToken'] as String);
            if (meRes['success'] == true && meRes['data'] != null) {
              _user = User.fromJson(meRes['data'] as Map<String, dynamic>);
            }
          }
        }
      }
    } catch (_) {
      // Нет сети — остаёмся неавторизованными
    }

    _isLoading = false;
    notifyListeners();
  }

  // Логин
  Future<String?> login(String email, String password) async {
    final res = await AuthService.login(email, password);
    if (res['success'] == true && res['data'] != null) {
      final data = res['data'] as Map<String, dynamic>;
      await AuthService.saveTokens(
        data['accessToken'] as String,
        data['refreshToken'] as String,
      );
      _user = User.fromJson(data['user'] as Map<String, dynamic>);
      notifyListeners();
      return null;
    }
    return (res['error'] as String?) ?? 'Ошибка входа';
  }

  // Регистрация
  Future<String?> register(String email, String password, String name) async {
    final res = await AuthService.register(email, password, name);
    if (res['success'] == true && res['data'] != null) {
      final data = res['data'] as Map<String, dynamic>;
      await AuthService.saveTokens(
        data['accessToken'] as String,
        data['refreshToken'] as String,
      );
      _user = User.fromJson(data['user'] as Map<String, dynamic>);
      notifyListeners();
      return null;
    }
    return (res['error'] as String?) ?? 'Ошибка регистрации';
  }

  // Выход
  Future<void> logout() async {
    final refreshToken = await StorageService.read('refreshToken');
    if (refreshToken != null) {
      try {
        await AuthService.logout(refreshToken);
      } catch (_) {}
    }
    await AuthService.clearTokens();
    _user = null;
    notifyListeners();
  }
}
