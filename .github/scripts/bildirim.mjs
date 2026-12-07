// "Yeni sorular geldi" bildirimini Firebase Cloud Messaging ile gönderir.
//
// GitHub iş akışı (.github/workflows/bildirim.yml) manifest.json değişince
// çalıştırır. Önceki ve yeni manifesti karşılaştırır: soru sayısı artan
// konular varsa uygulamanın abone olduğu "yeni-sorular" konusuna tek bir
// bildirim gider. Yalnızca düzeltme yapıldıysa (sayı artmadıysa) bildirim
// gitmez.
//
// Ortam değişkenleri:
//   ONCEKI_MANIFEST           önceki manifest dosyasının yolu (yoksa hepsi yeni)
//   FIREBASE_SERVICE_ACCOUNT  Firebase hizmet hesabı JSON'u (GitHub sırrı)
//   OZEL_MESAJ                elle çalıştırmada bildirim metni (isteğe bağlı)
//   DENEME=1                  göndermeden yalnızca yazdırır
//
// Yerelde denemek:
//   DENEME=1 ONCEKI_MANIFEST=eski.json node .github/scripts/bildirim.mjs

import { createSign } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

// Uygulamadaki src/features/remote-content/push.ts ile aynı olmalı.
const TOPIC = 'yeni-sorular';
const CHANNEL = 'yeni-sorular';
const NAMED = 3;

function readManifest(path) {
  if (!path || !existsSync(path)) return { files: [] };
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return { files: [] };
  }
}

/** Soru sayısı artan konular ve bildirim metni; yeni soru yoksa null. */
export function composeMessage(previous, next) {
  const before = new Map((previous.files ?? []).map((f) => [f.topicId, f.questions ?? 0]));
  const added = (next.files ?? [])
    .map((f) => ({ name: f.name ?? f.topicId, count: (f.questions ?? 0) - (before.get(f.topicId) ?? 0) }))
    .filter((f) => f.count > 0);
  if (added.length === 0) return null;
  const total = added.reduce((sum, f) => sum + f.count, 0);
  if (added.length === 1) {
    return { title: 'Yeni sorular geldi', body: `${added[0].name} konusuna ${total} yeni soru eklendi.` };
  }
  const names = added.map((f) => f.name);
  const shown = names.slice(0, NAMED).join(', ');
  const rest = names.length - NAMED;
  return {
    title: 'Yeni sorular geldi',
    body: `${rest > 0 ? `${shown} ve ${rest} konu daha` : shown}: toplam ${total} yeni soru eklendi.`,
  };
}

function base64url(value) {
  return Buffer.from(value).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function accessToken(account) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(
    JSON.stringify({
      iss: account.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: account.token_uri,
      iat: now,
      exp: now + 3600,
    }),
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  const signature = signer.sign(account.private_key).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const response = await fetch(account.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${signature}`,
    }),
  });
  if (!response.ok) throw new Error(`Erişim anahtarı alınamadı (HTTP ${response.status}): ${await response.text()}`);
  return (await response.json()).access_token;
}

async function main() {
  const custom = process.env.OZEL_MESAJ?.trim();
  const message = custom
    ? { title: 'Yeni sorular geldi', body: custom }
    : composeMessage(readManifest(process.env.ONCEKI_MANIFEST), readManifest('manifest.json'));
  if (!message) {
    console.log('Soru sayısı artan konu yok; bildirim gönderilmedi.');
    return;
  }
  const payload = {
    message: {
      topic: TOPIC,
      notification: message,
      data: { type: TOPIC },
      android: { priority: 'HIGH', notification: { channel_id: CHANNEL, color: '#7C3AED' } },
    },
  };
  console.log(`Bildirim: ${message.title} — ${message.body}`);
  if (process.env.DENEME === '1') {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    console.log('FIREBASE_SERVICE_ACCOUNT sırrı tanımlı değil; bildirim gönderilmedi.');
    return;
  }
  const account = JSON.parse(raw);
  const token = await accessToken(account);
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Bildirim gönderilemedi (HTTP ${response.status}): ${text}`);
  console.log(`Gönderildi: ${text}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
