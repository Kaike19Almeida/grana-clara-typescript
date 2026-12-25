import { createHash } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { getDatabasePool } from "@/lib/db";
import { hashPassword, normalizeUsername, verifyPassword } from "@/lib/auth-credentials";

const maxFailedAttempts = 5;
const retryAfterSeconds = 15 * 60;
const failedAttemptWindowMinutes = 15;
const maxRegistrationsPerWindow = 5;
const registrationWindowSeconds = 60 * 60;

interface LoginAttemptRow extends RowDataPacket {
  failed_attempts: number;
  window_expired: number;
  is_blocked: number | null;
  retry_after: number | null;
}

interface UserRow extends RowDataPacket {
  id: string;
  username: string;
  password_hash: string;
}

interface RegistrationAttemptRow extends RowDataPacket {
  attempt_count: number;
  window_age: number;
}

export type LoginAttemptResult =
  | { status: "authenticated"; user: { id: string; username: string } }
  | { status: "invalid" }
  | { status: "limited"; retryAfterSeconds: number };

export type RegistrationAttemptResult =
  | { status: "allowed" }
  | { status: "limited"; retryAfterSeconds: number };

export class RateLimitConfigurationError extends Error {
  constructor() {
    super("O servidor precisa fornecer o IP do cliente para limitar tentativas de autenticação.");
    this.name = "RateLimitConfigurationError";
  }
}

export function getClientAddressHash(request: Request): string {
  const address =
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

  if (!address) {
    if (process.env.NODE_ENV !== "production") {
      return createHash("sha256").update("local-development").digest("hex");
    }
    throw new RateLimitConfigurationError();
  }

  if (address.length > 128) throw new RateLimitConfigurationError();
  return createHash("sha256").update(address).digest("hex");
}

export function getFailedAttemptResult(failedAttempts: number): LoginAttemptResult {
  if (failedAttempts >= maxFailedAttempts) {
    return { status: "limited", retryAfterSeconds };
  }
  return { status: "invalid" };
}

export async function authenticateWithRateLimit(
  request: Request,
  username: string,
  password: string,
): Promise<LoginAttemptResult> {
  const ipHash = getClientAddressHash(request);
  const connection = await getDatabasePool().getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    await connection.execute(
      `DELETE FROM auth_login_attempts
       WHERE updated_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)
       LIMIT 100`,
    );
    await connection.execute(
      `INSERT IGNORE INTO auth_login_attempts
         (ip_hash, failed_attempts, window_started_at, updated_at)
       VALUES (?, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [ipHash],
    );

    const [rows] = await connection.execute<LoginAttemptRow[]>(
      `SELECT failed_attempts,
              window_started_at <= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${failedAttemptWindowMinutes} MINUTE) AS window_expired,
              blocked_until IS NOT NULL AND blocked_until > UTC_TIMESTAMP() AS is_blocked,
              COALESCE(GREATEST(1, TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), blocked_until)), 1) AS retry_after
       FROM auth_login_attempts
       WHERE ip_hash = ?
       FOR UPDATE`,
      [ipHash],
    );
    const attempt = rows[0];
    if (!attempt) throw new Error("A janela de tentativas de login não pôde ser carregada.");

    if (Number(attempt.is_blocked) === 1) {
      await connection.commit();
      return {
        status: "limited",
        retryAfterSeconds: Math.max(1, Number(attempt.retry_after)),
      };
    }

    let failedAttempts = Number(attempt.failed_attempts);
    if (Number(attempt.window_expired) === 1) {
      failedAttempts = 0;
      await connection.execute(
        `UPDATE auth_login_attempts
         SET failed_attempts = 0,
             window_started_at = UTC_TIMESTAMP(),
             blocked_until = NULL,
             updated_at = UTC_TIMESTAMP()
         WHERE ip_hash = ?`,
        [ipHash],
      );
    }

    const [userRows] = await connection.execute<UserRow[]>(
      "SELECT id, username, password_hash FROM users WHERE username = ? LIMIT 1",
      [normalizeUsername(username)],
    );
    const user = userRows[0];
    const passwordMatches = user
      ? await verifyPassword(password, user.password_hash)
      : await hashPassword(password).then(() => false);

    if (user && passwordMatches) {
      await connection.execute("DELETE FROM auth_login_attempts WHERE ip_hash = ?", [ipHash]);
      await connection.commit();
      return {
        status: "authenticated",
        user: { id: user.id, username: user.username },
      };
    }

    const failedAttemptResult = getFailedAttemptResult(failedAttempts + 1);
    const nextFailedAttempts = failedAttempts + 1;
    await connection.execute(
      `UPDATE auth_login_attempts
       SET failed_attempts = ?,
           blocked_until = IF(? = 1, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${retryAfterSeconds} SECOND), NULL),
           updated_at = UTC_TIMESTAMP()
       WHERE ip_hash = ?`,
      [
        nextFailedAttempts,
        failedAttemptResult.status === "limited" ? 1 : 0,
        ipHash,
      ],
    );
    await connection.commit();
    return failedAttemptResult;
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function consumeRegistrationAttempt(
  request: Request,
): Promise<RegistrationAttemptResult> {
  const ipHash = getClientAddressHash(request);
  const connection = await getDatabasePool().getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    await connection.execute(
      `DELETE FROM auth_registration_attempts
       WHERE updated_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)
       LIMIT 100`,
    );
    await connection.execute(
      `INSERT IGNORE INTO auth_registration_attempts
         (ip_hash, attempt_count, window_started_at, updated_at)
       VALUES (?, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [ipHash],
    );

    const [rows] = await connection.execute<RegistrationAttemptRow[]>(
      `SELECT attempt_count,
              TIMESTAMPDIFF(SECOND, window_started_at, UTC_TIMESTAMP()) AS window_age
       FROM auth_registration_attempts
       WHERE ip_hash = ?
       FOR UPDATE`,
      [ipHash],
    );
    const attempt = rows[0];
    if (!attempt) throw new Error("A janela de cadastros não pôde ser carregada.");

    const windowAge = Number(attempt.window_age);
    if (windowAge >= registrationWindowSeconds) {
      await connection.execute(
        `UPDATE auth_registration_attempts
         SET attempt_count = 1,
             window_started_at = UTC_TIMESTAMP(),
             updated_at = UTC_TIMESTAMP()
         WHERE ip_hash = ?`,
        [ipHash],
      );
      await connection.commit();
      return { status: "allowed" };
    }

    if (Number(attempt.attempt_count) >= maxRegistrationsPerWindow) {
      await connection.commit();
      return {
        status: "limited",
        retryAfterSeconds: Math.max(1, registrationWindowSeconds - windowAge),
      };
    }

    await connection.execute(
      `UPDATE auth_registration_attempts
       SET attempt_count = attempt_count + 1,
           updated_at = UTC_TIMESTAMP()
       WHERE ip_hash = ?`,
      [ipHash],
    );
    await connection.commit();
    return { status: "allowed" };
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
