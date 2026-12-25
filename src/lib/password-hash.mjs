import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const hashBytes = 64;
const scryptOptions = { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await derivePasswordKey(password, salt);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export async function verifyPassword(password, encodedHash) {
  const [algorithm, encodedSalt, encodedKey, extra] = encodedHash.split("$");
  if (
    algorithm !== "scrypt" ||
    !encodedSalt ||
    !encodedKey ||
    extra !== undefined ||
    !/^[A-Za-z0-9_-]+$/.test(encodedSalt) ||
    !/^[A-Za-z0-9_-]+$/.test(encodedKey)
  ) {
    return false;
  }

  const salt = Buffer.from(encodedSalt, "base64url");
  const expectedKey = Buffer.from(encodedKey, "base64url");
  if (salt.length !== 16 || expectedKey.length !== hashBytes) return false;

  const actualKey = await derivePasswordKey(password, salt);
  return timingSafeEqual(actualKey, expectedKey);
}

function derivePasswordKey(password, salt) {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, hashBytes, scryptOptions, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(derivedKey);
    });
  });
}
