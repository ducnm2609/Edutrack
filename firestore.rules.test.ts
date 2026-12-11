import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const draftPath = path.resolve(process.cwd(), 'DRAFT_firestore.rules');

function readActiveRules(): string {
  if (fs.existsSync(rulesPath)) return fs.readFileSync(rulesPath, 'utf8');
  return fs.readFileSync(draftPath, 'utf8');
}

test('Eight Pillars: default-deny catch-all and rules_version 2 exist', () => {
  const rules = readActiveRules();
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('Dirty Dozen #1-3: blocks self-assigned admin, admin injection, and unverified email spoofing', () => {
  const rules = readActiveRules();
  assert.match(rules, /isVerified\(\)\s*&&\s*request\.auth\.token\.email\s*==\s*'ducnm\.2609@gmail\.com'/);
  assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rules, /incoming\(\)\.role in \['teacher', 'parent'\]/);
  assert.match(rules, /match \/admins\/\{userId\}[\s\S]*?allow update: if false;/);
});

test('Dirty Dozen #4-6: enforces hasOnly anti-shadow-field gates, PII isolation, and isValidId', () => {
  const rules = readActiveRules();
  assert.match(rules, /match \/private\/\{docId\}[\s\S]*?\(isOwner\(userId\) \|\| isAdmin\(\)\)/);
  assert.match(rules, /isValidSchool\(incoming\(\)\)/);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rules, /function isValidId\(id\)/);
});

test('Dirty Dozen #7-12: enforces parent existence, score bounds, scoped list queries, and request.time', () => {
  const rules = readActiveRules();
  assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/schools\/\$\(incoming\(\)\.schoolId\)\)/);
  assert.match(rules, /function isValidScore\(val\)[\s\S]*?val >= 0 && val <= 10/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rules, /resource\.data\.parentUid == request\.auth\.uid/);
  assert.doesNotMatch(rules, /allow list:\s*if isSignedIn\(\);/);
  assert.doesNotMatch(rules, /allow read:\s*if isSignedIn\(\);/);
});

test('GradeCategory catalog and per-class gradeCategoryIds rules are hardened and Admin-controlled', () => {
  const rules = readActiveRules();
  assert.match(rules, /function isValidGradeCategory\(data\)/);
  assert.match(rules, /match \/gradeCategories\/\{categoryId\}/);
  assert.match(rules, /data\.gradeCategoryIds is list && data\.gradeCategoryIds\.size\(\) <= 20/);
  assert.match(rules, /resource\.data\.status == 'active'/);
});

test('TeachingPlanItem rules enforce validation blueprint, immutable session keys, and Admin-only writes', () => {
  const rules = readActiveRules();
  assert.match(rules, /function isValidTeachingPlan\(data\)/);
  assert.match(rules, /match \/teachingPlans\/\{planId\}/);
  assert.match(rules, /data\.pageRange is string && data\.pageRange\.size\(\) >= 1 && data\.pageRange\.size\(\) <= 40/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['weekLabel', 'textbook', 'lessonTitle', 'pageRange', 'objectives', 'updatedAt'\]\)/);
});


