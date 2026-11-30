-- Veritabanının kendi migration kaydı.
--
-- Hangi SQL dosyasının canlıda uygulandığı artık bu tabloda tutulur (eski APPLIED dosyasının yerine).
-- Bundan sonraki migration'ları deploy iş akışı /api/system/migrations uç noktasıyla çalıştırır
-- ve buraya yazar (bkz. docs/DEPLOY.md). Bu dosya SON KEZ phpMyAdmin'den elle çalıştırılır:
-- tabloyu oluşturur ve 001–016'yı "uygulandı" olarak işaretler (canlıda zaten uygulanmış olanlar).
--
-- Tekrar çalıştırılabilir (IF NOT EXISTS / INSERT IGNORE).

CREATE TABLE IF NOT EXISTS `schema_migrations` (
  `number`     smallint(5) UNSIGNED NOT NULL,
  `name`       varchar(190) NOT NULL,
  `applied_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `schema_migrations` (`number`, `name`) VALUES
  (1,  '001_add_admin_status_to_users.sql'),
  (3,  '003_create_posts.sql'),
  (4,  '004_create_post_media.sql'),
  (5,  '005_create_referee_profile_tables.sql'),
  (6,  '006_create_content_pages.sql'),
  (7,  '007_extend_clubs.sql'),
  (9,  '009_event_files_skb_kind.sql'),
  (10, '010_create_app_settings.sql'),
  (11, '011_scored_results.sql'),
  (12, '012_events_counts_for_season.sql'),
  (13, '013_auth_security.sql'),
  (14, '014_event_results_category_name.sql'),
  (15, '015_event_photos_and_maps.sql'),
  (16, '016_schema_migrations.sql');
