CREATE DATABASE IF NOT EXISTS grana_clara
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE grana_clara;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  username VARCHAR(32) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY users_username_uq (username)
);

CREATE TABLE IF NOT EXISTS transactions (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  description VARCHAR(80) NOT NULL,
  amount DECIMAL(15, 2) NOT NULL,
  type ENUM('income', 'expense') NOT NULL,
  category ENUM(
    'salario',
    'alimentacao',
    'transporte',
    'moradia',
    'lazer',
    'estudos',
    'outros'
  ) NOT NULL,
  `date` DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX transactions_date_idx (`date`),
  INDEX transactions_user_date_idx (user_id, `date`),
  CONSTRAINT transactions_user_id_fk
    FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS auth_login_attempts (
  ip_hash CHAR(64) NOT NULL PRIMARY KEY,
  failed_attempts INT UNSIGNED NOT NULL DEFAULT 0,
  window_started_at DATETIME NOT NULL,
  blocked_until DATETIME NULL,
  updated_at DATETIME NOT NULL,
  INDEX auth_login_attempts_updated_at_idx (updated_at)
);

CREATE TABLE IF NOT EXISTS auth_registration_attempts (
  ip_hash CHAR(64) NOT NULL PRIMARY KEY,
  attempt_count INT UNSIGNED NOT NULL DEFAULT 0,
  window_started_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  INDEX auth_registration_attempts_updated_at_idx (updated_at)
);
