import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:material_design_icons_flutter/material_design_icons_flutter.dart';
import '../config/constants.dart';
import '../providers/auth_provider.dart';

// Домашний экран — сердце по центру, при нажатии открывается меню фич
class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();

    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Привет, ${auth.user?.name ?? 'Любимый'}!',
                    style: const TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w600,
                      color: AppColors.text,
                    ),
                  ),
                  IconButton(
                    icon: Icon(MdiIcons.logout, color: AppColors.textSecondary),
                    onPressed: () async {
                      await auth.logout();
                      if (context.mounted) {
                        Navigator.of(context).pushReplacementNamed('/login');
                      }
                    },
                  ),
                ],
              ),
              Expanded(
                child: Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      GestureDetector(
                        onTap: () => _showMenu(context),
                        child: Icon(
                          MdiIcons.heart,
                          size: 140,
                          color: AppColors.primary,
                        ),
                      ),
                      const SizedBox(height: 12),
                      const Text(
                        'Нажми на сердце',
                        style: TextStyle(
                          fontSize: 14,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showMenu(BuildContext context) {
    final items = [
      _MenuItem(MdiIcons.musicNote, 'Музыка', '/music'),
      _MenuItem(MdiIcons.accountHeart, 'Пара', '/couple'),
      _MenuItem(MdiIcons.gamepadVariant, 'Игры', null),
      _MenuItem(MdiIcons.mapMarkerHeart, 'Локации', null),
      _MenuItem(MdiIcons.noteEdit, 'Планы', null),
      _MenuItem(MdiIcons.heartFlash, 'Касания', null),
    ];

    showDialog(
      context: context,
      builder: (ctx) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Что откроем?',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w700,
                  color: AppColors.text,
                ),
              ),
              const SizedBox(height: 20),
              Wrap(
                spacing: 8,
                runSpacing: 12,
                alignment: WrapAlignment.center,
                children: items.map((item) {
                  final enabled = item.route != null;
                  return SizedBox(
                    width: 90,
                    child: GestureDetector(
                      onTap: enabled
                          ? () {
                              Navigator.of(ctx).pop();
                              Navigator.of(context).pushNamed(item.route!);
                            }
                          : null,
                      child: Opacity(
                        opacity: enabled ? 1.0 : 0.4,
                        child: Column(
                          children: [
                            Icon(
                              item.icon,
                              size: 36,
                              color: enabled ? AppColors.primary : AppColors.border,
                            ),
                            const SizedBox(height: 6),
                            Text(
                              item.label,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                                color: enabled ? AppColors.text : AppColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _MenuItem {
  final IconData icon;
  final String label;
  final String? route;

  _MenuItem(this.icon, this.label, this.route);
}
