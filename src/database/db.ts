import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';

export type MetricType = 'single' | 'dual';
export type VitalStatus = 'normal' | 'low' | 'high';
export type ReportPeriod = '7' | '30' | '90' | 'all';

export interface User {
  id: number;
  name: string;
  email: string;
  age: number;
  blood_group: string;
  emergency_contact: string;
  created_at: string;
}

export interface Condition {
  id: number;
  user_id: number;
  name: string;
  metric_type: MetricType;
  unit: string;
  min_normal: number;
  max_normal: number;
  secondary_min: number | null;
  secondary_max: number | null;
  color_hex: string;
}

export interface ConditionPreset {
  name: string;
  metric_type: MetricType;
  unit: string;
  min_normal: number;
  max_normal: number;
  secondary_min: number | null;
  secondary_max: number | null;
  color_hex: string;
}

export type ConditionTemplate = ConditionPreset;

export interface VitalLog {
  id: number;
  condition_id: number;
  value_1: number;
  value_2: number | null;
  context_tag: string;
  notes: string;
  recorded_at: string;
}

export interface VitalLogWithCondition extends VitalLog {
  condition_name: string;
  condition_unit: string;
  condition_color: string;
  metric_type: MetricType;
  min_normal: number;
  max_normal: number;
  secondary_min: number | null;
  secondary_max: number | null;
}

export interface MedicalDocument {
  id: number;
  user_id: number | null;
  condition_id: number | null;
  title: string;
  file_uri: string;
  file_type: string;
  document_date: string;
}

export interface MedicalDocumentWithCondition extends MedicalDocument {
  condition_name: string | null;
  condition_color: string | null;
}

export interface TrendPoint {
  id: number;
  value_1: number;
  value_2: number | null;
  context_tag: string;
  notes: string;
  recorded_at: string;
  status: VitalStatus;
}

export interface ConditionTrendSummary {
  count: number;
  latest: TrendPoint | null;
  avg_1: number | null;
  min_1: number | null;
  max_1: number | null;
  avg_2: number | null;
  min_2: number | null;
  max_2: number | null;
  in_range_pct: number;
}

export interface ConditionTrendData {
  condition: Condition;
  points: TrendPoint[];
  summary: ConditionTrendSummary;
}

export interface DoctorReportConditionSummary {
  condition: Condition;
  total_readings: number;
  in_range_pct: number;
  avg_1: number | null;
  min_1: number | null;
  max_1: number | null;
  avg_2: number | null;
  min_2: number | null;
  max_2: number | null;
}

export interface DoctorReportPayload {
  user: User;
  generated_at: string;
  timeframe_label: string;
  days: number | null;
  conditions: Condition[];
  condition_summaries: DoctorReportConditionSummary[];
  vital_logs: VitalLogWithCondition[];
  medical_documents: MedicalDocumentWithCondition[];
}

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
  age: number;
  blood_group: string;
  emergency_contact: string;
}

export interface LoginUserInput {
  email: string;
  password: string;
}

export interface UpdateUserInput {
  name: string;
  age: number;
  blood_group: string;
  emergency_contact: string;
}

export interface CreateConditionInput {
  name: string;
  metric_type: MetricType;
  unit: string;
  min_normal: number;
  max_normal: number;
  secondary_min?: number | null;
  secondary_max?: number | null;
  color_hex: string;
}

export interface AddVitalLogInput {
  condition_id: number;
  value_1: number;
  value_2?: number | null;
  context_tag: string;
  notes?: string;
  recorded_at?: string;
}

export interface AddMedicalDocumentInput {
  condition_id: number | null;
  title: string;
  source_uri: string;
  file_name?: string;
  file_type: string;
  document_date: string;
}

