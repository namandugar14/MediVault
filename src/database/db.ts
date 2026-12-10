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

export interface SyncCloudUserInput {
  email: string;
  name?: string;
  age?: number;
  blood_group?: string;
  emergency_contact?: string;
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

export async function syncCloudUserProfile(input: SyncCloudUserInput): Promise<User> {
  return enqueueDbTask(async () => {
    const db = await ensureDatabaseInternal();
    const cleanEmail = input.email.trim().toLowerCase();
    if (!validateEmail(cleanEmail)) {
      throw new Error('Invalid email address for local profile sync.');
    }

    const existing = await db.getFirstAsync<{
      id: number;
      name: string;
      email: string | null;
      age: number;
      blood_group: string;
      emergency_contact: string;
      created_at: string;
    }>(
      'SELECT id, name, email, age, blood_group, emergency_contact, created_at FROM users WHERE LOWER(email) = ?;',
      [cleanEmail]
    );

    if (existing) {
      await setMetaValue(db, META_CURRENT_USER_ID, String(existing.id));
      return mapPublicUser(existing);
    }

    const fallbackName = cleanEmail.split('@')[0] || 'Patient';
    const cleanName = (input.name ?? '').trim() || fallbackName;
    const validAge =
      typeof input.age === 'number' && Number.isFinite(input.age) && input.age >= 1 && input.age <= 120
        ? Math.round(input.age)
        : 30;
    const cleanBloodGroup =
      input.blood_group && (BLOOD_GROUPS as readonly string[]).includes(input.blood_group)
        ? input.blood_group
        : 'O+';
    const cleanContact = (input.emergency_contact ?? '').trim() || 'Not set';
    const now = new Date().toISOString();

    const insertUser = await db.runAsync(
      `INSERT INTO users (name, email, password, age, blood_group, emergency_contact, created_at)
       VALUES (?, ?, NULL, ?, ?, ?, ?);`,
      [cleanName, cleanEmail, validAge, cleanBloodGroup, cleanContact, now]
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
      throw new Error('Could not initialize local profile.');
    }
    return mapPublicUser(created);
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
