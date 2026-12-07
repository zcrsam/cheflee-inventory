CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) NOT NULL PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  password_hash VARCHAR(180) NOT NULL,
  role ENUM('admin', 'cashier') NOT NULL,
  created_by CHAR(36) NULL,
  created_by_name VARCHAR(160) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT users_created_by_fk
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_state (
  state_key VARCHAR(191) NOT NULL PRIMARY KEY,
  state_value JSON NOT NULL,
  updated_by CHAR(36) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT app_state_updated_by_fk
    FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_id CHAR(36) NULL,
  actor_username VARCHAR(64) NOT NULL,
  actor_name VARCHAR(120) NOT NULL,
  actor_role ENUM('admin', 'cashier') NOT NULL,
  action ENUM(
    'stock_entry_updated',
    'delivery_added',
    'delivery_edited',
    'delivery_deleted',
    'item_added',
    'item_removed'
  ) NOT NULL,
  store_key VARCHAR(40) NOT NULL,
  item_id VARCHAR(80) NULL,
  item_name VARCHAR(160) NOT NULL,
  item_unit VARCHAR(40) NOT NULL DEFAULT 'pc',
  entry_type ENUM('in', 'out') NULL,
  quantity_before INT UNSIGNED NULL,
  quantity_after INT UNSIGNED NULL,
  activity_date DATE NOT NULL,
  details TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX activity_logs_created_at_idx (created_at DESC),
  CONSTRAINT activity_logs_actor_fk
    FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
