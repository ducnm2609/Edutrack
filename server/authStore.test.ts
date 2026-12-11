import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  AuthStore,
  hashPassword,
  normalizeUsername,
  validateAccountInput,
  verifyPassword,
} from './authStore';

function createTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'edutrack-auth-test-'));
}

describe('authStore password hashing & input validation', () => {
  it('hashes passwords with unique per-user salts and verifies accurately', () => {
    const first = hashPassword('SecretPass123');
    const second = hashPassword('SecretPass123');
    assert.notEqual(first.salt, second.salt);
    assert.notEqual(first.hash, second.hash);
    assert.equal(verifyPassword('SecretPass123', first.salt, first.hash), true);
    assert.equal(verifyPassword('WrongPass123', first.salt, first.hash), false);
  });

  it('validates required fields and allows optional phone and email to be blank', () => {
    const validMinimal = validateAccountInput({
      lastName: 'Nguyễn',
      firstName: 'An',
      phone: '',
      email: '',
      username: 'teacher.an',
      password: 'Password1!',
      role: 'teacher',
    });
    assert.equal(validMinimal.valid, true);
    assert.deepEqual(validMinimal.errors, {});

    const validFull = validateAccountInput({
      lastName: 'Trần',
      firstName: 'Minh',
      phone: '0912 345 678',
      email: 'minh.tran@example.com',
      username: 'parent_minh-01',
      password: 'Password1!',
      role: 'parent',
    });
    assert.equal(validFull.valid, true);

    const invalid = validateAccountInput({
      lastName: '',
      firstName: '',
      phone: '123',
      email: 'not-an-email',
      username: 'a!',
      password: '123',
      role: 'invalid' as 'admin',
    });
    assert.equal(invalid.valid, false);
    assert.ok(invalid.errors.lastName);
    assert.ok(invalid.errors.firstName);
    assert.ok(invalid.errors.phone);
    assert.ok(invalid.errors.email);
    assert.ok(invalid.errors.username);
    assert.ok(invalid.errors.password);
    assert.ok(invalid.errors.role);
  });

  it('normalizes usernames to trimmed lowercase', () => {
    assert.equal(normalizeUsername('  Admin.VN  '), 'admin.vn');
  });
});

