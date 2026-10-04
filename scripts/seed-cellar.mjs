// Usage: node scripts/seed-cellar.mjs
// Reads .env.local, signs in with your Firebase account and writes the bottles
// from scripts/cellar-seed.json. Already-present names are skipped.
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { addDoc, collection, getDocs, getFirestore, serverTimestamp } from 'firebase/firestore';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function readEnv() {
  const content = readFileSync(join(root, '.env.local'), 'utf8');
  const env = {};
  for (const line of content.split('\n')) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match) env[match[1]] = match[2];
  }
  return env;
}

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      const onData = (char) => {
        if (['\n', '\r', '\u0004'].includes(char.toString('utf8'))) {
          process.stdin.removeListener('data', onData);
        } else {
          process.stdout.write('\u001b[2K\u001b[200D' + question);
        }
      };
      process.stdin.on('data', onData);
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
  });
}

async function main() {
  const env = readEnv();
  const app = initializeApp({
    apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.EXPO_PUBLIC_FIREBASE_APP_ID,
  });

  const email = process.env.SEED_EMAIL ?? (await ask('Email Firebase : '));
  const password = process.env.SEED_PASSWORD ?? (await ask('Mot de passe : ', { hidden: true }));

  const auth = getAuth(app);
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const uid = credential.user.uid;
  console.log(`Connecté en tant que ${email} (${uid})`);

  const db = getFirestore(app);
  const cellar = collection(db, 'cellar');
  const existing = new Set((await getDocs(cellar)).docs.map((document) => document.data().name));

  const bottles = JSON.parse(readFileSync(join(root, 'scripts', 'cellar-seed.json'), 'utf8'));
  let added = 0;
  let skipped = 0;

  for (const bottle of bottles) {
    if (existing.has(bottle.name)) {
      skipped += 1;
      continue;
    }
    await addDoc(cellar, {
      name: bottle.name,
      kind: 'vin',
      category: bottle.category ?? null,
      pairing: null,
      note: bottle.note ?? null,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    added += 1;
    console.log(`+ ${bottle.name}`);
  }

  console.log(`\n${added} bouteille(s) ajoutée(s), ${skipped} déjà présente(s).`);
  process.exit(0);
}

main().catch((error) => {
  console.error('Seed échoué :', error.message ?? error);
  process.exit(1);
});
