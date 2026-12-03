import { createHash, createPublicKey, verify } from 'crypto';

// OpenSSH 10.6+ name, and the experimental name used by OpenSSH 10.4-10.5 for the same format
export const MLDSA44_ED25519_KEY_TYPES = ['ssh-mldsa44-ed25519', 'ssh-mldsa44-ed25519@openssh.com'];
const MLDSA44_PUBLIC_KEY_LENGTH = 1312;
const MLDSA44_SIGNATURE_LENGTH = 2420;
// composite signature constants from draft-ietf-lamps-pq-composite-sigs, as used by OpenSSH
const COMPOSITE_PREFIX = Buffer.from('CompositeAlgorithmSignatures2025');
const COMPOSITE_LABEL = Buffer.from('COMPSIG-MLDSA44-Ed25519-SHA512');
const EMPTY_CONTEXT_LENGTH = Buffer.from([0]);

function readSshString(buffer: Buffer, offset: number): Buffer {
  const length = buffer.readUInt32BE(offset);
  return buffer.subarray(offset + 4, offset + 4 + length);
}

export function verifyMldsa44Ed25519({
  authorizedKey,
  signature,
  message,
}: {
  authorizedKey: string;
  signature: string;
  message: string;
}): boolean {
  const keyBlob = Buffer.from(authorizedKey.split(' ')[1], 'base64');
  const keyType = readSshString(keyBlob, 0);
  const publicKey = readSshString(keyBlob, 4 + keyType.length);
  const mldsaKey = createPublicKey({
    key: publicKey.subarray(0, MLDSA44_PUBLIC_KEY_LENGTH),
    format: 'raw-public',
    asymmetricKeyType: 'ml-dsa-44',
  });
  const ed25519Key = createPublicKey({
    key: publicKey.subarray(MLDSA44_PUBLIC_KEY_LENGTH),
    format: 'raw-public',
    asymmetricKeyType: 'ed25519',
  });

  const compositeMessage = Buffer.concat([
    COMPOSITE_PREFIX,
    COMPOSITE_LABEL,
    EMPTY_CONTEXT_LENGTH,
    createHash('sha512').update(message).digest(),
  ]);
  const signatureBytes = Buffer.from(signature, 'base64');
  return (
    verify(
      null,
      compositeMessage,
      { key: mldsaKey, context: COMPOSITE_LABEL },
      signatureBytes.subarray(0, MLDSA44_SIGNATURE_LENGTH)
    ) && verify(null, compositeMessage, ed25519Key, signatureBytes.subarray(MLDSA44_SIGNATURE_LENGTH))
  );
}
