import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

async function main() {
  const schema = JSON.parse(await fs.readFile(path.join(ROOT, 'schemas', 'provider.schema.json'), 'utf8'));
  const providers = JSON.parse(await fs.readFile(path.join(ROOT, 'src', '_data', 'providers.json'), 'utf8'));
  const clinic = JSON.parse(await fs.readFile(path.join(ROOT, 'src', '_data', 'clinic.json'), 'utf8'));

  const rawProviders = JSON.parse(await fs.readFile(path.join(ROOT, 'sources', 'providers.raw.json'), 'utf8'));

  const ajv = new Ajv2020({ allErrors: true });
  addFormats(ajv);
  const validate = ajv.compile(schema);

  if (!Array.isArray(providers) || providers.length !== rawProviders.length || providers.length !== 57) {
    throw new Error(`Expected 57 providers matching raw source, got ${providers?.length}`);
  }

  for (const p of providers) {
    if (!validate(p)) {
      throw new Error(`Schema validation failed for ${p.name}: ${JSON.stringify(validate.errors)}`);
    }
    if (p.logo) {
      const assetPath = path.join(ROOT, 'src', p.logo.localPath.replace(/^\//, ''));
      await fs.access(assetPath);
    }
    const url = new URL(p.registrationUrl);
    const isIp = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname);
    if ((url.protocol !== 'https:' || isIp || p.manualQueueReasons?.length > 0) && p.publishLink) {
      throw new Error(`Unsafe publishLink=true on ${p.name} (${p.registrationUrl})`);
    }
  }

  const expectedTop8 = [
    { order: 1, name: '极连云', placement: 'sponsored' },
    { order: 2, name: '光年梯', placement: 'sponsored' },
    { order: 3, name: '快狸', placement: 'sponsored' },
    { order: 4, name: '大佬云', placement: 'directory' },
    { order: 5, name: '速界', placement: 'directory' },
    { order: 6, name: '瞬云', placement: 'directory' },
    { order: 7, name: '环球梯', placement: 'directory' },
    { order: 8, name: '神行加速', placement: 'directory' },
  ];
  for (const exp of expectedTop8) {
    const actual = providers[exp.order - 1];
    if (actual.displayOrder !== exp.order || actual.name !== exp.name || actual.placement !== exp.placement) {
      throw new Error(`Top 8 mismatch at #${exp.order}: got ${JSON.stringify(actual)}`);
    }
  }

  providers.forEach((p, idx) => {
    if (p.displayOrder !== idx + 1) {
      throw new Error(`displayOrder mismatch at index ${idx}: got ${p.displayOrder}`);
    }
  });

  const rawKws = (await fs.readFile(path.join(ROOT, 'sources', 'keywords.txt'), 'utf8'))
    .split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

  const rawQs = (await fs.readFile(path.join(ROOT, 'sources', 'questions.txt'), 'utf8'))
    .split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const intentCsv = await fs.readFile(path.join(ROOT, 'audit', 'intent-map.csv'), 'utf8');
  for (const kw of rawKws) {
    if (!intentCsv.includes(kw)) throw new Error(`Keyword missing from intent-map.csv: ${kw}`);
  }

  const clinicQuestions = new Set();
  for (const topic of clinic.topics) {
    for (const item of topic.questions) clinicQuestions.add(item.question);
  }
  for (const q of rawQs) {
    if (!clinicQuestions.has(q)) throw new Error(`Question missing from src/_data/clinic.json: ${q}`);
  }

  console.log(`Data validation PASSED: ${providers.length} providers, ${rawKws.length} keywords mapped, ${rawQs.length} questions clustered.`);
}

main().catch((err) => { console.error(err); process.exit(1); });
