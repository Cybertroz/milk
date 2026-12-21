import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { verifyFirebaseIdTokenWithCerts } from './firebaseIdToken';

function createSignedJwt(
  payload: Record<string, unknown>,
  privateKey: crypto.KeyObject,
  kid = 'test-key-1',
  alg = 'RS256'
): string {
  const headerB64 = Buffer.from(JSON.stringify({ alg, kid }), 'utf8').toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${headerB64}.${payloadB64}`);
  signer.end();
  const sig = signer.sign(privateKey).toString('base64url');
  return `${headerB64}.${payloadB64}.${sig}`;
}

test('verifyFirebaseIdTokenWithCerts verifies valid RS256 Firebase ID tokens and rejects tampered/expired ones', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const pubPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const certs = { 'test-key-1': pubPem };
  const nowSec = 1_750_000_000;
  const projectId = 'studio-7592902345-c2bf1';

  const validToken = createSignedJwt(
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid-owner-1',
      email: 'NduuraPeter@gmail.com',
      email_verified: true,
      name: 'Peter Nduura',
      iat: nowSec - 60,
      auth_time: nowSec - 60,
      exp: nowSec + 3600,
    },
    privateKey
  );

  const verified = verifyFirebaseIdTokenWithCerts(validToken, projectId, certs, nowSec);
  assert.ok(verified);
  assert.equal(verified?.uid, 'uid-owner-1');
  assert.equal(verified?.email, 'nduurapeter@gmail.com');
  assert.equal(verified?.emailVerified, true);

  // Tampered payload fails signature verification
  const [h, p, s] = validToken.split('.');
  const tamperedPayload = Buffer.from(
    JSON.stringify({
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid-attacker',
      email: 'nduurapeter@gmail.com',
      email_verified: true,
      iat: nowSec - 60,
      exp: nowSec + 3600,
    })
  ).toString('base64url');
  assert.equal(verifyFirebaseIdTokenWithCerts(`${h}.${tamperedPayload}.${s}`, projectId, certs, nowSec), null);

  // Expired token rejected
  const expiredToken = createSignedJwt(
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid-owner-1',
      email: 'nduurapeter@gmail.com',
      email_verified: true,
      iat: nowSec - 4000,
      exp: nowSec - 10,
    },
    privateKey
  );
  assert.equal(verifyFirebaseIdTokenWithCerts(expiredToken, projectId, certs, nowSec), null);

  // Unverified email rejected
  const unverifiedEmailToken = createSignedJwt(
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid-owner-1',
      email: 'nduurapeter@gmail.com',
      email_verified: false,
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    privateKey
  );
  assert.equal(verifyFirebaseIdTokenWithCerts(unverifiedEmailToken, projectId, certs, nowSec), null);
});
