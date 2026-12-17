-- Ana sitedeki mevcut hesaplara ve rollerine dokunmadan okul kaydını ayır.
ALTER TABLE users ADD COLUMN IF NOT EXISTS school_only TINYINT(1) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS school_districts (
  id TINYINT UNSIGNED PRIMARY KEY,
  name VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO school_districts (id,name) VALUES
(1,'Akkuş'),(2,'Altınordu'),(3,'Aybastı'),(4,'Çamaş'),(5,'Çatalpınar'),
(6,'Çaybaşı'),(7,'Fatsa'),(8,'Gölköy'),(9,'Gülyalı'),(10,'Gürgentepe'),
(11,'İkizce'),(12,'Kabadüz'),(13,'Kabataş'),(14,'Korgan'),(15,'Kumru'),
(16,'Mesudiye'),(17,'Perşembe'),(18,'Ulubey'),(19,'Ünye')
ON DUPLICATE KEY UPDATE id=id;

CREATE TABLE IF NOT EXISTS schools (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  district_id TINYINT UNSIGNED NOT NULL REFERENCES school_districts(id),
  name VARCHAR(180) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE (district_id,name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

-- Bir öğretmenin tek bağlantısı vardır. Bekleyen başvurular okulu kilitlemez.
CREATE TABLE IF NOT EXISTS school_teachers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL UNIQUE REFERENCES users(id),
  school_id INT UNSIGNED NOT NULL REFERENCES schools(id),
  status ENUM('pending','approved','rejected','suspended') NOT NULL DEFAULT 'pending',
  approved_school_id INT UNSIGNED AS (IF(status='approved',school_id,NULL)) STORED,
  UNIQUE (approved_school_id),
  updated_at DATETIME(6) DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS school_audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_id INT UNSIGNED NOT NULL REFERENCES users(id),
  school_id INT UNSIGNED NOT NULL REFERENCES schools(id),
  action VARCHAR(48) NOT NULL,
  subject_id INT UNSIGNED NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX (school_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS school_seasons (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS school_categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  season_id INT UNSIGNED NOT NULL REFERENCES school_seasons(id),
  code VARCHAR(24) NOT NULL,
  name VARCHAR(100) NOT NULL,
  gender ENUM('M','F') NOT NULL,
  born_from DATE NOT NULL,
  born_until DATE NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  CHECK (born_from <= born_until),
  UNIQUE (season_id,code),
  UNIQUE (season_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS school_events (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  season_id INT UNSIGNED NOT NULL REFERENCES school_seasons(id),
  name VARCHAR(180) NOT NULL,
  description TEXT,
  starts_at DATETIME NOT NULL,
  location VARCHAR(200) NOT NULL,
  maps_url VARCHAR(1024),
  registration_start_at DATETIME NOT NULL,
  registration_end_at DATETIME NOT NULL,
  registration_mode ENUM('auto','open','closed') NOT NULL DEFAULT 'auto',
  published TINYINT(1) NOT NULL DEFAULT 0,
  live_enabled TINYINT(1) NOT NULL DEFAULT 0,
  CHECK (registration_start_at < registration_end_at),
  UNIQUE (season_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS school_event_categories (
  season_id INT UNSIGNED NOT NULL,
  event_id INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  school_limit SMALLINT UNSIGNED NULL CHECK (school_limit > 0),
  PRIMARY KEY (event_id,category_id),
  FOREIGN KEY (season_id,event_id) REFERENCES school_events(season_id,id),
  FOREIGN KEY (season_id,category_id) REFERENCES school_categories(season_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS school_athletes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  school_id INT UNSIGNED NOT NULL REFERENCES schools(id),
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  gender ENUM('M','F') NOT NULL,
  birth_date DATE NOT NULL,
  category_id INT UNSIGNED NOT NULL REFERENCES school_categories(id),
  license_no VARCHAR(64) NOT NULL,
  si_chip_no INT UNSIGNED NULL CHECK (si_chip_no > 0),
  archived_at DATETIME NULL,
  UNIQUE (school_id,license_no),
  UNIQUE (school_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Havuz güncellemeleri kapanmış yarışın kayıtlarını değiştirmesin.
CREATE TABLE IF NOT EXISTS school_registrations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_id INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  school_id INT UNSIGNED NOT NULL,
  athlete_id INT UNSIGNED NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  gender ENUM('M','F') NOT NULL,
  birth_date DATE NOT NULL,
  license_no VARCHAR(64) NOT NULL,
  si_chip_no INT UNSIGNED NULL CHECK (si_chip_no > 0),
  rental TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id,category_id) REFERENCES school_event_categories(event_id,category_id),
  FOREIGN KEY (school_id,athlete_id) REFERENCES school_athletes(school_id,id),
  UNIQUE (event_id,athlete_id),
  UNIQUE (event_id,license_no),
  UNIQUE (event_id,si_chip_no),
  INDEX (event_id,category_id,school_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS school_event_files (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_id INT UNSIGNED NOT NULL REFERENCES school_events(id),
  kind ENUM('bulletin','preliminary_start','start','live','official','splits') NOT NULL,
  storage_key VARCHAR(240) NOT NULL UNIQUE,
  published_at DATETIME NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX (event_id,kind,published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS school_results (
  registration_id INT UNSIGNED PRIMARY KEY REFERENCES school_registrations(id),
  result_status VARCHAR(20) NOT NULL,
  time_ms INT UNSIGNED NULL,
  position INT UNSIGNED NULL CHECK (position > 0),
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS school_announcements (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_id INT UNSIGNED NULL REFERENCES school_events(id),
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  published_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
