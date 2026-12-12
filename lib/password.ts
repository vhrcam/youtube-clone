import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 64, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `${salt.toString("base64")}:${key.toString("base64")}`;
}

export async function checkPassword(password: string, stored: string) {
  const [salt, key] = stored.split(":");
  const test = await derive(password, Buffer.from(salt, "base64"));
  return timingSafeEqual(test, Buffer.from(key, "base64"));
}
