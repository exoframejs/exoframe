import bcryptPbkdf from 'bcrypt-pbkdf';
import { createDecipheriv, createHash, createPrivateKey, sign } from 'crypto';

// OpenSSH 10.6+ name, and the experimental name used by OpenSSH 10.4-10.5 for the same format
const KEY_TYPES = ['ssh-mldsa44-ed25519', 'ssh-mldsa44-ed25519@openssh.com'];
const MLDSA44_SEED_LENGTH = 32;
// composite signature constants from draft-ietf-lamps-pq-composite-sigs, as used by OpenSSH
const COMPOSITE_PREFIX = Buffer.from('CompositeAlgorithmSignatures2025');
const COMPOSITE_LABEL = Buffer.from('COMPSIG-MLDSA44-Ed25519-SHA512');
const EMPTY_CONTEXT_LENGTH = Buffer.from([0]);

const OPENSSH_KEY_PATTERN = /-----BEGIN OPENSSH PRIVATE KEY-----([\s\S]+)-----END OPENSSH PRIVATE KEY-----/;
const OPENSSH_MAGIC_LENGTH = 'openssh-key-v1\0'.length;

class SshBufferReader {
  private offset = 0;

  constructor(private readonly buffer: Buffer) {}

  readBytes(length: number): Buffer {
    const bytes = this.buffer.subarray(this.offset, this.offset + length);
    this.offset += length;
    return bytes;
  }

  readUint32(): number {
    return this.readBytes(4).readUInt32BE(0);
  }

  readString(): Buffer {
    return this.readBytes(this.readUint32());
  }
}

interface Mldsa44Ed25519Key {
  cipherName: string;
  kdfName: string;
  kdfOptions: Buffer;
  privateSection: Buffer;
}

export function readMldsa44Ed25519Key(file: Buffer): Mldsa44Ed25519Key | undefined {
  const match = file.toString('utf8').match(OPENSSH_KEY_PATTERN);
  if (!match) {
    return undefined;
  }
  const reader = new SshBufferReader(Buffer.from(match[1], 'base64'));
  reader.readBytes(OPENSSH_MAGIC_LENGTH);
  const cipherName = reader.readString().toString();
  const kdfName = reader.readString().toString();
  const kdfOptions = reader.readString();
  reader.readUint32(); // number of keys, OpenSSH always writes one
  const keyType = new SshBufferReader(reader.readString()).readString().toString();
  const privateSection = reader.readString();
  return KEY_TYPES.includes(keyType) ? { cipherName, kdfName, kdfOptions, privateSection } : undefined;
}

function decryptPrivateSection(
  { cipherName, kdfName, kdfOptions, privateSection }: Mldsa44Ed25519Key,
  passphrase?: string
) {
  if (cipherName === 'none') {
    return privateSection;
  }
  if (cipherName !== 'aes256-ctr' || kdfName !== 'bcrypt') {
    throw new Error(`Unsupported private key encryption: ${cipherName} with ${kdfName}!`);
  }
  if (!passphrase) {
    throw new Error('Private key is encrypted, please provide a passphrase!');
  }
  const options = new SshBufferReader(kdfOptions);
  const salt = options.readString();
  const rounds = options.readUint32();
  const pass = Buffer.from(passphrase);
  const keyAndIv = Buffer.alloc(48);
  bcryptPbkdf.pbkdf(pass, pass.length, salt, salt.length, keyAndIv, keyAndIv.length, rounds);
  const decipher = createDecipheriv('aes-256-ctr', keyAndIv.subarray(0, 32), keyAndIv.subarray(32));
  return Buffer.concat([decipher.update(privateSection), decipher.final()]);
}

export function signWithMldsa44Ed25519({
  key,
  passphrase,
  message,
}: {
  key: Mldsa44Ed25519Key;
  passphrase?: string;
  message: string;
}): string {
  const section = new SshBufferReader(decryptPrivateSection(key, passphrase));
  if (section.readUint32() !== section.readUint32()) {
    throw new Error('Could not decrypt private key, check your passphrase!');
  }
  section.readString(); // key type
  section.readString(); // public key
  const secretKey = section.readString();

  const mldsaKey = createPrivateKey({
    key: secretKey.subarray(0, MLDSA44_SEED_LENGTH),
    format: 'raw-seed',
    asymmetricKeyType: 'ml-dsa-44',
  });
  const ed25519Key = createPrivateKey({
    key: secretKey.subarray(MLDSA44_SEED_LENGTH),
    format: 'raw-private',
    asymmetricKeyType: 'ed25519',
  });
  const compositeMessage = Buffer.concat([
    COMPOSITE_PREFIX,
    COMPOSITE_LABEL,
    EMPTY_CONTEXT_LENGTH,
    createHash('sha512').update(message).digest(),
  ]);
  return Buffer.concat([
    sign(null, compositeMessage, { key: mldsaKey, context: COMPOSITE_LABEL }),
    sign(null, compositeMessage, ed25519Key),
  ]).toString('base64');
}
