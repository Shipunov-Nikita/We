import 'package:flutter/material.dart';
import 'package:material_design_icons_flutter/material_design_icons_flutter.dart';
import 'package:share_plus/share_plus.dart';
import '../config/constants.dart';
import '../services/couples_service.dart';

// Экран управления парой — создание инвайта, ввод кода, просмотр партнёра, разрыв
class CoupleScreen extends StatefulWidget {
  const CoupleScreen({super.key});

  @override
  State<CoupleScreen> createState() => _CoupleScreenState();
}

class _CoupleScreenState extends State<CoupleScreen> {
  bool _loading = true;
  Map<String, dynamic>? _couple;
  Map<String, dynamic>? _partner;
  String _myCode = '';
  String _inputCode = '';
  String? _error;

  final _codeController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _checkCouple();
  }

  @override
  void dispose() {
    _codeController.dispose();
    super.dispose();
  }

  Future<void> _checkCouple() async {
    setState(() => _loading = true);
    try {
      final res = await CouplesService.getMyCouple();
      if (res['success'] == true && res['data'] != null) {
        final data = res['data'] as Map<String, dynamic>;
        setState(() {
          _couple = data['couple'] as Map<String, dynamic>?;
          _partner = data['partner'] as Map<String, dynamic>?;
        });
      }
    } catch (_) {}
    setState(() => _loading = false);
  }

  Future<void> _createInvite() async {
    setState(() => _error = null);
    try {
      final res = await CouplesService.createInvite();
      if (res['success'] == true && res['data'] != null) {
        final data = res['data'] as Map<String, dynamic>;
        setState(() => _myCode = data['inviteCode'] as String);
      } else {
        setState(() => _error = (res['error'] as String?) ?? 'Ошибка создания приглашения');
      }
    } catch (_) {
      setState(() => _error = 'Ошибка сети');
    }
  }

  Future<void> _acceptInvite() async {
    setState(() => _error = null);
    final code = _codeController.text.trim().toUpperCase();
    if (code.isEmpty) {
      setState(() => _error = 'Введи код приглашения');
      return;
    }
    try {
      final res = await CouplesService.acceptInvite(code);
      if (res['success'] == true) {
        await _checkCouple();
      } else {
        setState(() => _error = (res['error'] as String?) ?? 'Неверный код');
      }
    } catch (_) {
      setState(() => _error = 'Ошибка сети');
    }
  }

  Future<void> _shareCode() async {
    await SharePlus.instance.share(
      ShareParams(text: 'Присоединяйся ко мне в We! Мой код: $_myCode'),
    );
  }

  Future<void> _breakCouple() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Разорвать пару?'),
        content: const Text('Это действие нельзя отменить'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Отмена'),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: TextButton.styleFrom(foregroundColor: AppColors.error),
            child: const Text('Разорвать'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      await CouplesService.breakCouple();
      setState(() {
        _couple = null;
        _partner = null;
        _myCode = '';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return Scaffold(
        body: const Center(child: CircularProgressIndicator()),
      );
    }

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(
                children: [
                  IconButton(
                    icon: Icon(MdiIcons.arrowLeft, color: AppColors.text),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
            ),
            Expanded(
              child: _couple != null && _partner != null
                  ? _buildCoupleView()
                  : _buildInviteView(),
            ),
          ],
        ),
      ),
    );
  }

  // Есть пара — показываем партнёра
  Widget _buildCoupleView() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(MdiIcons.heartMultiple, size: 80, color: AppColors.primary),
            const SizedBox(height: 12),
            const Text(
              'Вы вместе!',
              style: TextStyle(fontSize: 26, fontWeight: FontWeight.w700, color: AppColors.text),
            ),
            const SizedBox(height: 24),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                children: [
                  Icon(MdiIcons.accountHeart, size: 48, color: AppColors.primary),
                  const SizedBox(height: 8),
                  Text(
                    _partner!['name'] as String? ?? '',
                    style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w700, color: AppColors.text),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    _partner!['email'] as String? ?? '',
                    style: const TextStyle(fontSize: 14, color: AppColors.textSecondary),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 32),
            TextButton(
              onPressed: _breakCouple,
              child: const Text(
                'Разорвать пару',
                style: TextStyle(color: AppColors.error, fontSize: 14),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // Нет пары — инвайт
  Widget _buildInviteView() {
    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 24),
      child: Column(
        children: [
          Icon(MdiIcons.accountPlus, size: 64, color: AppColors.primary),
          const SizedBox(height: 12),
          const Text(
            'Создай пару',
            style: TextStyle(fontSize: 26, fontWeight: FontWeight.w700, color: AppColors.text),
          ),
          const SizedBox(height: 6),
          const Text(
            'Пригласи партнёра или введи его код',
            style: TextStyle(fontSize: 15, color: AppColors.textSecondary),
            textAlign: TextAlign.center,
          ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!, style: const TextStyle(color: AppColors.error, fontSize: 14)),
          ],
          const SizedBox(height: 24),
          if (_myCode.isNotEmpty) ...[
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                children: [
                  const Text(
                    'Твой код приглашения:',
                    style: TextStyle(fontSize: 14, color: AppColors.textSecondary),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    _myCode,
                    style: const TextStyle(
                      fontSize: 32,
                      fontWeight: FontWeight.w800,
                      color: AppColors.primary,
                      letterSpacing: 3,
                    ),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: _shareCode,
                    icon: Icon(MdiIcons.shareVariant, size: 20),
                    label: const Text('Поделиться'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                    ),
                  ),
                ],
              ),
            ),
          ] else ...[
            ElevatedButton(
              onPressed: _createInvite,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 14),
              ),
              child: const Text(
                'Создать приглашение',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
              ),
            ),
          ],
          const SizedBox(height: 24),
          Row(
            children: [
              const Expanded(child: Divider(color: AppColors.border)),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 12),
                child: Text('или', style: TextStyle(color: AppColors.textSecondary, fontSize: 14)),
              ),
              const Expanded(child: Divider(color: AppColors.border)),
            ],
          ),
          const SizedBox(height: 24),
          Container(
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.border),
            ),
            child: TextField(
              controller: _codeController,
              textCapitalization: TextCapitalization.characters,
              textAlign: TextAlign.center,
              maxLength: 12,
              style: const TextStyle(fontSize: 18, color: AppColors.text, letterSpacing: 2),
              decoration: const InputDecoration(
                hintText: 'Код партнёра',
                hintStyle: TextStyle(color: AppColors.textSecondary),
                border: InputBorder.none,
                counterText: '',
                contentPadding: EdgeInsets.all(14),
              ),
              onChanged: (v) => _inputCode = v,
            ),
          ),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: _acceptInvite,
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.primary,
              side: const BorderSide(color: AppColors.primary, width: 2),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 14),
            ),
            child: const Text(
              'Ввести код',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }
}
