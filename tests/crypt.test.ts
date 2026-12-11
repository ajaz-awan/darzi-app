import assert from "node:assert/strict";
import { decryptBackup, encryptBackup, isEncryptedBackup } from "../lib/crypt";

(async () => {
  const plain = JSON.stringify({ app: "darzi", customers: [{ name: "محمد علی" }], orders: [] });
  const file = await encryptBackup(new Blob([plain]), "secret99");
  assert.ok(await isEncryptedBackup(file), "marked as encrypted");
  assert.ok(!(await isEncryptedBackup(new Blob([plain]))), "plain json is not");
  const raw = Buffer.from(await file.arrayBuffer());
  assert.ok(!raw.includes(Buffer.from("محمد")) && !raw.includes(Buffer.from("darzi\"")), "no plaintext in the file");
  assert.equal(await decryptBackup(file, "secret99"), plain, "right password restores exactly");
  await assert.rejects(decryptBackup(file, "secret98"), /wrong password/);
  await assert.rejects(decryptBackup(file), /password/);
  const other = await encryptBackup(new Blob([plain]), "secret99");
  assert.notDeepEqual(Buffer.from(await other.arrayBuffer()), raw, "fresh salt/iv every time");
  const tampered = Buffer.from(raw); tampered[tampered.length - 1] ^= 1;
  await assert.rejects(decryptBackup(new Blob([tampered]), "secret99"), /wrong password/);
  console.log("crypt tests: all passed");
})().catch((e) => { console.error(e); process.exit(1); });