export const CONDITION_PRESETS: ConditionPreset[] = [
  {
    name: 'Blood Sugar',
    metric_type: 'single',
    unit: 'mg/dL',
    min_normal: 70,
    max_normal: 140,
    secondary_min: null,
    secondary_max: null,
    color_hex: '#0D9488',
  },
  {
    name: 'Blood Pressure',
    metric_type: 'dual',
    unit: 'mmHg',
    min_normal: 90,
    max_normal: 120,
    secondary_min: 60,
    secondary_max: 80,
    color_hex: '#2563EB',
  },
  {
    name: 'Thyroid TSH',
    metric_type: 'single',
    unit: 'mIU/L',
    min_normal: 0.4,
    max_normal: 4.0,
    secondary_min: null,
    secondary_max: null,
    color_hex: '#7C3AED',
  },
  {
    name: 'Total Cholesterol',
    metric_type: 'single',
    unit: 'mg/dL',
    min_normal: 125,
    max_normal: 200,
    secondary_min: null,
    secondary_max: null,
    color_hex: '#D97706',
  },
  {
    name: 'Uric Acid',
    metric_type: 'single',
    unit: 'mg/dL',
    min_normal: 3.4,
    max_normal: 7.0,
    secondary_min: null,
    secondary_max: null,
    color_hex: '#DB2777',
  },
  {
    name: 'Body Weight',
    metric_type: 'single',
    unit: 'kg',
    min_normal: 55,
    max_normal: 78,
    secondary_min: null,
    secondary_max: null,
    color_hex: '#059669',
  },
];

export const CONTEXT_TAGS = [
  'Fasting',
  'Post-Meal',
  'Resting',
  'Morning',
  'Evening',
  'After Exercise',
] as const;

export const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'] as const;

export const CONDITION_COLOR_PALETTE = [
  '#0D9488',
  '#2563EB',
  '#7C3AED',
  '#D97706',
  '#DB2777',
  '#059669',
  '#DC2626',
  '#4F46E5',
] as const;

export const ACCENT_COLORS = CONDITION_COLOR_PALETTE;

export const REPORT_PERIOD_OPTIONS: Array<{
  key: ReportPeriod;
  label: string;
  days: number | null;
}> = [
  { key: '7', label: 'Last 7 Days', days: 7 },
  { key: '30', label: 'Last 30 Days', days: 30 },
  { key: '90', label: 'Last 90 Days', days: 90 },
  { key: 'all', label: 'All History', days: null },
];

export function formatConditionRange(
  condition: Pick<
    Condition,
    'metric_type' | 'min_normal' | 'max_normal' | 'secondary_min' | 'secondary_max' | 'unit'
  >
): string {
  if (
    condition.metric_type === 'dual' &&
    condition.secondary_min !== null &&
    condition.secondary_max !== null
  ) {
    return `${condition.min_normal}–${condition.max_normal} / ${condition.secondary_min}–${condition.secondary_max} ${condition.unit}`;
  }
  return `${condition.min_normal}–${condition.max_normal} ${condition.unit}`;
}

// --- Pure-TS salted SHA-256 (Hermes-safe, zero extra native modules) ---
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

function utf8ToBytes(str: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i += 1) {
    let code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = ((code - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        i += 1;
      }
    }
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return bytes;
}

function sha256Hex(message: string): string {
  const bytes = utf8ToBytes(message);
  const bitLen = bytes.length * 8;

  bytes.push(0x80);
  while (bytes.length % 64 !== 56) {
    bytes.push(0);
  }

  const hiLen = Math.floor(bitLen / 0x100000000);
  const loLen = bitLen >>> 0;
  bytes.push(
    (hiLen >>> 24) & 0xff,
    (hiLen >>> 16) & 0xff,
    (hiLen >>> 8) & 0xff,
    hiLen & 0xff,
    (loLen >>> 24) & 0xff,
    (loLen >>> 16) & 0xff,
    (loLen >>> 8) & 0xff,
    loLen & 0xff
  );

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Array<number>(64);

  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      const idx = offset + i * 4;
      w[i] =
        ((bytes[idx] << 24) |
          (bytes[idx + 1] << 16) |
          (bytes[idx + 2] << 8) |
          bytes[idx + 3]) >>>
        0;
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

function generateSalt(): string {
  const seed = `${Date.now()}-${Math.random().toString(36)}-${Math.random().toString(36)}`;
  return sha256Hex(seed).slice(0, 24);
}

function stretchDigest(salt: string, password: string): string {
  let digest = sha256Hex(`${salt}:${password}`);
  for (let i = 0; i < 1000; i += 1) {
    digest = sha256Hex(`${digest}:${salt}:${i}`);
  }
  return digest;
}

function hashPassword(password: string): string {
  const salt = generateSalt();
  return `mv1$${salt}$${stretchDigest(salt, password)}`;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length === 3 && parts[0] === 'mv1') {
    const [, salt, expected] = parts;
    return constantTimeEqual(stretchDigest(salt, password), expected);
  }
  return constantTimeEqual(password, storedHash);
}

export function validateEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254 || /[\r\n]/.test(trimmed)) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

