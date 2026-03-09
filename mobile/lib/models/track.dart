class Track {
  final int id;
  final int coupleId;
  final int uploadedBy;
  final String title;
  final String artist;
  final int duration;
  final String fileKey;
  final int fileSize;
  final String mimeType;
  final String createdAt;

  Track({
    required this.id,
    required this.coupleId,
    required this.uploadedBy,
    required this.title,
    required this.artist,
    required this.duration,
    required this.fileKey,
    required this.fileSize,
    required this.mimeType,
    required this.createdAt,
  });

  factory Track.fromJson(Map<String, dynamic> json) {
    return Track(
      id: json['id'] as int,
      coupleId: json['couple_id'] as int,
      uploadedBy: json['uploaded_by'] as int,
      title: json['title'] as String,
      artist: (json['artist'] as String?) ?? '',
      duration: (json['duration'] as int?) ?? 0,
      fileKey: json['file_key'] as String,
      fileSize: (json['file_size'] as int?) ?? 0,
      mimeType: (json['mime_type'] as String?) ?? 'audio/mpeg',
      createdAt: json['created_at'] as String,
    );
  }
}
