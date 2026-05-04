-- Sistema de Control de Salidas - Terminal Terrestre
-- init.sql: pensado principalmente para PostgreSQL 13+.
--
-- MySQL / Hostinger / phpMyAdmin: usa en su lugar init.mysql.sql (SERIAL en MySQL es BIGINT;
-- las FK como INTEGER provocan error #150; la columna "type" requiere comillas).
--
-- Nota:
-- - MySQL 8.0.16+ cumple CHECK; se recomienda validar también en backend.
-- - Ejecuta este script en una base de datos vacía.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(255) NOT NULL,
  username      VARCHAR(255) NOT NULL UNIQUE,
  password      VARCHAR(255) NOT NULL,
  role          VARCHAR(20)  NOT NULL,
  status        VARCHAR(20)  NOT NULL DEFAULT 'active',
  CONSTRAINT users_role_chk   CHECK (role IN ('admin','cajero','contador')),
  CONSTRAINT users_status_chk CHECK (status IN ('active','inactive'))
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);

CREATE TABLE IF NOT EXISTS companies (
  id       SERIAL PRIMARY KEY,
  ruc      VARCHAR(20)  NOT NULL UNIQUE,
  name     VARCHAR(255) NOT NULL,
  manager  VARCHAR(255),
  address  VARCHAR(255),
  phone    VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS drivers (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(255) NOT NULL,
  last_name  VARCHAR(255) NOT NULL,
  nickname   VARCHAR(255),
  phone      VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS vehicles (
  id         SERIAL PRIMARY KEY,
  plate      VARCHAR(20) NOT NULL UNIQUE,
  type       VARCHAR(20) NOT NULL,
  company_id INTEGER,
  driver_id  INTEGER,
  CONSTRAINT vehicles_type_chk CHECK (type IN ('auto','camioneta')),
  CONSTRAINT fk_vehicles_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL,
  CONSTRAINT fk_vehicles_driver  FOREIGN KEY (driver_id)  REFERENCES drivers(id)  ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS terminals (
  id       SERIAL PRIMARY KEY,
  name     VARCHAR(255) NOT NULL UNIQUE,
  city     VARCHAR(255) NOT NULL,
  address  VARCHAR(255)
);

-- Destinos del viaje (ciudad/lugar). linked_terminal_id opcional: asocia el punto al hub del catálogo (ruta terminal↔terminal).
CREATE TABLE IF NOT EXISTS arrival_points (
  id                   SERIAL PRIMARY KEY,
  place_name           VARCHAR(255) NOT NULL,
  department           VARCHAR(120) NOT NULL,
  address              VARCHAR(500),
  linked_terminal_id   INTEGER REFERENCES terminals(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS app_sequences (
  name  VARCHAR(50) PRIMARY KEY,
  value BIGINT NOT NULL DEFAULT 0
);

-- Semilla ticket_correlative: la añade también backend/migrate.js si falta

CREATE TABLE IF NOT EXISTS tickets (
  id                   SERIAL PRIMARY KEY,
  code                 VARCHAR(50) NOT NULL UNIQUE,
  plate                VARCHAR(20) NOT NULL,
  company              VARCHAR(255),
  driver_name          VARCHAR(255),
  driver_nickname      VARCHAR(255),
  vehicle_type         VARCHAR(50),
  passengers           INTEGER,
  departure_terminal   VARCHAR(255) NOT NULL,
  departure_date       VARCHAR(20)  NOT NULL,
  departure_time       VARCHAR(20)  NOT NULL,
  amount_charged       DECIMAL(10,2) NOT NULL,
  departure_cashier_id INTEGER NOT NULL,
  status               VARCHAR(20) NOT NULL DEFAULT 'active',
  arrival_cashier_id       INTEGER,
  arrival_date             VARCHAR(40),
  arrival_terminal       VARCHAR(255),
  void_reason              TEXT,
  correlative_number       INTEGER,
  arrival_point_id         INTEGER,
  arrival_point_summary    VARCHAR(500),
  driver_id                INTEGER,
  CONSTRAINT tickets_status_chk CHECK (status IN ('active','used','voided')),
  CONSTRAINT fk_tickets_departure_cashier FOREIGN KEY (departure_cashier_id) REFERENCES users(id),
  CONSTRAINT fk_tickets_arrival_cashier   FOREIGN KEY (arrival_cashier_id)   REFERENCES users(id),
  CONSTRAINT fk_tickets_arrival_point     FOREIGN KEY (arrival_point_id)     REFERENCES arrival_points(id) ON DELETE SET NULL,
  CONSTRAINT fk_tickets_driver            FOREIGN KEY (driver_id)            REFERENCES drivers(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_tickets_code ON tickets(code);
CREATE INDEX IF NOT EXISTS idx_tickets_departure_date ON tickets(departure_date);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);

CREATE TABLE IF NOT EXISTS notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER,
  role       VARCHAR(20),
  title      VARCHAR(255) NOT NULL,
  message    TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT notifications_role_chk CHECK (role IN ('admin','cajero','contador')),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_role ON notifications(role);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);

-- Auditoría
CREATE TABLE IF NOT EXISTS audit_logs (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER,
  username    VARCHAR(255),
  role        VARCHAR(20),
  action      VARCHAR(50) NOT NULL,
  entity      VARCHAR(50) NOT NULL,
  entity_id   VARCHAR(100),
  ip          VARCHAR(100),
  user_agent  TEXT,
  metadata    TEXT,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity, entity_id);

-- Datos base (opcional)
INSERT INTO terminals (name, city)
SELECT 'Terminal Lima', 'Lima'
WHERE NOT EXISTS (SELECT 1 FROM terminals WHERE name = 'Terminal Lima');

INSERT INTO terminals (name, city)
SELECT 'Terminal Huancayo', 'Huancayo'
WHERE NOT EXISTS (SELECT 1 FROM terminals WHERE name = 'Terminal Huancayo');

