import mysql, { type Pool } from "mysql2/promise";

declare global {
  var mariadbPool: Pool | undefined;
}

export function getDatabasePool(): Pool {
  if (globalThis.mariadbPool) return globalThis.mariadbPool;

  const { DB_HOST, DB_USER, DB_NAME } = process.env;
  const DB_PORT = Number(process.env.DB_PORT ?? "3306");

  if (
    !DB_HOST ||
    !DB_USER ||
    !DB_NAME ||
    !Number.isInteger(DB_PORT) ||
    DB_PORT < 1 ||
    DB_PORT > 65535
  ) {
    throw new Error(
      "Configure DB_HOST, DB_PORT, DB_USER e DB_NAME no arquivo .env.local.",
    );
  }

  globalThis.mariadbPool = mysql.createPool({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: process.env.DB_PASSWORD ?? "",
    database: DB_NAME,
    ssl: { minVersion: "TLSv1.2" },
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
    dateStrings: true,
  });

  return globalThis.mariadbPool;
}

export function isDatabaseApiEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" ||
    (process.env.NODE_ENV === "production" &&
      process.env.ENABLE_PRODUCTION_DATABASE_API === "true")
  );
}