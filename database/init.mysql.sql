-- Terminal Terrestre — esquema inicial para MySQL 8+ (Hostinger, etc.)
--
-- Usa este archivo en phpMyAdmin si importar init.sql falla: en MySQL SERIAL = BIGINT,
-- mientras que las FK en init.sql usaban INTEGER → error #150. Aquí todo es INT UNSIGNED.
--
-- Ejecuta en una base de datos vacía. Si un intento previo dejó tablas a medias,
-- bórralas desde phpMyAdmin (orden inverso a las FK) o vacía la BD y vuelve a importar.

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  username VARCHAR(255) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  CONSTRAINT users_role_chk CHECK (role IN ('admin','cajero','contador')),
  CONSTRAINT users_status_chk CHECK (status IN ('active','inactive')),
  UNIQUE KEY users_username_unique (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS companies (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ruc VARCHAR(20) NOT NULL,
  name VARCHAR(255) NOT NULL,
  manager VARCHAR(255) NULL,
  address VARCHAR(255) NULL,
  phone VARCHAR(50) NULL,
  UNIQUE KEY companies_ruc_unique (ruc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS drivers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  last_name VARCHAR(255) NOT NULL,
  nickname VARCHAR(255) NULL,
  phone VARCHAR(50) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vehicles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  plate VARCHAR(20) NOT NULL,
  `type` VARCHAR(20) NOT NULL,
  company_id INT UNSIGNED NULL,
  driver_id INT UNSIGNED NULL,
  CONSTRAINT vehicles_type_chk CHECK (`type` IN ('auto','camioneta')),
  CONSTRAINT fk_vehicles_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL,
  CONSTRAINT fk_vehicles_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL,
  UNIQUE KEY vehicles_plate_unique (plate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS terminals (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  city VARCHAR(255) NOT NULL,
  address VARCHAR(255) NULL,
  UNIQUE KEY terminals_name_unique (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS arrival_points (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  place_name VARCHAR(255) NOT NULL,
  department VARCHAR(120) NOT NULL,
  address VARCHAR(500) NULL,
  linked_terminal_id INT UNSIGNED NULL,
  CONSTRAINT fk_arrival_points_terminal FOREIGN KEY (linked_terminal_id) REFERENCES terminals(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_sequences (
  name VARCHAR(50) NOT NULL PRIMARY KEY,
  value BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tickets (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL,
  plate VARCHAR(20) NOT NULL,
  company VARCHAR(255) NULL,
  driver_name VARCHAR(255) NULL,
  driver_nickname VARCHAR(255) NULL,
  vehicle_type VARCHAR(50) NULL,
  passengers INT NULL,
  departure_terminal VARCHAR(255) NOT NULL,
  departure_date VARCHAR(20) NOT NULL,
  departure_time VARCHAR(20) NOT NULL,
  amount_charged DECIMAL(10,2) NOT NULL,
  departure_cashier_id INT UNSIGNED NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  arrival_cashier_id INT UNSIGNED NULL,
  arrival_date VARCHAR(40) NULL,
  arrival_terminal VARCHAR(255) NULL,
  void_reason TEXT NULL,
  correlative_number INT NULL,
  arrival_point_id INT UNSIGNED NULL,
  arrival_point_summary VARCHAR(500) NULL,
  driver_id INT UNSIGNED NULL,
  CONSTRAINT tickets_status_chk CHECK (status IN ('active','used','voided')),
  CONSTRAINT fk_tickets_departure_cashier FOREIGN KEY (departure_cashier_id) REFERENCES users(id),
  CONSTRAINT fk_tickets_arrival_cashier FOREIGN KEY (arrival_cashier_id) REFERENCES users(id),
  CONSTRAINT fk_tickets_arrival_point FOREIGN KEY (arrival_point_id) REFERENCES arrival_points(id) ON DELETE SET NULL,
  CONSTRAINT fk_tickets_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL,
  UNIQUE KEY tickets_code_unique (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  role VARCHAR(20) NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT notifications_role_chk CHECK (role IN ('admin','cajero','contador') OR role IS NULL),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  username VARCHAR(255) NULL,
  role VARCHAR(20) NULL,
  action VARCHAR(50) NOT NULL,
  entity VARCHAR(50) NOT NULL,
  entity_id VARCHAR(100) NULL,
  ip VARCHAR(100) NULL,
  user_agent TEXT NULL,
  metadata TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_tickets_code ON tickets(code);
CREATE INDEX idx_tickets_departure_date ON tickets(departure_date);
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_notifications_role ON notifications(role);
CREATE INDEX idx_notifications_is_read ON notifications(is_read);
CREATE INDEX idx_audit_created_at ON audit_logs(created_at);
CREATE INDEX idx_audit_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_entity ON audit_logs(entity, entity_id);

INSERT INTO terminals (name, city)
SELECT 'Terminal Lima', 'Lima'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM terminals WHERE name = 'Terminal Lima');

INSERT INTO terminals (name, city)
SELECT 'Terminal Huancayo', 'Huancayo'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM terminals WHERE name = 'Terminal Huancayo');
