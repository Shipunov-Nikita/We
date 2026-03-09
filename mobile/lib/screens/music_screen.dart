import 'dart:async';
import 'package:flutter/material.dart';
import 'package:material_design_icons_flutter/material_design_icons_flutter.dart';
import 'package:just_audio/just_audio.dart';
import 'package:file_picker/file_picker.dart';
import '../config/constants.dart';
import '../models/track.dart';
import '../services/music_service.dart';
import '../services/socket_service.dart';
import '../services/storage_service.dart';

// Музыкальный экран — плеер сверху, список треков снизу, загрузка, WebSocket синхронизация
class MusicScreen extends StatefulWidget {
  const MusicScreen({super.key});

  @override
  State<MusicScreen> createState() => _MusicScreenState();
}

class _MusicScreenState extends State<MusicScreen> {
  final AudioPlayer _player = AudioPlayer();
  final SocketService _socket = SocketService();

  List<Track> _tracks = [];
  bool _loading = true;
  bool _uploading = false;
  int? _playingId;
  Duration _currentPosition = Duration.zero;
  Duration _totalDuration = Duration.zero;
  bool _isPaused = false;
  bool _isRemoteAction = false;

  Timer? _syncTimer;

  Track? get _playingTrack =>
      _playingId != null ? _tracks.cast<Track?>().firstWhere((t) => t?.id == _playingId, orElse: () => null) : null;

  @override
  void initState() {
    super.initState();
    _loadTracks();
    _initSocket();
    _initPlayerListeners();
  }

  @override
  void dispose() {
    _syncTimer?.cancel();
    _player.dispose();
    _socket.disconnect();
    super.dispose();
  }

  void _initPlayerListeners() {
    _player.positionStream.listen((pos) {
      if (mounted) setState(() => _currentPosition = pos);
    });
    _player.durationStream.listen((dur) {
      if (mounted && dur != null) setState(() => _totalDuration = dur);
    });
    _player.playerStateStream.listen((state) {
      if (state.processingState == ProcessingState.completed) {
        if (mounted) {
          setState(() {
            _playingId = null;
            _isPaused = false;
          });
        }
        _stopSyncTimer();
      }
    });
  }

  Future<void> _initSocket() async {
    await _socket.connect();

    _socket.on('music:play', (data) async {
      _isRemoteAction = true;
      final trackId = data['trackId'] as int;
      final streamUrl = data['streamUrl'] as String;
      final currentTime = data['currentTime'] as int? ?? 0;

      await _player.setUrl(streamUrl);
      await _player.seek(Duration(seconds: currentTime));
      await _player.play();

      if (mounted) {
        setState(() {
          _playingId = trackId;
          _isPaused = false;
        });
      }
      _isRemoteAction = false;
    });

    _socket.on('music:pause', (data) async {
      _isRemoteAction = true;
      final currentTime = data['currentTime'] as int? ?? 0;
      await _player.pause();
      await _player.seek(Duration(seconds: currentTime));
      if (mounted) setState(() => _isPaused = true);
      _stopSyncTimer();
      _isRemoteAction = false;
    });

    _socket.on('music:resume', (data) async {
      _isRemoteAction = true;
      final currentTime = data['currentTime'] as int? ?? 0;
      await _player.seek(Duration(seconds: currentTime));
      await _player.play();
      if (mounted) setState(() => _isPaused = false);
      _isRemoteAction = false;
    });

    _socket.on('music:seek', (data) async {
      _isRemoteAction = true;
      final currentTime = data['currentTime'] as int? ?? 0;
      await _player.seek(Duration(seconds: currentTime));
      _isRemoteAction = false;
    });

    _socket.on('music:sync', (data) async {
      final remoteTime = data['currentTime'] as int? ?? 0;
      final localTime = _currentPosition.inSeconds;
      if ((localTime - remoteTime).abs() > 3) {
        await _player.seek(Duration(seconds: remoteTime));
      }
    });
  }

  Future<void> _loadTracks() async {
    setState(() => _loading = true);
    try {
      final res = await MusicService.getTracks();
      if (res['success'] == true && res['data'] != null) {
        final data = res['data'] as Map<String, dynamic>;
        final list = (data['tracks'] as List).map((j) => Track.fromJson(j as Map<String, dynamic>)).toList();
        if (mounted) setState(() => _tracks = list);
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  void _startSyncTimer() {
    _syncTimer?.cancel();
    _syncTimer = Timer.periodic(const Duration(seconds: 5), (_) {
      if (_player.playing) {
        _socket.emit('music:sync', {
          'currentTime': _currentPosition.inSeconds,
          'status': 'playing',
        });
      }
    });
  }

  void _stopSyncTimer() {
    _syncTimer?.cancel();
    _syncTimer = null;
  }

  // Локальное нажатие на трек
  Future<void> _handlePlay(Track track) async {
    if (_playingId == track.id) {
      if (_isPaused) {
        await _player.play();
        setState(() => _isPaused = false);
        _socket.emit('music:resume', {'currentTime': _currentPosition.inSeconds});
        _startSyncTimer();
      } else {
        final pos = _currentPosition.inSeconds;
        await _player.pause();
        setState(() => _isPaused = true);
        _socket.emit('music:pause', {'currentTime': pos});
        _stopSyncTimer();
      }
      return;
    }

    try {
      final res = await MusicService.getStreamUrl(track.id);
      if (res['success'] != true || res['data'] == null) return;

      final url = (res['data'] as Map<String, dynamic>)['url'] as String;
      await _player.setUrl(url);
      await _player.play();

      setState(() {
        _playingId = track.id;
        _isPaused = false;
        _currentPosition = Duration.zero;
      });

      _socket.emit('music:play', {
        'trackId': track.id,
        'title': track.title,
        'artist': track.artist,
        'streamUrl': url,
        'currentTime': 0,
      });
      _startSyncTimer();
    } catch (_) {}
  }

  // Загрузка файла
  Future<void> _handleUpload() async {
    final result = await FilePicker.platform.pickFiles(type: FileType.audio);
    if (result == null || result.files.isEmpty) return;

    final file = result.files.first;
    if (file.path == null) return;

    final fileName = file.name;
    final title = fileName.replaceAll(RegExp(r'\.[^.]+$'), '');

    setState(() => _uploading = true);
    try {
      final res = await MusicService.uploadTrack(file.path!, fileName, title, '');
      if (res['success'] == true) {
        await _loadTracks();
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(res['error'] as String? ?? 'Ошибка загрузки')),
          );
        }
      }
    } catch (_) {}
    if (mounted) setState(() => _uploading = false);
  }