describe('AuthStore lifecycle, bootstrap lock, RBAC & security', () => {
  it('supports atomic one-time first-run admin bootstrap and locks immediately afterward', () => {
    const dir = createTempDir();
    try {
      const store = new AuthStore({ dataDir: dir });
      assert.equal(store.getAuthStatus().needsAdminSetup, true);
      assert.equal(store.getAuthStatus().hasEnvAdmin, false);

      const boot = store.bootstrapFirstAdmin({
        lastName: 'Nguyễn',
        firstName: 'Minh Đức',
        username: 'admin.main',
        password: 'StrongPassword99!',
      });
      assert.equal(boot.ok, true);
      if (!boot.ok) return;
      assert.equal(boot.user.role, 'admin');
      assert.equal(boot.user.displayName, 'Nguyễn Minh Đức');
      assert.equal('passwordHash' in boot.user, false);
      assert.equal('passwordSalt' in boot.user, false);

      // Immediately locked against a second bootstrap attempt
      assert.equal(store.getAuthStatus().needsAdminSetup, false);
      const secondBoot = store.bootstrapFirstAdmin({
        lastName: 'Attacker',
        firstName: 'User',
        username: 'attacker',
        password: 'Password123!',
      });
      assert.equal(secondBoot.ok, false);
      if (!secondBoot.ok) {
        assert.equal(secondBoot.status, 409);
        assert.equal(secondBoot.code, 'BOOTSTRAP_LOCKED');
      }

      // Persisted on disk with hashed password only (zero plaintext password)
      const persistedRaw = fs.readFileSync(path.join(dir, 'accounts.json'), 'utf8');
      assert.equal(persistedRaw.includes('StrongPassword99!'), false);

      // Reloading store from disk preserves the account and login works
      const reloaded = new AuthStore({ dataDir: dir });
      assert.equal(reloaded.getAuthStatus().needsAdminSetup, false);
      const loginOk = reloaded.authenticateLogin({
        username: 'ADMIN.MAIN',
        password: 'StrongPassword99!',
        expectedRole: 'admin',
      });
      assert.equal(loginOk.ok, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('honors ADMIN_PASSWORD env override and prevents bootstrap overwrite', () => {
    const dir = createTempDir();
    try {
      const store = new AuthStore({
        dataDir: dir,
        envAdminUsername: 'superadmin',
        envAdminPassword: 'EnvSecretPassword!',
      });
      assert.equal(store.getAuthStatus().hasEnvAdmin, true);
      assert.equal(store.getAuthStatus().needsAdminSetup, false);

      const boot = store.bootstrapFirstAdmin({
        lastName: 'Test',
        firstName: 'Admin',
        username: 'other',
        password: 'Password123!',
      });
      assert.equal(boot.ok, false);

      const loginOk = store.authenticateLogin({
        username: 'superadmin',
        password: 'EnvSecretPassword!',
        expectedRole: 'admin',
      });
      assert.equal(loginOk.ok, true);

      const wrongPortal = store.authenticateLogin({
        username: 'superadmin',
        password: 'EnvSecretPassword!',
        expectedRole: 'teacher',
      });
      assert.equal(wrongPortal.ok, false);
      if (!wrongPortal.ok) {
        assert.equal(wrongPortal.code, 'ROLE_MISMATCH');
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('creates teacher/parent accounts, prevents duplicates, enforces portal role & active status, and revokes tokens', () => {
    const dir = createTempDir();
    try {
      let currentTime = 1_700_000_000_000;
      const store = new AuthStore({ dataDir: dir, now: () => currentTime });

      const boot = store.bootstrapFirstAdmin({
        lastName: 'Admin',
        firstName: 'Root',
        username: 'rootadmin',
        password: 'AdminPassword1!',
      });
      assert.equal(boot.ok, true);
      if (!boot.ok) return;

      const createdTeacher = store.createAccount(
        {
          lastName: 'Thompson',
          firstName: 'David',
          phone: '',
          email: '',
          username: 'david.uk',
          password: 'TeacherPass1!',
          role: 'teacher',
          linkedTeacherUid: 'demo_teacher_01',
        },
        boot.user.username,
      );
      assert.equal(createdTeacher.ok, true);
      if (!createdTeacher.ok) return;
      assert.equal(createdTeacher.account.phone, '');
      assert.equal(createdTeacher.account.email, '');
      assert.equal(createdTeacher.account.linkedTeacherUid, 'demo_teacher_01');

      // Duplicate username rejected (case-insensitive)
      const dup = store.createAccount(
        {
          lastName: 'Other',
          firstName: 'Teacher',
          username: 'DAVID.UK',
          password: 'TeacherPass2!',
          role: 'teacher',
        },
        boot.user.username,
      );
      assert.equal(dup.ok, false);
      if (!dup.ok) {
        assert.equal(dup.status, 409);
        assert.equal(dup.code, 'USERNAME_EXISTS');
      }

      // Role portal mismatch rejected
      const wrongPortal = store.authenticateLogin({
        username: 'david.uk',
        password: 'TeacherPass1!',
        expectedRole: 'admin',
      });
      assert.equal(wrongPortal.ok, false);
      if (!wrongPortal.ok) {
        assert.equal(wrongPortal.status, 403);
        assert.equal(wrongPortal.code, 'ROLE_MISMATCH');
      }

      // Valid teacher login + token verify + revoke
      const teacherLogin = store.authenticateLogin({
        username: 'david.uk',
        password: 'TeacherPass1!',
        expectedRole: 'teacher',
      });
      assert.equal(teacherLogin.ok, true);
      if (!teacherLogin.ok) return;

      const verified = store.verifySessionToken(teacherLogin.token);
      assert.ok(verified);
      assert.equal(verified?.user.username, 'david.uk');

      store.revokeSessionToken(teacherLogin.token);
      assert.equal(store.verifySessionToken(teacherLogin.token), null);

      // Deactivating teacher blocks login & invalidates active sessions
      const teacherLogin2 = store.authenticateLogin({
        username: 'david.uk',
        password: 'TeacherPass1!',
        expectedRole: 'teacher',
      });
      assert.equal(teacherLogin2.ok, true);
      if (!teacherLogin2.ok) return;

      const toggled = store.toggleAccountStatus(createdTeacher.account.id, boot.user.id);
      assert.equal(toggled.ok, true);
      assert.equal(store.verifySessionToken(teacherLogin2.token), null);

      const inactiveLogin = store.authenticateLogin({
        username: 'david.uk',
        password: 'TeacherPass1!',
        expectedRole: 'teacher',
      });
      assert.equal(inactiveLogin.ok, false);
      if (!inactiveLogin.ok) {
        assert.equal(inactiveLogin.code, 'ACCOUNT_INACTIVE');
      }

      // Reset password works after re-enabling
      store.toggleAccountStatus(createdTeacher.account.id, boot.user.id);
      const reset = store.resetAccountPassword(createdTeacher.account.id, 'NewPass2026!');
      assert.equal(reset.ok, true);

      const oldPassFail = store.authenticateLogin({
        username: 'david.uk',
        password: 'TeacherPass1!',
        expectedRole: 'teacher',
      });
      assert.equal(oldPassFail.ok, false);

      const newPassOk = store.authenticateLogin({
        username: 'david.uk',
        password: 'NewPass2026!',
        expectedRole: 'teacher',
      });
      assert.equal(newPassOk.ok, true);

      // Cannot lock or delete self
      const selfLock = store.toggleAccountStatus(boot.user.id, boot.user.id);
      assert.equal(selfLock.ok, false);
      const selfDelete = store.deleteAccount(boot.user.id, boot.user.id);
      assert.equal(selfDelete.ok, false);

      // Token expires after 12h
      if (newPassOk.ok) {
        currentTime += 13 * 60 * 60 * 1000;
        assert.equal(store.verifySessionToken(newPassOk.token), null);
      }

      // Sanitized listing never exposes password hashes
      const list = store.listAccounts();
      assert.equal(list.length, 2);
      for (const acc of list) {
        assert.equal('passwordHash' in acc, false);
        assert.equal('passwordSalt' in acc, false);
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('authenticates admin, teacher, and parent via unified login without expectedRole', () => {
    const dir = createTempDir();
    try {
      const store = new AuthStore({ dataDir: dir });
      const boot = store.bootstrapFirstAdmin({
        lastName: 'Nguyễn',
        firstName: 'Admin',
        username: 'admin.one',
        password: 'AdminPassword1!',
      });
      assert.equal(boot.ok, true);
      if (!boot.ok) return;

      store.createAccount(
        {
          lastName: 'Jenkins',
          firstName: 'Sarah',
          username: 'gv.sarah',
          password: 'TeacherPassword1!',
          role: 'teacher',
        },
        boot.user.username,
      );
      store.createAccount(
        {
          lastName: 'Phùng',
          firstName: 'Hùng',
          username: 'ph.hung',
          password: 'ParentPassword1!',
          role: 'parent',
          linkedStudentCode: 'HS2026-001',
        },
        boot.user.username,
      );

      const adminLogin = store.authenticateLogin({
        username: 'admin.one',
        password: 'AdminPassword1!',
      });
      assert.equal(adminLogin.ok, true);
      if (adminLogin.ok) assert.equal(adminLogin.user.role, 'admin');

      const teacherLogin = store.authenticateLogin({
        username: 'gv.sarah',
        password: 'TeacherPassword1!',
      });
      assert.equal(teacherLogin.ok, true);
      if (teacherLogin.ok) assert.equal(teacherLogin.user.role, 'teacher');

      const parentLogin = store.authenticateLogin({
        username: 'ph.hung',
        password: 'ParentPassword1!',
      });
      assert.equal(parentLogin.ok, true);
      if (parentLogin.ok) assert.equal(parentLogin.user.role, 'parent');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
