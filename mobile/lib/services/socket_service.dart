import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;
import '../config/constants.dart';
import 'storage_service.dart';

// Socket.IO сервис для реалтайм-функций (музыка, статус партнёра)
class SocketService extends ChangeNotifier {
  io.Socket? _socket;
  bool _connected = false;
  bool _partnerOnline = false;

  bool get connected => _connected;
  bool get partnerOnline => _partnerOnline;

  final Map<String, List<Function(dynamic)>> _listeners = {};

  Future<void> connect() async {
    final token = await StorageService.read('accessToken');
    if (token == null) return;

    _socket = io.io(wsUrl, <String, dynamic>{
      'transports': ['websocket'],
      'autoConnect': true,
      'auth': {'token': token},
    });

    _socket!.onConnect((_) {
      _connected = true;
      notifyListeners();
    });

    _socket!.onDisconnect((_) {
      _connected = false;
      notifyListeners();
    });

    _socket!.on('partner:online', (_) {
      _partnerOnline = true;
      notifyListeners();
    });

    _socket!.on('partner:offline', (_) {
      _partnerOnline = false;
      notifyListeners();
    });
  }

  void emit(String event, dynamic data) {
    _socket?.emit(event, data);
  }

  // Подписка на событие
  void on(String event, Function(dynamic) handler) {
    _listeners.putIfAbsent(event, () => []);
    _listeners[event]!.add(handler);
    _socket?.on(event, handler);
  }

  // Отписка от события
  void off(String event, Function(dynamic) handler) {
    _socket?.off(event, handler);
    _listeners[event]?.remove(handler);
  }

  void disconnect() {
    _socket?.disconnect();
    _socket?.dispose();
    _socket = null;
    _connected = false;
    _partnerOnline = false;
  }

  @override
  void dispose() {
    disconnect();
    super.dispose();
  }
}
