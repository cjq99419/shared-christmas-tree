CREATE TABLE IF NOT EXISTS gifts (
  id CHAR(16) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  json_key VARCHAR(255) NOT NULL,
  audio_key VARCHAR(255),
  json_bytes INT UNSIGNED NOT NULL,
  audio_bytes INT UNSIGNED NOT NULL DEFAULT 0,
  audio_content_type VARCHAR(128),
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1 active, 0 pending upload/deletion',
  created_at DATETIME(3) NOT NULL,
  expire_at DATETIME(3) NOT NULL,
  KEY idx_status_expire (status, expire_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