// --- Serialized single-queue SQLite engine (Expo Go Android safe) ---
const DB_NAME = 'medivault.db';
const META_CURRENT_USER_ID = 'current_user_id';
const META_SAVED_DOCTOR_EMAIL = 'saved_doctor_email';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initialized = false;
let dbQueue: Promise<unknown> = Promise.resolve();

function enqueueDbTask<T>(task: () => Promise<T>): Promise<T> {
  const next = dbQueue.then(task, task);
  dbQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function getDbRaw(): Promise<SQLite.SQLiteDatabase> {
  if (!dbInstance) {
    dbInstance = await SQLite.openDatabaseAsync(DB_NAME);
  }
  return dbInstance;
}

async function ensureDatabaseInternal(): Promise<SQLite.SQLiteDatabase> {
  const db = await getDbRaw();
  if (initialized) {
    return db;
  }

  await db.execAsync(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT,
      password TEXT,
      age INTEGER NOT NULL,
      blood_group TEXT NOT NULL,
      emergency_contact TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conditions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      metric_type TEXT NOT NULL,
      unit TEXT NOT NULL,
      min_normal REAL NOT NULL,
      max_normal REAL NOT NULL,
      secondary_min REAL,
      secondary_max REAL,
      color_hex TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS vital_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      condition_id INTEGER NOT NULL,
      value_1 REAL NOT NULL,
      value_2 REAL,
      context_tag TEXT NOT NULL,
      notes TEXT,
      recorded_at TEXT NOT NULL,
      FOREIGN KEY (condition_id) REFERENCES conditions (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS medical_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      condition_id INTEGER,
      title TEXT NOT NULL,
      file_uri TEXT NOT NULL,
      file_type TEXT NOT NULL,
      document_date TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (condition_id) REFERENCES conditions (id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  const userCols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(users);');
  const userColNames = new Set(userCols.map((c) => c.name));
  if (!userColNames.has('email')) {
    await db.execAsync('ALTER TABLE users ADD COLUMN email TEXT;');
  }
  if (!userColNames.has('password')) {
    await db.execAsync('ALTER TABLE users ADD COLUMN password TEXT;');
  }
  await db.execAsync(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users (LOWER(email)) WHERE email IS NOT NULL AND email != '';"
  );

  const docCols = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(medical_documents);'
  );
  const docColNames = new Set(docCols.map((c) => c.name));
  if (!docColNames.has('user_id')) {
    await db.execAsync('ALTER TABLE medical_documents ADD COLUMN user_id INTEGER;');
  }

  initialized = true;
  return db;
}

async function setMetaValue(
  db: SQLite.SQLiteDatabase,
  key: string,
  value: string | null
): Promise<void> {
  if (value === null) {
    await db.runAsync('DELETE FROM app_meta WHERE key = ?;', [key]);
    return;
  }
  await db.runAsync(
    'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
    [key, value]
  );
}

async function getMetaValue(db: SQLite.SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string | null }>(
    'SELECT value FROM app_meta WHERE key = ?;',
    [key]
  );
  return row?.value ?? null;
}

async function getCurrentUserIdInternal(db: SQLite.SQLiteDatabase): Promise<number | null> {
  const raw = await getMetaValue(db, META_CURRENT_USER_ID);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function mapPublicUser(row: {
  id: number;
  name: string;
  email: string | null;
  age: number;
  blood_group: string;
  emergency_contact: string;
  created_at: string;
}): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email ?? '',
    age: row.age,
    blood_group: row.blood_group,
    emergency_contact: row.emergency_contact,
    created_at: row.created_at,
  };
}

export async function initDatabase(): Promise<void> {
  return enqueueDbTask(async () => {
    await ensureDatabaseInternal();
  });
}

export async function registerUser(input: RegisterUserInput): Promise<User> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();

    const cleanName = input.name.trim();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanContact = input.emergency_contact.trim();

    if (!cleanName) {
      throw new Error('Please enter your full name.');
    }
    if (!validateEmail(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (!input.password || input.password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    if (!Number.isFinite(input.age) || input.age < 1 || input.age > 120) {
      throw new Error('Please enter a valid age between 1 and 120.');
    }
    if (!cleanContact) {
      throw new Error('Please enter an emergency contact.');
    }

    const existing = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM users WHERE LOWER(email) = ?;',
      [cleanEmail]
    );
    if (existing) {
      throw new Error('An account with this email already exists. Please log in.');
    }

    const now = new Date().toISOString();
    const hashed = hashPassword(input.password);

    const insertUser = await db.runAsync(
      `INSERT INTO users (name, email, password, age, blood_group, emergency_contact, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [cleanName, cleanEmail, hashed, Math.round(input.age), input.blood_group, cleanContact, now]
    );

    const userId = insertUser.lastInsertRowId;

    const defaults = CONDITION_PRESETS.slice(0, 2);
    for (const preset of defaults) {
      await db.runAsync(
        `INSERT INTO conditions
          (user_id, name, metric_type, unit, min_normal, max_normal, secondary_min, secondary_max, color_hex)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          userId,
          preset.name,
          preset.metric_type,
          preset.unit,
          preset.min_normal,
          preset.max_normal,
          preset.secondary_min,
          preset.secondary_max,
          preset.color_hex,
        ]
      );
    }

    await setMetaValue(db, META_CURRENT_USER_ID, String(userId));

    const created = await db.getFirstAsync<{
      id: number;
      name: string;
      email: string | null;
      age: number;
      blood_group: string;
      emergency_contact: string;
      created_at: string;
    }>(
      'SELECT id, name, email, age, blood_group, emergency_contact, created_at FROM users WHERE id = ?;',
      [userId]
    );

    if (!created) {
      throw new Error('Could not load created account.');
    }
    return mapPublicUser(created);
  });
}

