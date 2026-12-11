import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type AccountRole = 'admin' | 'teacher' | 'parent';
export type AccountStatus = 'active' | 'inactive';

export interface StoredUserAccount {
  id: string;
  username: string;
  lastName: string;
  firstName: string;
  displayName: string;
  phone: string;
  email: string;
  role: AccountRole;
  status: AccountStatus;
  linkedTeacherUid?: string;
  linkedStudentCode?: string;
  passwordSalt: string;
  passwordHash: string;
  isBootstrapAdmin?: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUserAccount {
  id: string;
  username: string;
  lastName: string;
  firstName: string;
  displayName: string;
  phone: string;
  email: string;
  role: AccountRole;
  status: AccountStatus;
  linkedTeacherUid?: string;
  linkedStudentCode?: string;
  isEnvAdmin?: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAccountInput {
  lastName: string;
  firstName: string;
  phone?: string;
  email?: string;
  username: string;
  password: string;
  role: AccountRole;
  linkedTeacherUid?: string;
  linkedStudentCode?: string;
}

export interface BootstrapAdminInput {
  lastName: string;
  firstName: string;
  phone?: string;
  email?: string;
  username: string;
  password: string;
}

export interface AuthStatusInfo {
  hasEnvAdmin: boolean;
  needsAdminSetup: boolean;
  envAdminUsernameHint?: string;
}

export interface SessionTokenPayload {
  sub: string;
  username: string;
  role: AccountRole;
  iat: number;
  exp: number;
  jti: string;
}

export interface AuthStoreError {
  ok: false;
  status: number;
  code:
    | 'VALIDATION_ERROR'
    | 'USERNAME_EXISTS'
    | 'BOOTSTRAP_LOCKED'
    | 'INVALID_CREDENTIALS'
    | 'ACCOUNT_INACTIVE'
    | 'ROLE_MISMATCH'
    | 'NOT_FOUND'
    | 'FORBIDDEN_ACTION'
    | 'RATE_LIMITED';
  message: string;
  fieldErrors?: Record<string, string>;
}

export type AuthStoreResult<T> = ({ ok: true } & T) | AuthStoreError;

const USERNAME_PATTERN = /^[a-z0-9._-]{3,40}$/;
const PHONE_PATTERN = /^[0-9+\-\s().]{8,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_ROLES = new Set<AccountRole>(['admin', 'teacher', 'parent']);
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const SCRYPT_KEY_LEN = 64;
const DUMMY_SALT = '00112233445566778899aabbccddeeff';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function normalizeUsername(raw: string): string {
  return String(raw ?? '').trim().toLowerCase();
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN, SCRYPT_PARAMS);
  return { salt, hash: derived.toString('hex') };
}

export function verifyPassword(password: string, salt: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN, SCRYPT_PARAMS);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function validateAccountInput(
  input: Partial<CreateAccountInput>,
  options?: { requireRole?: boolean },
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const lastName = String(input.lastName ?? '').trim();
  const firstName = String(input.firstName ?? '').trim();
  const phone = String(input.phone ?? '').trim();
  const email = String(input.email ?? '').trim();
  const username = normalizeUsername(String(input.username ?? ''));
  const password = String(input.password ?? '');

  if (!lastName) {
    errors.lastName = 'Vui lòng nhập Họ.';
  } else if (lastName.length > 60) {
    errors.lastName = 'Họ không được vượt quá 60 ký tự.';
  }

  if (!firstName) {
    errors.firstName = 'Vui lòng nhập Tên.';
  } else if (firstName.length > 60) {
    errors.firstName = 'Tên không được vượt quá 60 ký tự.';
  }

  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.phone = 'Số điện thoại không hợp lệ (8–20 ký tự số).';
  }

  if (email && (email.length > 200 || !EMAIL_PATTERN.test(email))) {
    errors.email = 'Địa chỉ email không hợp lệ.';
  }

  if (!username) {
    errors.username = 'Vui lòng nhập tên tài khoản.';
  } else if (!USERNAME_PATTERN.test(username)) {
    errors.username =
      'Tên tài khoản từ 3–40 ký tự, chỉ gồm chữ thường, số, dấu chấm (.), gạch dưới (_) hoặc gạch ngang (-).';
  }

  if (!password) {
    errors.password = 'Vui lòng nhập mật khẩu.';
  } else if (password.length < 6) {
    errors.password = 'Mật khẩu phải có ít nhất 6 ký tự.';
  } else if (password.length > 128) {
    errors.password = 'Mật khẩu không được vượt quá 128 ký tự.';
  }

  if (options?.requireRole !== false) {
    if (!input.role || !VALID_ROLES.has(input.role)) {
      errors.role = 'Vui lòng chọn vai trò cổng đăng nhập hợp lệ.';
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validatePasswordOnly(password: string): string | null {
  if (!password || typeof password !== 'string') {
    return 'Vui lòng nhập mật khẩu mới.';
  }
  if (password.length < 6) {
    return 'Mật khẩu phải có ít nhất 6 ký tự.';
  }
  if (password.length > 128) {
    return 'Mật khẩu không được vượt quá 128 ký tự.';
  }
  return null;
}

export function toPublicAccount(account: StoredUserAccount): PublicUserAccount {
  return {
    id: account.id,
    username: account.username,
    lastName: account.lastName,
    firstName: account.firstName,
    displayName: account.displayName,
    phone: account.phone,
    email: account.email,
    role: account.role,
    status: account.status,
    linkedTeacherUid: account.linkedTeacherUid,
    linkedStudentCode: account.linkedStudentCode,
    createdBy: account.createdBy,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

export interface AuthStoreOptions {
  dataDir: string;
  envAdminUsername?: string;
  envAdminPassword?: string;
  sessionSecret?: string;
  now?: () => number;
}

interface PersistedFileSchema {
  version: 1;
  accounts: StoredUserAccount[];
}

interface RateLimitBucket {
  failedTimestamps: number[];
}

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 20;

export class AuthStore {
  private readonly dataDir: string;
  private readonly filePath: string;
  private readonly envAdminUsername: string;
  private readonly envAdminPassword: string;
  private readonly sessionSecret: Buffer;
  private readonly now: () => number;
  private accounts: StoredUserAccount[] = [];
  private revokedJtis = new Map<string, number>();
  private rateLimitBuckets = new Map<string, RateLimitBucket>();

  constructor(options: AuthStoreOptions) {
    this.dataDir = path.resolve(options.dataDir);
    const resolvedFile = path.resolve(this.dataDir, 'accounts.json');
    if (!resolvedFile.startsWith(this.dataDir + path.sep)) {
      throw new Error('Invalid auth storage path outside data directory.');
    }
    this.filePath = resolvedFile;
    this.envAdminUsername = normalizeUsername(options.envAdminUsername || 'admin') || 'admin';
    this.envAdminPassword = String(options.envAdminPassword ?? '').trim();
    this.sessionSecret = options.sessionSecret
      ? crypto.createHash('sha256').update(options.sessionSecret, 'utf8').digest()
      : crypto.randomBytes(32);
    this.now = options.now ?? (() => Date.now());
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.filePath)) {
        this.accounts = [];
        return;
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedFileSchema>;
      if (Array.isArray(parsed.accounts)) {
        this.accounts = parsed.accounts.filter(
          (item): item is StoredUserAccount =>
            Boolean(item && item.id && item.username && item.passwordHash && item.passwordSalt),
        );
      }
    } catch {
      this.accounts = [];
    }
  }

  private persistToDisk(): void {
    fs.mkdirSync(this.dataDir, { recursive: true, mode: 0o700 });
    const tmpPath = `${this.filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    const payload: PersistedFileSchema = {
      version: 1,
      accounts: this.accounts,
    };
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tmpPath, this.filePath);
  }

  private buildEnvAdminAccount(): PublicUserAccount {
    const nowIso = new Date(this.now()).toISOString();
    return {
      id: 'env_admin',
      username: this.envAdminUsername,
      lastName: 'Quản trị',
      firstName: 'Hệ thống',
      displayName: 'Quản trị Hệ thống',
      phone: '',
      email: '',
      role: 'admin',
      status: 'active',
      isEnvAdmin: true,
      createdBy: 'system',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  hasEnvAdmin(): boolean {
    return this.envAdminPassword.length > 0;
  }

  getAuthStatus(): AuthStatusInfo {
    const hasEnv = this.hasEnvAdmin();
    const storedAdmins = this.accounts.filter((a) => a.role === 'admin' && a.status === 'active');
    return {
      hasEnvAdmin: hasEnv,
      needsAdminSetup: !hasEnv && storedAdmins.length === 0,
      envAdminUsernameHint: hasEnv ? this.envAdminUsername : undefined,
    };
  }

  signSessionToken(user: PublicUserAccount): string {
    const iat = this.now();
    const payload: SessionTokenPayload = {
      sub: user.id,
      username: user.username,
      role: user.role,
      iat,
      exp: iat + SESSION_TTL_MS,
      jti: crypto.randomBytes(16).toString('hex'),
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(encodedPayload)
      .digest('base64url');
    return `${encodedPayload}.${signature}`;
  }

  verifySessionToken(token: string): { user: PublicUserAccount; payload: SessionTokenPayload } | null {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, signature] = parts;
    if (!encodedPayload || !signature) return null;

    const expectedSig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(encodedPayload)
      .digest('base64url');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    let payload: SessionTokenPayload;
    try {
      payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as SessionTokenPayload;
    } catch {
      return null;
    }

    const currentTime = this.now();
    if (!payload.exp || currentTime > payload.exp || !payload.jti || !payload.sub) {
      return null;
    }
    this.pruneRevokedTokens(currentTime);
    if (this.revokedJtis.has(payload.jti)) {
      return null;
    }

    if (payload.sub === 'env_admin') {
      if (!this.hasEnvAdmin()) return null;
      return { user: this.buildEnvAdminAccount(), payload };
    }

    const account = this.accounts.find((a) => a.id === payload.sub);
    if (!account || account.status !== 'active' || account.role !== payload.role) {
      return null;
    }
    return { user: toPublicAccount(account), payload };
  }

  revokeSessionToken(token: string): void {
    const verified = this.verifySessionToken(token);
    if (!verified) return;
    this.revokedJtis.set(verified.payload.jti, verified.payload.exp);
  }

  private pruneRevokedTokens(currentTime: number): void {
    for (const [jti, exp] of this.revokedJtis.entries()) {
      if (currentTime > exp) {
        this.revokedJtis.delete(jti);
      }
    }
  }

  private checkRateLimit(rateKey: string): boolean {
    const currentTime = this.now();
    const bucket = this.rateLimitBuckets.get(rateKey);
    if (!bucket) return true;
    bucket.failedTimestamps = bucket.failedTimestamps.filter(
      (ts) => currentTime - ts < RATE_LIMIT_WINDOW_MS,
    );
    if (bucket.failedTimestamps.length === 0) {
      this.rateLimitBuckets.delete(rateKey);
      return true;
    }
    return bucket.failedTimestamps.length < RATE_LIMIT_MAX_ATTEMPTS;
  }

  private recordFailedAttempt(rateKey: string): void {
    const currentTime = this.now();
    const bucket = this.rateLimitBuckets.get(rateKey) ?? { failedTimestamps: [] };
    bucket.failedTimestamps = bucket.failedTimestamps.filter(
      (ts) => currentTime - ts < RATE_LIMIT_WINDOW_MS,
    );
    bucket.failedTimestamps.push(currentTime);
    this.rateLimitBuckets.set(rateKey, bucket);
  }

  private clearFailedAttempts(rateKey: string): void {
    this.rateLimitBuckets.delete(rateKey);
  }

  bootstrapFirstAdmin(
    input: BootstrapAdminInput,
  ): AuthStoreResult<{ token: string; user: PublicUserAccount }> {
    const status = this.getAuthStatus();
    if (!status.needsAdminSetup) {
      return {
        ok: false,
        status: 409,
        code: 'BOOTSTRAP_LOCKED',
        message: 'Tài khoản quản trị ban đầu đã được thiết lập. Vui lòng đăng nhập bằng tài khoản quản trị viên.',
      };
    }

    const validation = validateAccountInput(
      { ...input, role: 'admin' },
      { requireRole: true },
    );
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        code: 'VALIDATION_ERROR',
        message: Object.values(validation.errors)[0] || 'Thông tin tài khoản chưa hợp lệ.',
        fieldErrors: validation.errors,
      };
    }

    const normalizedUsername = normalizeUsername(input.username);
    if (this.accounts.some((a) => a.username === normalizedUsername)) {
      return {
        ok: false,
        status: 409,
        code: 'USERNAME_EXISTS',
        message: `Tên tài khoản "${normalizedUsername}" đã tồn tại.`,
        fieldErrors: { username: `Tên tài khoản "${normalizedUsername}" đã tồn tại.` },
      };
    }

    const lastName = input.lastName.trim();
    const firstName = input.firstName.trim();
    const nowIso = new Date(this.now()).toISOString();
    const { salt, hash } = hashPassword(input.password);

    const newAdmin: StoredUserAccount = {
      id: `acc_${this.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
      username: normalizedUsername,
      lastName,
      firstName,
      displayName: `${lastName} ${firstName}`.trim(),
      phone: String(input.phone ?? '').trim(),
      email: String(input.email ?? '').trim(),
      role: 'admin',
      status: 'active',
      passwordSalt: salt,
      passwordHash: hash,
      isBootstrapAdmin: true,
      createdBy: 'bootstrap',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.accounts.unshift(newAdmin);
    this.persistToDisk();

    const publicUser = toPublicAccount(newAdmin);
    const token = this.signSessionToken(publicUser);
    return { ok: true, token, user: publicUser };
  }

  authenticateLogin(params: {
    username: string;
    password: string;
    expectedRole?: AccountRole;
    clientKey?: string;
  }): AuthStoreResult<{ token: string; user: PublicUserAccount }> {
    const normalizedUsername = normalizeUsername(params.username);
    const password = String(params.password ?? '');
    const expectedRole = params.expectedRole;

    if (!normalizedUsername || !password || (expectedRole !== undefined && !VALID_ROLES.has(expectedRole))) {
      return {
        ok: false,
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Vui lòng nhập đầy đủ tên tài khoản và mật khẩu.',
      };
    }

    const rateKey = `${params.clientKey || 'local'}:${normalizedUsername}`;
    if (!this.checkRateLimit(rateKey)) {
      return {
        ok: false,
        status: 429,
        code: 'RATE_LIMITED',
        message: 'Bạn đã thử đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.',
      };
    }

    // Environment-configured admin always overrides any local fallback account with the same username
    if (this.hasEnvAdmin() && normalizedUsername === this.envAdminUsername) {
      const passwordMatches = timingSafeStringEqual(password, this.envAdminPassword);
      if (!passwordMatches) {
        this.recordFailedAttempt(rateKey);
        return {
          ok: false,
          status: 401,
          code: 'INVALID_CREDENTIALS',
          message: 'Tên tài khoản hoặc mật khẩu không đúng.',
        };
      }
      if (expectedRole !== undefined && expectedRole !== 'admin') {
        return {
          ok: false,
          status: 403,
          code: 'ROLE_MISMATCH',
          message: 'Tài khoản này thuộc Cổng Quản trị viên. Vui lòng chuyển sang tab Quản trị viên để đăng nhập.',
        };
      }
      this.clearFailedAttempts(rateKey);
      const envAdmin = this.buildEnvAdminAccount();
      return {
        ok: true,
        token: this.signSessionToken(envAdmin),
        user: envAdmin,
      };
    }

    const account = this.accounts.find((a) => a.username === normalizedUsername);
    if (!account) {
      // Constant-work dummy hash to reduce user-enumeration timing signal
      crypto.scryptSync(password, DUMMY_SALT, SCRYPT_KEY_LEN, SCRYPT_PARAMS);
      this.recordFailedAttempt(rateKey);
      return {
        ok: false,
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Tên tài khoản hoặc mật khẩu không đúng.',
      };
    }

    const validPassword = verifyPassword(password, account.passwordSalt, account.passwordHash);
    if (!validPassword) {
      this.recordFailedAttempt(rateKey);
      return {
        ok: false,
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Tên tài khoản hoặc mật khẩu không đúng.',
      };
    }

    if (account.status !== 'active') {
      return {
        ok: false,
        status: 403,
        code: 'ACCOUNT_INACTIVE',
        message: 'Tài khoản này đang bị tạm khóa. Vui lòng liên hệ Quản trị viên.',
      };
    }

    if (expectedRole !== undefined && account.role !== expectedRole) {
      return {
        ok: false,
        status: 403,
        code: 'ROLE_MISMATCH',
        message: 'Tài khoản này không thuộc cổng đăng nhập đang chọn. Vui lòng chọn đúng cổng phân quyền.',
      };
    }

    this.clearFailedAttempts(rateKey);
    const publicUser = toPublicAccount(account);
    return {
      ok: true,
      token: this.signSessionToken(publicUser),
      user: publicUser,
    };
  }

  listAccounts(): PublicUserAccount[] {
    return this.accounts.map(toPublicAccount);
  }

  createAccount(
    input: CreateAccountInput,
    createdBy: string,
  ): AuthStoreResult<{ account: PublicUserAccount }> {
    const validation = validateAccountInput(input, { requireRole: true });
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        code: 'VALIDATION_ERROR',
        message: Object.values(validation.errors)[0] || 'Thông tin tài khoản chưa hợp lệ.',
        fieldErrors: validation.errors,
      };
    }

    const normalizedUsername = normalizeUsername(input.username);
    if (
      (this.hasEnvAdmin() && normalizedUsername === this.envAdminUsername) ||
      this.accounts.some((a) => a.username === normalizedUsername)
    ) {
      return {
        ok: false,
        status: 409,
        code: 'USERNAME_EXISTS',
        message: `Tên tài khoản "${normalizedUsername}" đã tồn tại. Vui lòng chọn tên khác.`,
        fieldErrors: {
          username: `Tên tài khoản "${normalizedUsername}" đã tồn tại.`,
        },
      };
    }

    const lastName = input.lastName.trim();
    const firstName = input.firstName.trim();
    const nowIso = new Date(this.now()).toISOString();
    const { salt, hash } = hashPassword(input.password);

    const record: StoredUserAccount = {
      id: `acc_${this.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
      username: normalizedUsername,
      lastName,
      firstName,
      displayName: `${lastName} ${firstName}`.trim(),
      phone: String(input.phone ?? '').trim(),
      email: String(input.email ?? '').trim(),
      role: input.role,
      status: 'active',
      linkedTeacherUid:
        input.role === 'teacher' && input.linkedTeacherUid?.trim()
          ? input.linkedTeacherUid.trim().slice(0, 80)
          : undefined,
      linkedStudentCode:
        input.role === 'parent' && input.linkedStudentCode?.trim()
          ? input.linkedStudentCode.trim().toUpperCase().slice(0, 40)
          : undefined,
      passwordSalt: salt,
      passwordHash: hash,
      createdBy: createdBy || 'admin',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.accounts.unshift(record);
    this.persistToDisk();

    return { ok: true, account: toPublicAccount(record) };
  }

  toggleAccountStatus(
    accountId: string,
    actingUserId: string,
  ): AuthStoreResult<{ account: PublicUserAccount }> {
    const target = this.accounts.find((a) => a.id === accountId);
    if (!target) {
      return {
        ok: false,
        status: 404,
        code: 'NOT_FOUND',
        message: 'Không tìm thấy tài khoản.',
      };
    }

    if (target.id === actingUserId && target.status === 'active') {
      return {
        ok: false,
        status: 400,
        code: 'FORBIDDEN_ACTION',
        message: 'Không thể tự khóa tài khoản quản trị đang đăng nhập.',
      };
    }

    if (target.role === 'admin' && target.status === 'active' && !this.hasEnvAdmin()) {
      const otherActiveAdmins = this.accounts.filter(
        (a) => a.id !== target.id && a.role === 'admin' && a.status === 'active',
      );
      if (otherActiveAdmins.length === 0) {
        return {
          ok: false,
          status: 400,
          code: 'FORBIDDEN_ACTION',
          message: 'Hệ thống phải giữ ít nhất một tài khoản Quản trị viên đang hoạt động.',
        };
      }
    }

    target.status = target.status === 'active' ? 'inactive' : 'active';
    target.updatedAt = new Date(this.now()).toISOString();
    this.persistToDisk();
    return { ok: true, account: toPublicAccount(target) };
  }

  resetAccountPassword(
    accountId: string,
    newPassword: string,
  ): AuthStoreResult<{ account: PublicUserAccount }> {
    const target = this.accounts.find((a) => a.id === accountId);
    if (!target) {
      return {
        ok: false,
        status: 404,
        code: 'NOT_FOUND',
        message: 'Không tìm thấy tài khoản.',
      };
    }

    const passwordErr = validatePasswordOnly(newPassword);
    if (passwordErr) {
      return {
        ok: false,
        status: 400,
        code: 'VALIDATION_ERROR',
        message: passwordErr,
        fieldErrors: { password: passwordErr },
      };
    }

    const { salt, hash } = hashPassword(newPassword);
    target.passwordSalt = salt;
    target.passwordHash = hash;
    target.updatedAt = new Date(this.now()).toISOString();
    this.persistToDisk();
    return { ok: true, account: toPublicAccount(target) };
  }

  deleteAccount(
    accountId: string,
    actingUserId: string,
  ): AuthStoreResult<{ deletedId: string }> {
    const idx = this.accounts.findIndex((a) => a.id === accountId);
    if (idx === -1) {
      return {
        ok: false,
        status: 404,
        code: 'NOT_FOUND',
        message: 'Không tìm thấy tài khoản.',
      };
    }

    const target = this.accounts[idx];
    if (target.id === actingUserId) {
      return {
        ok: false,
        status: 400,
        code: 'FORBIDDEN_ACTION',
        message: 'Không thể tự xóa tài khoản quản trị đang đăng nhập.',
      };
    }

    if (target.role === 'admin' && target.status === 'active' && !this.hasEnvAdmin()) {
      const otherActiveAdmins = this.accounts.filter(
        (a) => a.id !== target.id && a.role === 'admin' && a.status === 'active',
      );
      if (otherActiveAdmins.length === 0) {
        return {
          ok: false,
          status: 400,
          code: 'FORBIDDEN_ACTION',
          message: 'Không thể xóa tài khoản Quản trị viên hoạt động cuối cùng.',
        };
      }
    }

    this.accounts.splice(idx, 1);
    this.persistToDisk();
    return { ok: true, deletedId: accountId };
  }
}