  // Удаление трека
  Future<void> _handleDelete(int trackId) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Удалить трек?'),
        content: const Text('Это действие нельзя отменить'),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Отмена')),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: TextButton.styleFrom(foregroundColor: AppColors.error),
            child: const Text('Удалить'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      if (_playingId == trackId) {
        await _player.stop();
        setState(() {
          _playingId = null;
          _isPaused = false;
        });
        _stopSyncTimer();
      }
      await MusicService.deleteTrack(trackId);
      setState(() => _tracks.removeWhere((t) => t.id == trackId));
    }
  }

  String _formatTime(Duration d) {
    final m = d.inMinutes;
    final s = d.inSeconds % 60;
    return '$m:${s.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            // Шапка
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  IconButton(
                    icon: Icon(MdiIcons.arrowLeft, color: AppColors.text),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                  const Text(
                    'Музыка',
                    style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: AppColors.text),
                  ),
                  Row(
                    children: [
                      Container(
                        width: 8,
                        height: 8,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: _socket.connected ? AppColors.success : AppColors.error,
                        ),
                      ),
                      const SizedBox(width: 10),
                      _uploading
                          ? const SizedBox(
                              width: 26,
                              height: 26,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : IconButton(
                              icon: Icon(MdiIcons.plus, color: AppColors.primary, size: 26),
                              onPressed: _handleUpload,
                            ),
                    ],
                  ),
                ],
              ),
            ),

            // Плеер
            if (_playingTrack != null)
              Container(
                margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Row(
                  children: [
                    Icon(MdiIcons.musicCircle, size: 56, color: AppColors.primary),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _playingTrack!.title,
                            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: AppColors.text),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 1),
                          Text(
                            _playingTrack!.artist.isEmpty ? 'Неизвестный' : _playingTrack!.artist,
                            style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${_formatTime(_currentPosition)} / ${_formatTime(_totalDuration)}',
                            style: const TextStyle(fontSize: 11, color: AppColors.primary),
                          ),
                          const SizedBox(height: 6),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(2),
                            child: LinearProgressIndicator(
                              value: _totalDuration.inMilliseconds > 0
                                  ? _currentPosition.inMilliseconds / _totalDuration.inMilliseconds
                                  : 0,
                              backgroundColor: AppColors.border,
                              color: AppColors.primary,
                              minHeight: 3,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton(
                      icon: Icon(
                        _isPaused ? MdiIcons.playCircle : MdiIcons.pauseCircle,
                        size: 48,
                        color: AppColors.primary,
                      ),
                      onPressed: () {
                        if (_playingTrack != null) _handlePlay(_playingTrack!);
                      },
                    ),
                  ],
                ),
              ),

            // Статус партнёра
            if (_socket.connected)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Text(
                  _socket.partnerOnline ? 'Партнёр слушает вместе с тобой' : 'Партнёр офлайн',
                  style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                ),
              ),

            // Список треков
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _tracks.isEmpty
                      ? Center(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(MdiIcons.musicOff, size: 64, color: AppColors.border),
                              const SizedBox(height: 12),
                              const Text(
                                'Нет треков',
                                style: TextStyle(fontSize: 18, color: AppColors.textSecondary),
                              ),
                              const SizedBox(height: 20),
                              ElevatedButton.icon(
                                onPressed: _handleUpload,
                                icon: Icon(MdiIcons.upload, size: 20),
                                label: const Text('Загрузить музыку'),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppColors.primary,
                                  foregroundColor: Colors.white,
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                                ),
                              ),
                            ],
                          ),
                        )
                      : ListView.builder(
                          itemCount: _tracks.length,
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                          itemBuilder: (context, index) {
                            final track = _tracks[index];
                            final isActive = _playingId == track.id;

                            return Container(
                              decoration: BoxDecoration(
                                color: isActive ? AppColors.surface : null,
                                borderRadius: BorderRadius.circular(10),
                                border: isActive ? null : Border(bottom: BorderSide(color: AppColors.border)),
                              ),
                              child: ListTile(
                                leading: Icon(
                                  isActive && !_isPaused ? MdiIcons.equalizer : MdiIcons.musicNote,
                                  color: isActive ? AppColors.primary : AppColors.textSecondary,
                                  size: 24,
                                ),
                                title: Text(
                                  track.title,
                                  style: TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w500,
                                    color: isActive ? AppColors.primary : AppColors.text,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                                subtitle: Text(
                                  track.artist.isEmpty ? 'Неизвестный' : track.artist,
                                  style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                ),
                                trailing: IconButton(
                                  icon: Icon(MdiIcons.close, size: 18, color: AppColors.textSecondary),
                                  onPressed: () => _handleDelete(track.id),
                                ),
                                onTap: () => _handlePlay(track),
                              ),
                            );
                          },
                        ),
            ),
          ],
        ),
      ),
    );
  }
}
