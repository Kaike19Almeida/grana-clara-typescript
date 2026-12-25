import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { hashPassword } from "../src/lib/password-hash.mjs";

const { DB_HOST, DB_USER, DB_NAME, DB_PASSWORD, APP_USERNAME, APP_PASSWORD } = process.env;
const DB_PORT = Number(process.env.DB_PORT ?? "3306");

if (
  !DB_HOST ||
  !DB_USER ||
  !DB_NAME ||
  !Number.isInteger(DB_PORT) ||
  DB_PORT < 1 ||
  DB_PORT > 65535
) {
  throw new Error("Configure DB_HOST, DB_PORT, DB_USER e DB_NAME no .env.local.");
}

if (!APP_USERNAME || !APP_PASSWORD || APP_PASSWORD.length < 16) {
  throw new Error("Configure APP_USERNAME e APP_PASSWORD (mínimo de 16 caracteres) para migrar a conta inicial.");
}

const username = APP_USERNAME.trim().toLowerCase();
if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) {
  throw new Error("APP_USERNAME deve conter de 3 a 32 letras, números, ponto, hífen ou sublinhado.");
}

const connection = await mysql.createConnection({
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD ?? "",
  database: DB_NAME,
  ssl: { minVersion: "TLSv1.2" },
  dateStrings: true,
});

try {
  await connection.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(64) NOT NULL PRIMARY KEY,
      username VARCHAR(32) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY users_username_uq (username)
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS auth_registration_attempts (
      ip_hash CHAR(64) NOT NULL PRIMARY KEY,
      attempt_count INT UNSIGNED NOT NULL DEFAULT 0,
      window_started_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      INDEX auth_registration_attempts_updated_at_idx (updated_at)
    )
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS auth_login_attempts (
      ip_hash CHAR(64) NOT NULL PRIMARY KEY,
      failed_attempts INT UNSIGNED NOT NULL DEFAULT 0,
      window_started_at DATETIME NOT NULL,
      blocked_until DATETIME NULL,
      updated_at DATETIME NOT NULL,
      INDEX auth_login_attempts_updated_at_idx (updated_at)
    )
  `);

  const [userIdColumns] = await connection.execute(
    `SELECT IS_NULLABLE
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'transactions'
       AND COLUMN_NAME = 'user_id'`,
  );

  if (userIdColumns.length === 0) {
    await connection.query(
      "ALTER TABLE transactions ADD COLUMN user_id VARCHAR(64) NULL AFTER id",
    );
  }

  const [existingUsers] = await connection.execute(
    "SELECT id FROM users WHERE username = ? LIMIT 1",
    [username],
  );

  let ownerId = existingUsers[0]?.id;
  if (!ownerId) {
    ownerId = randomUUID();
    const passwordHash = await hashPassword(APP_PASSWORD);
    await connection.execute(
      "INSERT INTO users (id, username, password_hash) VALUES (?, ?, ?)",
      [ownerId, username, passwordHash],
    );
  }

  await connection.execute(
    "UPDATE transactions SET user_id = ? WHERE user_id IS NULL",
    [ownerId],
  );

  if (userIdColumns[0]?.IS_NULLABLE === "YES" || userIdColumns.length === 0) {
    await connection.query(
      "ALTER TABLE transactions MODIFY COLUMN user_id VARCHAR(64) NOT NULL",
    );
  }

  const [indexes] = await connection.execute(
    `SELECT INDEX_NAME
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'transactions'
       AND INDEX_NAME = 'transactions_user_date_idx'
     LIMIT 1`,
  );
  if (indexes.length === 0) {
    await connection.query(
      "ALTER TABLE transactions ADD INDEX transactions_user_date_idx (user_id, \`date\`)",
    );
  }

  const [foreignKeys] = await connection.execute(
    `SELECT CONSTRAINT_NAME
     FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'transactions'
       AND CONSTRAINT_NAME = 'transactions_user_id_fk'
       AND REFERENCED_TABLE_NAME = 'users'
     LIMIT 1`,
  );
  if (foreignKeys.length === 0) {
    await connection.query(
      `ALTER TABLE transactions
       ADD CONSTRAINT transactions_user_id_fk
       FOREIGN KEY (user_id) REFERENCES users (id)`,
    );
  }

  console.log("Migração multiusuário concluída; a conta inicial e os lançamentos existentes foram preservados.");
} finally {
  await connection.end();
}
