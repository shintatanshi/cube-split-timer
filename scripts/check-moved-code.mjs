#!/usr/bin/env node
// 「コードを移しただけ」かを確かめる。
// 使い方: node scripts/check-moved-code.mjs <比べる元の ref（例: main）> [--source src/App.tsx]
//
// 元の ref から今の作業ツリーまでの差分で、
//   - 消えた行（-）が、どこかの src ファイルに増えた行（+）として全部現れているか
//   - src に増えた行のうち、消えた行に無い物（＝新しく書いた行）は何か
// を、行ごとの多重集合で比べる。空行・import 行・行頭の export・前後の空白は無視する。
// tests/ と scripts/ に増えた行は「新しいテストや道具」として数えるだけで比べない。
// 消えた行が見つからない時は終了コード 1。
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const base = args[0];
if (!base) {
  console.error("使い方: node scripts/check-moved-code.mjs <ref> [--source src/App.tsx]");
  process.exit(2);
}
const sourceIndex = args.indexOf("--source");
const source = sourceIndex >= 0 ? args[sourceIndex + 1] : "src/App.tsx";

// まだ git に入っていない新しいファイルも差分に含める
execFileSync("git", ["add", "--intent-to-add", "--all"], { stdio: "ignore" });
const diff = execFileSync("git", ["diff", "--no-color", "--unified=0", base, "--"], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});

function normalize(line) {
  let text = line.trim();
  if (text === "") return null;
  if (/^import\s/.test(text) || /^}\s*from\s+["']/.test(text) || /^from\s+["']/.test(text)) return null;
  if (/^export\s+\{/.test(text)) return null;
  // 複数行の import の1項目（例: "type AuthIdentity," "signInWithEmail,"）は、差分の中で
  // import { の行と離れて出るので、名前1つだけの行は比べない（関数の引数1つだけの行も
  // 比べなくなるが、それは型チェックとテストで拾う）
  if (/^(type\s+)?[A-Za-z_$][\w$]*(\s+as\s+[A-Za-z_$][\w$]*)?,?$/.test(text)) return null;
  text = text.replace(/^export\s+(default\s+)?/, "");
  return text;
}

const removed = new Map();
const added = new Map();
const addedBy = new Map();
let otherAddedCount = 0;
let removedElsewhere = [];
let file = null;

// 複数行に分かれた import（import {\n  a,\n  b,\n} from "x";）の中の行も無視するため、
// 差分の行ごとに「import の途中か」を覚えておく（- と + で別々に）
const inImport = { "-": false, "+": false };
function skipImportLine(sign, body) {
  const text = body.trim();
  if (inImport[sign]) {
    if (/from\s+["'][^"']+["'];?$/.test(text) || /^}\s*from\s/.test(text)) inImport[sign] = false;
    return true;
  }
  if (/^import\s/.test(text) && !/from\s+["'][^"']+["'];?$/.test(text) && !/^import\s+["']/.test(text)) {
    inImport[sign] = true;
    return true;
  }
  return false;
}

for (const raw of diff.split("\n")) {
  if (raw.startsWith("+++ ")) {
    file = raw.slice(4).replace(/^b\//, "");
    continue;
  }
  if (raw.startsWith("--- ") || raw.startsWith("diff ") || raw.startsWith("@@") || raw.startsWith("index ")) {
    if (raw.startsWith("--- ")) file = raw.slice(4).replace(/^a\//, "");
    inImport["-"] = false;
    inImport["+"] = false;
    continue;
  }
  if (raw.startsWith("-")) {
    if (skipImportLine("-", raw.slice(1))) continue;
    const text = normalize(raw.slice(1));
    if (text === null) continue;
    if (file !== source) {
      removedElsewhere.push(`${file}: ${text}`);
      continue;
    }
    removed.set(text, (removed.get(text) ?? 0) + 1);
  } else if (raw.startsWith("+")) {
    if (skipImportLine("+", raw.slice(1))) continue;
    const text = normalize(raw.slice(1));
    if (text === null || file === null) continue;
    if (!file.startsWith("src/")) {
      otherAddedCount += 1;
      continue;
    }
    added.set(text, (added.get(text) ?? 0) + 1);
    if (!addedBy.has(text)) addedBy.set(text, file);
  }
}

const missing = [];
for (const [text, count] of removed) {
  const left = count - (added.get(text) ?? 0);
  if (left > 0) missing.push(`${left}x ${text}`);
}
const extra = [];
for (const [text, count] of added) {
  const left = count - (removed.get(text) ?? 0);
  if (left > 0) extra.push(`${left}x [${addedBy.get(text)}] ${text}`);
}

const removedTotal = [...removed.values()].reduce((a, b) => a + b, 0);
console.log(`${source} から消えた行: ${removedTotal}`);
console.log(`src のどこにも現れない消えた行（中身が変わった・消えた）: ${missing.length}`);
missing.slice(0, 80).forEach((line) => console.log(`  - ${line}`));
console.log(`src に新しく増えた行（移した物に無い）: ${extra.length}`);
extra.slice(0, 80).forEach((line) => console.log(`  + ${line}`));
console.log(`${source} 以外の src から消えた行: ${removedElsewhere.length}`);
removedElsewhere.slice(0, 40).forEach((line) => console.log(`  - ${line}`));
console.log(`tests・scripts など src の外に増えた行: ${otherAddedCount}`);

process.exit(missing.length > 0 || removedElsewhere.length > 0 ? 1 : 0);
