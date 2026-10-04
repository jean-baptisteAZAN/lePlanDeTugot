// Usage: node scripts/reassign-cellar.mjs [uid]
// Reads .env.local, signs in with your Firebase account and sets createdBy on
// every cellar document to the target uid (Blandine by default). Documents
// already owned by the target are skipped. Publish firestore.rules first: the
// cellar block needs its `allow update` on createdBy.
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, getDocs, getFirestore, updateDoc } from 'firebase/firestore';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const MEMBER_UIDS = ['KCpir6VdbIRoNuwqVQnZ8M0P78X2', 'G1nr3j7i3yPMVuzlnbpP6ix6J8L2'];
const DEFAULT_TARGET = 'KCpir6VdbIRoNuwqVQnZ8M0P78X2';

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
  const target = process.argv[2] ?? DEFAULT_TARGET;
  if (!MEMBER_UIDS.includes(target)) {
    throw new Error(`${target} n'est pas un des 2 UID autorisés`);
  }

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
  console.log(`Connecté en tant que ${email} (${credential.user.uid})`);
  console.log(`Cible createdBy : ${target}\n`);

  const db = getFirestore(app);
  const snapshot = await getDocs(collection(db, 'cellar'));
  let updated = 0;
  let skipped = 0;

  for (const document of snapshot.docs) {
    if (document.data().createdBy === target) {
      skipped += 1;
      continue;
    }
    await updateDoc(document.ref, { createdBy: target });
    updated += 1;
    console.log(`→ ${document.data().name ?? document.id}`);
  }

  console.log(`\n${updated} entrée(s) réassignée(s), ${skipped} déjà à jour.`);
  process.exit(0);
}

main().catch((error) => {
  console.error('Réassignation échouée :', error.message ?? error);
  process.exit(1);
});