export async function loginUser(input: LoginUserInput): Promise<User> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();

    const cleanEmail = input.email.trim().toLowerCase();
    if (!validateEmail(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (!input.password) {
      throw new Error('Please enter your password.');
    }

    const row = await db.getFirstAsync<{
      id: number;
      name: string;
      email: string | null;
      password: string | null;
      age: number;
      blood_group: string;
      emergency_contact: string;
      created_at: string;
    }>(
      'SELECT id, name, email, password, age, blood_group, emergency_contact, created_at FROM users WHERE LOWER(email) = ?;',
      [cleanEmail]
    );

    if (!row || !verifyPassword(input.password, row.password)) {
      throw new Error('Incorrect email or password.');
    }

    await setMetaValue(db, META_CURRENT_USER_ID, String(row.id));
    return mapPublicUser(row);
  });
}

export async function logoutUser(): Promise<void> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    await setMetaValue(db, META_CURRENT_USER_ID, null);
  });
}

export async function getCurrentUser(): Promise<User | null> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    const currentId = await getCurrentUserIdInternal(db);
    if (!currentId) return null;

    const row = await db.getFirstAsync<{
      id: number;
      name: string;
      email: string | null;
      age: number;
      blood_group: string;
      emergency_contact: string;
      created_at: string;
    }>(
      'SELECT id, name, email, age, blood_group, emergency_contact, created_at FROM users WHERE id = ?;',
      [currentId]
    );

    if (!row) {
      await setMetaValue(db, META_CURRENT_USER_ID, null);
      return null;
    }
    return mapPublicUser(row);
  });
}

export async function getPrimaryUser(): Promise<User | null> {
  return getCurrentUser();
}

export async function updateUser(id: number, data: UpdateUserInput): Promise<User> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    const cleanName = data.name.trim();
    const cleanContact = data.emergency_contact.trim();

    if (!cleanName) {
      throw new Error('Name cannot be empty.');
    }
    if (!Number.isFinite(data.age) || data.age < 1 || data.age > 120) {
      throw new Error('Please enter a valid age.');
    }

    await db.runAsync(
      `UPDATE users
       SET name = ?, age = ?, blood_group = ?, emergency_contact = ?
       WHERE id = ?;`,
      [cleanName, Math.round(data.age), data.blood_group, cleanContact, id]
    );

    const updated = await db.getFirstAsync<{
      id: number;
      name: string;
      email: string | null;
      age: number;
      blood_group: string;
      emergency_contact: string;
      created_at: string;
    }>(
      'SELECT id, name, email, age, blood_group, emergency_contact, created_at FROM users WHERE id = ?;',
      [id]
    );

    if (!updated) {
      throw new Error('Profile not found.');
    }
    return mapPublicUser(updated);
  });
}

export async function getSavedDoctorEmail(): Promise<string> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    return (await getMetaValue(db, META_SAVED_DOCTOR_EMAIL)) ?? '';
  });
}

export async function saveDoctorEmail(email: string): Promise<void> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    const clean = email.trim();
    await setMetaValue(db, META_SAVED_DOCTOR_EMAIL, clean || null);
  });
}

