import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLocalizedAcademicRank,
  getLocalizedAttendanceStatus,
  getLocalizedDayLabel,
  getLocalizedRoleLabel,
  getLocalizedSessionLabel,
  getNextLanguage,
  normalizeLanguage,
  translate,
  TRANSLATIONS,
  type TranslationKey,
} from './i18n';

test('TRANSLATIONS.vi and TRANSLATIONS.en maintain 100% key parity with non-empty values', () => {
  const viKeys = Object.keys(TRANSLATIONS.vi).sort();
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  assert.deepEqual(enKeys, viKeys);

  for (const key of viKeys as TranslationKey[]) {
    assert.ok(TRANSLATIONS.vi[key].trim().length > 0, `Empty vi translation for ${key}`);
    assert.ok(TRANSLATIONS.en[key].trim().length > 0, `Empty en translation for ${key}`);
  }
});

test('normalizeLanguage and getNextLanguage handle valid and invalid values safely', () => {
  assert.equal(normalizeLanguage('en'), 'en');
  assert.equal(normalizeLanguage('vi'), 'vi');
  assert.equal(normalizeLanguage('fr'), 'vi');
  assert.equal(normalizeLanguage(null), 'vi');

  assert.equal(getNextLanguage('vi'), 'en');
  assert.equal(getNextLanguage('en'), 'vi');
});

test('translate interpolates placeholders accurately in both Vietnamese and English', () => {
  assert.equal(
    translate('vi', 'tp.expandRoadmap', { count: 4 }),
    'Xem lộ trình nhiều tuần (4 buổi)',
  );
  assert.equal(
    translate('en', 'tp.expandRoadmap', { count: 4 }),
    'View multi-week roadmap (4 sessions)',
  );
  assert.equal(
    translate('en', 'shell.portalPrefix', { role: 'Foreign Teacher' }),
    'Foreign Teacher Portal',
  );
});

test('localized date/session/status/role/rank helpers switch cleanly between vi and en', () => {
  assert.equal(getLocalizedDayLabel(1, 'vi'), 'Thứ 2');
  assert.equal(getLocalizedDayLabel(1, 'en'), 'Monday');
  assert.equal(getLocalizedSessionLabel('morning', 'vi'), 'Buổi sáng');
  assert.equal(getLocalizedSessionLabel('morning', 'en'), 'Morning');
  assert.equal(getLocalizedAttendanceStatus('excused', 'en'), 'Excused');
  assert.equal(getLocalizedRoleLabel('teacher', 'en'), 'Foreign Teacher');
  assert.equal(getLocalizedAcademicRank('Giỏi', 'en'), 'Excellent');
});
