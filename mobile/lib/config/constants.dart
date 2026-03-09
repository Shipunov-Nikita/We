import 'package:flutter/material.dart';

const String devHost = '192.168.0.105';

final String apiUrl = 'http://$devHost:3000/api';
final String wsUrl = 'http://$devHost:3000';

class AppColors {
  static const Color primary = Color(0xFFFF4D6D);
  static const Color background = Color(0xFFFFFFFF);
  static const Color surface = Color(0xFFF8F9FA);
  static const Color text = Color(0xFF1A1A2E);
  static const Color textSecondary = Color(0xFF6C757D);
  static const Color border = Color(0xFFDEE2E6);
  static const Color error = Color(0xFFDC3545);
  static const Color success = Color(0xFF28A745);
}
