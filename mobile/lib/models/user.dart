class User {
  final int id;
  final String email;
  final String name;
  final String? avatar;
  final String accentColor;
  final String themeMode;

  User({
    required this.id,
    required this.email,
    required this.name,
    this.avatar,
    required this.accentColor,
    required this.themeMode,
  });

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: json['id'] as int,
      email: json['email'] as String,
      name: json['name'] as String,
      avatar: json['avatar'] as String?,
      accentColor: json['accent_color'] as String? ?? '#FF4D6D',
      themeMode: json['theme_mode'] as String? ?? 'system',
    );
  }
}