export async function getConditions(userId: number): Promise<Condition[]> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    return db.getAllAsync<Condition>(
      `SELECT id, user_id, name, metric_type, unit, min_normal, max_normal, secondary_min, secondary_max, color_hex
       FROM conditions
       WHERE user_id = ?
       ORDER BY id ASC;`,
      [userId]
    );
  });
}

export async function createCondition(
  userId: number,
  input: CreateConditionInput
): Promise<Condition> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    const cleanName = input.name.trim();
    const cleanUnit = input.unit.trim();

    if (!cleanName || !cleanUnit) {
      throw new Error('Condition name and unit are required.');
    }
    if (input.min_normal >= input.max_normal) {
      throw new Error('Target minimum must be less than target maximum.');
    }
    if (
      input.metric_type === 'dual' &&
      (input.secondary_min == null ||
        input.secondary_max == null ||
        input.secondary_min >= input.secondary_max)
    ) {
      throw new Error('Secondary minimum must be less than secondary maximum.');
    }

    const res = await db.runAsync(
      `INSERT INTO conditions
        (user_id, name, metric_type, unit, min_normal, max_normal, secondary_min, secondary_max, color_hex)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        userId,
        cleanName,
        input.metric_type,
        cleanUnit,
        input.min_normal,
        input.max_normal,
        input.metric_type === 'dual' ? (input.secondary_min ?? null) : null,
        input.metric_type === 'dual' ? (input.secondary_max ?? null) : null,
        input.color_hex || '#0D9488',
      ]
    );

    const created = await db.getFirstAsync<Condition>(
      `SELECT id, user_id, name, metric_type, unit, min_normal, max_normal, secondary_min, secondary_max, color_hex
       FROM conditions
       WHERE id = ?;`,
      [res.lastInsertRowId]
    );
    if (!created) {
      throw new Error('Failed to create condition.');
    }
    return created;
  });
}

export async function deleteCondition(conditionId: number): Promise<void> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    await db.runAsync('DELETE FROM vital_logs WHERE condition_id = ?;', [conditionId]);
    await db.runAsync('UPDATE medical_documents SET condition_id = NULL WHERE condition_id = ?;', [
      conditionId,
    ]);
    await db.runAsync('DELETE FROM conditions WHERE id = ?;', [conditionId]);
  });
}

export function evaluateVitalStatus(
  condition: Pick<
    Condition,
    'metric_type' | 'min_normal' | 'max_normal' | 'secondary_min' | 'secondary_max' | 'unit'
  >,
  value1: number,
  value2: number | null
): VitalStatus {
  const highPrimary = value1 > condition.max_normal;
  const lowPrimary = value1 < condition.min_normal;

  let highSecondary = false;
  let lowSecondary = false;
  if (
    condition.metric_type === 'dual' &&
    value2 !== null &&
    condition.secondary_min !== null &&
    condition.secondary_max !== null
  ) {
    highSecondary = value2 > condition.secondary_max;
    lowSecondary = value2 < condition.secondary_min;
  }

  if (highPrimary || highSecondary) return 'high';
  if (lowPrimary || lowSecondary) return 'low';
  return 'normal';
}

export async function addVitalLog(input: AddVitalLogInput): Promise<VitalLog> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    const recordedAt = input.recorded_at || new Date().toISOString();

    const res = await db.runAsync(
      `INSERT INTO vital_logs (condition_id, value_1, value_2, context_tag, notes, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?);`,
      [
        input.condition_id,
        input.value_1,
        input.value_2 ?? null,
        input.context_tag || 'Resting',
        (input.notes ?? '').trim(),
        recordedAt,
      ]
    );

    const created = await db.getFirstAsync<VitalLog>(
      `SELECT id, condition_id, value_1, value_2, context_tag, notes, recorded_at
       FROM vital_logs
       WHERE id = ?;`,
      [res.lastInsertRowId]
    );
    if (!created) {
      throw new Error('Could not save reading.');
    }
    return created;
  });
}

export async function getVitalLogs(
  conditionId?: number,
  limit = 100
): Promise<VitalLogWithCondition[]> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    const currentUserId = await getCurrentUserIdInternal(db);
    if (!currentUserId) return [];

    if (conditionId) {
      return db.getAllAsync<VitalLogWithCondition>(
        `SELECT
           vl.id,
           vl.condition_id,
           vl.value_1,
           vl.value_2,
           vl.context_tag,
           COALESCE(vl.notes, '') AS notes,
           vl.recorded_at,
           c.name AS condition_name,
           c.unit AS condition_unit,
           c.color_hex AS condition_color,
           c.metric_type,
           c.min_normal,
           c.max_normal,
           c.secondary_min,
           c.secondary_max
         FROM vital_logs vl
         INNER JOIN conditions c ON vl.condition_id = c.id
         WHERE c.user_id = ? AND vl.condition_id = ?
         ORDER BY vl.recorded_at DESC
         LIMIT ?;`,
        [currentUserId, conditionId, limit]
      );
    }

    return db.getAllAsync<VitalLogWithCondition>(
      `SELECT
         vl.id,
         vl.condition_id,
         vl.value_1,
         vl.value_2,
         vl.context_tag,
         COALESCE(vl.notes, '') AS notes,
         vl.recorded_at,
         c.name AS condition_name,
         c.unit AS condition_unit,
         c.color_hex AS condition_color,
         c.metric_type,
         c.min_normal,
         c.max_normal,
         c.secondary_min,
         c.secondary_max
       FROM vital_logs vl
       INNER JOIN conditions c ON vl.condition_id = c.id
       WHERE c.user_id = ?
       ORDER BY vl.recorded_at DESC
       LIMIT ?;`,
      [currentUserId, limit]
    );
  });
}

export async function deleteVitalLog(id: number): Promise<void> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    await db.runAsync('DELETE FROM vital_logs WHERE id = ?;', [id]);
  });
}

export async function getConditionTrendData(
  conditionId: number,
  days: number | null = 30
): Promise<ConditionTrendData> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    const condition = await db.getFirstAsync<Condition>(
      `SELECT id, user_id, name, metric_type, unit, min_normal, max_normal, secondary_min, secondary_max, color_hex
       FROM conditions
       WHERE id = ?;`,
      [conditionId]
    );
    if (!condition) {
      throw new Error('Condition not found.');
    }

    let rows: VitalLog[] = [];
    if (days !== null && days > 0) {
      const cutoff = new Date(Date.now() - days * 86400000).toISOString();
      rows = await db.getAllAsync<VitalLog>(
        `SELECT id, condition_id, value_1, value_2, context_tag, COALESCE(notes, '') AS notes, recorded_at
         FROM vital_logs
         WHERE condition_id = ? AND recorded_at >= ?
         ORDER BY recorded_at ASC;`,
        [conditionId, cutoff]
      );
    } else {
      rows = await db.getAllAsync<VitalLog>(
        `SELECT id, condition_id, value_1, value_2, context_tag, COALESCE(notes, '') AS notes, recorded_at
         FROM vital_logs
         WHERE condition_id = ?
         ORDER BY recorded_at ASC;`,
        [conditionId]
      );
    }

    const points: TrendPoint[] = rows.map((row) => ({
      id: row.id,
      value_1: row.value_1,
      value_2: row.value_2,
      context_tag: row.context_tag,
      notes: row.notes,
      recorded_at: row.recorded_at,
      status: evaluateVitalStatus(condition, row.value_1, row.value_2),
    }));

    if (points.length === 0) {
      return {
        condition,
        points: [],
        summary: {
          count: 0,
          latest: null,
          avg_1: null,
          min_1: null,
          max_1: null,
          avg_2: null,
          min_2: null,
          max_2: null,
          in_range_pct: 0,
        },
      };
    }

    const v1 = points.map((p) => p.value_1);
    const v2 = points
      .map((p) => p.value_2)
      .filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
    const inRangeCount = points.filter((p) => p.status === 'normal').length;

    const avg = (arr: number[]): number =>
      Math.round((arr.reduce((sum, n) => sum + n, 0) / arr.length) * 10) / 10;

    return {
      condition,
      points,
      summary: {
        count: points.length,
        latest: points[points.length - 1],
        avg_1: avg(v1),
        min_1: Math.min(...v1),
        max_1: Math.max(...v1),
        avg_2: v2.length > 0 ? avg(v2) : null,
        min_2: v2.length > 0 ? Math.min(...v2) : null,
        max_2: v2.length > 0 ? Math.max(...v2) : null,
        in_range_pct: Math.round((inRangeCount / points.length) * 100),
      },
    };
  });
}

export async function addMedicalDocument(
  input: AddMedicalDocumentInput
): Promise<MedicalDocument> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    const currentUserId = await getCurrentUserIdInternal(db);
    if (!currentUserId) {
      throw new Error('Please sign in to save reports.');
    }

    const cleanTitle = input.title.trim();
    if (!cleanTitle) {
      throw new Error('Please enter a report title.');
    }

    const baseDir = FileSystem.documentDirectory ?? '';
    const vaultDir = `${baseDir}vault/`;
    if (baseDir) {
      const info = await FileSystem.getInfoAsync(vaultDir);
      if (!info.exists) {
        await FileSystem.makeDirectoryAsync(vaultDir, { intermediates: true });
      }
    }

    const rawName = (input.file_name || 'report').replace(/[^a-zA-Z0-9._-]/g, '_');
    const extMatch = rawName.match(/\.[a-zA-Z0-9]+$/);
    const fallbackExt = input.file_type.includes('pdf') ? '.pdf' : '.jpg';
    const safeName = `${Date.now()}_${rawName.replace(/\.[a-zA-Z0-9]+$/, '')}${extMatch ? extMatch[0] : fallbackExt}`;

    let finalUri = input.source_uri;
    if (baseDir && input.source_uri) {
      const destUri = `${vaultDir}${safeName}`;
      await FileSystem.copyAsync({ from: input.source_uri, to: destUri });
      finalUri = destUri;
    }

    const res = await db.runAsync(
      `INSERT INTO medical_documents (user_id, condition_id, title, file_uri, file_type, document_date)
       VALUES (?, ?, ?, ?, ?, ?);`,
      [
        currentUserId,
        input.condition_id,
        cleanTitle,
        finalUri,
        input.file_type || 'application/pdf',
        input.document_date || new Date().toISOString().slice(0, 10),
      ]
    );

    const created = await db.getFirstAsync<MedicalDocument>(
      `SELECT id, user_id, condition_id, title, file_uri, file_type, document_date
       FROM medical_documents
       WHERE id = ?;`,
      [res.lastInsertRowId]
    );
    if (!created) {
      throw new Error('Could not save medical document.');
    }
    return created;
  });
}

export async function getMedicalDocuments(
  conditionId?: number
): Promise<MedicalDocumentWithCondition[]> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    const currentUserId = await getCurrentUserIdInternal(db);
    if (!currentUserId) return [];

    if (conditionId) {
      return db.getAllAsync<MedicalDocumentWithCondition>(
        `SELECT
           md.id,
           md.user_id,
           md.condition_id,
           md.title,
           md.file_uri,
           md.file_type,
           md.document_date,
           c.name AS condition_name,
           c.color_hex AS condition_color
         FROM medical_documents md
         LEFT JOIN conditions c ON md.condition_id = c.id
         WHERE (md.user_id = ? OR (md.user_id IS NULL AND c.user_id = ?))
           AND md.condition_id = ?
         ORDER BY md.document_date DESC, md.id DESC;`,
        [currentUserId, currentUserId, conditionId]
      );
    }

    return db.getAllAsync<MedicalDocumentWithCondition>(
      `SELECT
         md.id,
         md.user_id,
         md.condition_id,
         md.title,
         md.file_uri,
         md.file_type,
         md.document_date,
         c.name AS condition_name,
         c.color_hex AS condition_color
       FROM medical_documents md
       LEFT JOIN conditions c ON md.condition_id = c.id
       WHERE md.user_id = ? OR (md.user_id IS NULL AND c.user_id = ?)
       ORDER BY md.document_date DESC, md.id DESC;`,
      [currentUserId, currentUserId]
    );
  });
}

export async function deleteMedicalDocument(id: number): Promise<void> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    const doc = await db.getFirstAsync<{ file_uri: string }>(
      'SELECT file_uri FROM medical_documents WHERE id = ?;',
      [id]
    );
    await db.runAsync('DELETE FROM medical_documents WHERE id = ?;', [id]);
    if (doc?.file_uri && doc.file_uri.includes('/vault/')) {
      try {
        const info = await FileSystem.getInfoAsync(doc.file_uri);
        if (info.exists) {
          await FileSystem.deleteAsync(doc.file_uri, { idempotent: true });
        }
      } catch {
        // Ignore cleanup failure for missing local files
      }
    }
  });
}

export async function getDoctorReportData(
  userId: number,
  conditionIds: number[],
  days: number | null
): Promise<DoctorReportPayload> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();

    const userRow = await db.getFirstAsync<{
      id: number;
      name: string;
      email: string | null;
      age: number;
      blood_group: string;
      emergency_contact: string;
      created_at: string;
    }>(
      'SELECT id, name, email, age, blood_group, emergency_contact, created_at FROM users WHERE id = ?;',
      [userId]
    );

    if (!userRow) {
      throw new Error('Patient profile not found.');
    }

    const user = mapPublicUser(userRow);
    const allConditions = await db.getAllAsync<Condition>(
      `SELECT id, user_id, name, metric_type, unit, min_normal, max_normal, secondary_min, secondary_max, color_hex
       FROM conditions
       WHERE user_id = ?
       ORDER BY id ASC;`,
      [userId]
    );

    const selectedSet = new Set(conditionIds);
    const conditions =
      conditionIds.length > 0
        ? allConditions.filter((c) => selectedSet.has(c.id))
        : allConditions;

    const cutoffIso =
      days !== null && days > 0
        ? new Date(Date.now() - days * 86400000).toISOString()
        : null;

    const vitalLogs: VitalLogWithCondition[] = [];
    const summaries: DoctorReportConditionSummary[] = [];

    for (const cond of conditions) {
      const logs = cutoffIso
        ? await db.getAllAsync<VitalLog>(
            `SELECT id, condition_id, value_1, value_2, context_tag, COALESCE(notes, '') AS notes, recorded_at
             FROM vital_logs
             WHERE condition_id = ? AND recorded_at >= ?
             ORDER BY recorded_at DESC;`,
            [cond.id, cutoffIso]
          )
        : await db.getAllAsync<VitalLog>(
            `SELECT id, condition_id, value_1, value_2, context_tag, COALESCE(notes, '') AS notes, recorded_at
             FROM vital_logs
             WHERE condition_id = ?
             ORDER BY recorded_at DESC;`,
            [cond.id]
          );

      for (const l of logs) {
        vitalLogs.push({
          ...l,
          condition_name: cond.name,
          condition_unit: cond.unit,
          condition_color: cond.color_hex,
          metric_type: cond.metric_type,
          min_normal: cond.min_normal,
          max_normal: cond.max_normal,
          secondary_min: cond.secondary_min,
          secondary_max: cond.secondary_max,
        });
      }

      if (logs.length === 0) {
        summaries.push({
          condition: cond,
          total_readings: 0,
          in_range_pct: 0,
          avg_1: null,
          min_1: null,
          max_1: null,
          avg_2: null,
          min_2: null,
          max_2: null,
        });
      } else {
        const v1 = logs.map((l) => l.value_1);
        const v2 = logs
          .map((l) => l.value_2)
          .filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
        const inRange = logs.filter(
          (l) => evaluateVitalStatus(cond, l.value_1, l.value_2) === 'normal'
        ).length;
        const avg = (arr: number[]): number =>
          Math.round((arr.reduce((sum, n) => sum + n, 0) / arr.length) * 10) / 10;

        summaries.push({
          condition: cond,
          total_readings: logs.length,
          in_range_pct: Math.round((inRange / logs.length) * 100),
          avg_1: avg(v1),
          min_1: Math.min(...v1),
          max_1: Math.max(...v1),
          avg_2: v2.length > 0 ? avg(v2) : null,
          min_2: v2.length > 0 ? Math.min(...v2) : null,
          max_2: v2.length > 0 ? Math.max(...v2) : null,
        });
      }
    }

    vitalLogs.sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));

    const allDocs = await db.getAllAsync<MedicalDocumentWithCondition>(
      `SELECT
         md.id,
         md.user_id,
         md.condition_id,
         md.title,
         md.file_uri,
         md.file_type,
         md.document_date,
         c.name AS condition_name,
         c.color_hex AS condition_color
       FROM medical_documents md
       LEFT JOIN conditions c ON md.condition_id = c.id
       WHERE md.user_id = ? OR (md.user_id IS NULL AND c.user_id = ?)
       ORDER BY md.document_date DESC;`,
      [userId, userId]
    );

    const selectedConditionIds = new Set(conditions.map((c) => c.id));
    const medicalDocuments = allDocs.filter(
      (doc) => doc.condition_id === null || selectedConditionIds.has(doc.condition_id)
    );

    const timeframeLabel =
      days === 7
        ? 'Last 7 Days'
        : days === 30
        ? 'Last 30 Days'
        : days === 90
        ? 'Last 90 Days'
        : 'All History';

    return {
      user,
      generated_at: new Date().toISOString(),
      timeframe_label: timeframeLabel,
      days,
      conditions,
      condition_summaries: summaries,
      vital_logs: vitalLogs,
      medical_documents: medicalDocuments,
    };
  });
}
