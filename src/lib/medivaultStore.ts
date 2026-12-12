import { hashPassword, verifyPassword } from './passwordHash';

export type MetricType = 'single' | 'dual';
export type VitalStatus = 'normal' | 'high' | 'low';

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  password?: string;
  age: number;
  blood_group: string;
  emergency_contact: string;
  created_at: string;
}

export interface ConditionRecord {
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

export interface VitalLogRecord {
  id: number;
  condition_id: number;
  value_1: number;
  value_2: number | null;
  context_tag: string;
  notes: string | null;
  recorded_at: string;
}

export interface VitalLogWithCondition extends VitalLogRecord {
  condition_name: string;
  condition_unit: string;
  condition_color: string;
  metric_type: MetricType;
  min_normal: number;
  max_normal: number;
  secondary_min: number | null;
  secondary_max: number | null;
}

export interface MedicalDocumentRecord {
  id: number;
  user_id?: number | null;
  condition_id: number | null;
  title: string;
  file_uri: string;
  file_type: string;
  document_date: string;
}

export interface MedicalDocumentWithCondition extends MedicalDocumentRecord {
  condition_name: string | null;
  condition_color: string | null;
}

export interface CreateUserInput {
  name: string;
  age: number;
  blood_group: string;
  emergency_contact: string;
  email?: string;
  password?: string;
}

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
  age: number;
  blood_group: string;
  emergency_contact: string;
}

export type UpdateUserInput = Pick<
  CreateUserInput,
  'name' | 'age' | 'blood_group' | 'emergency_contact'
>;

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
  notes?: string | null;
  recorded_at?: string;
}

export interface AddMedicalDocumentInput {
  condition_id?: number | null;
  title: string;
  source_uri: string;
  file_name?: string;
  file_type: string;
  document_date: string;
}

export interface ConditionTemplate {
  name: string;
  metric_type: MetricType;
  unit: string;
  min_normal: number;
  max_normal: number;
  secondary_min: number | null;
  secondary_max: number | null;
  color_hex: string;
}

export interface VitalEvaluation {
  status: VitalStatus;
  label: 'Normal' | 'High' | 'Low';
  detail: string;
}

export type TimeRangeDays = 7 | 30 | 90 | undefined;

export interface TimeRangeOption {
  label: '7D' | '30D' | '90D' | 'All';
  days: TimeRangeDays;
}

export const TIME_RANGE_OPTIONS: ReadonlyArray<TimeRangeOption> = [
  { label: '7D', days: 7 },
  { label: '30D', days: 30 },
  { label: '90D', days: 90 },
  { label: 'All', days: undefined },
];

export interface ConditionTrendStats {
  count: number;
  latest: {
    value_1: number;
    value_2: number | null;
    recorded_at: string;
    context_tag: string;
    evaluation: VitalEvaluation;
  } | null;
  average: {
    value_1: number;
    value_2: number | null;
  } | null;
  min: {
    value_1: number;
    value_2: number | null;
  } | null;
  max: {
    value_1: number;
    value_2: number | null;
  } | null;
  inRangeCount: number;
  inRangePercent: number | null;
}

export interface ConditionTrendData {
  condition: ConditionRecord;
  days: number | null;
  logs: VitalLogRecord[];
  stats: ConditionTrendStats;
}

export interface TableSchemaColumn {
  name: string;
  type: string;
  constraints: string;
}

export interface TableSchemaDefinition {
  name: 'users' | 'conditions' | 'vital_logs' | 'medical_documents';
  description: string;
  columns: TableSchemaColumn[];
}

export interface VaultDatabaseState {
  databaseName: string;
  journalMode: 'WAL';
  foreignKeysEnabled: boolean;
  initialized: boolean;
  initializedAt: string;
  currentUserId: number | null;
  savedDoctorEmail: string;
  nextIds: {
    users: number;
    conditions: number;
    vital_logs: number;
    medical_documents: number;
  };
  users: UserRecord[];
  conditions: ConditionRecord[];
  vital_logs: VitalLogRecord[];
  medical_documents: MedicalDocumentRecord[];
}

export interface DatabaseSummary {
  databaseName: string;
  initialized: boolean;
  journalMode: 'WAL';
  foreignKeysEnabled: boolean;
  verifiedTables: ReadonlyArray<'users' | 'conditions' | 'vital_logs' | 'medical_documents'>;
  counts: {
    users: number;
    conditions: number;
    vital_logs: number;
    medical_documents: number;
  };
  activeUser: UserRecord | null;
  savedDoctorEmail: string;
  conditions: ConditionRecord[];
  vitalLogs: VitalLogWithCondition[];
  medicalDocuments: MedicalDocumentWithCondition[];
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const DATABASE_NAME = 'medivault.db';
export const STORAGE_KEY = 'medivault_sqlite_preview_v1';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export const VITAL_CONTEXT_TAGS = [
  'Fasting',
  'Post-Meal',
  'Random',
  'Morning',
  'Night',
  'Resting',
] as const;

export const CONDITION_COLOR_PALETTE: ReadonlyArray<string> = [
  '#0D9488',
  '#2563EB',
  '#7C3AED',
  '#D97706',
  '#DC2626',
  '#059669',
  '#0891B2',
  '#4F46E5',
];

export const DEFAULT_CONDITION_TEMPLATES: ReadonlyArray<ConditionTemplate> = [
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
];

export const CONDITION_PRESETS: ReadonlyArray<ConditionTemplate> = [
  ...DEFAULT_CONDITION_TEMPLATES,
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
    min_normal: 3.5,
    max_normal: 7.2,
    secondary_min: null,
    secondary_max: null,
    color_hex: '#DC2626',
  },
  {
    name: 'Body Weight',
    metric_type: 'single',
    unit: 'kg',
    min_normal: 50,
    max_normal: 85,
    secondary_min: null,
    secondary_max: null,
    color_hex: '#059669',
  },
];

export const SCHEMA_TABLES: ReadonlyArray<TableSchemaDefinition> = [
  {
    name: 'users',
    description: 'Primary patient profile, blood type, and emergency contact details stored offline.',
    columns: [
      { name: 'id', type: 'INTEGER', constraints: 'PK · AUTOINCREMENT' },
      { name: 'name', type: 'TEXT', constraints: 'NOT NULL' },
      { name: 'age', type: 'INTEGER', constraints: 'NOT NULL' },
      { name: 'blood_group', type: 'TEXT', constraints: 'NOT NULL' },
      { name: 'emergency_contact', type: 'TEXT', constraints: 'NOT NULL' },
      { name: 'created_at', type: 'TEXT', constraints: 'NOT NULL' },
    ],
  },
  {
    name: 'conditions',
    description: 'Tracked health conditions and reference target ranges (single or dual metric).',
    columns: [
      { name: 'id', type: 'INTEGER', constraints: 'PK · AUTOINCREMENT' },
      { name: 'user_id', type: 'INTEGER', constraints: 'FK → users.id (CASCADE)' },
      { name: 'name', type: 'TEXT', constraints: 'NOT NULL' },
      { name: 'metric_type', type: 'TEXT', constraints: "CHECK ('single' | 'dual')" },
      { name: 'unit', type: 'TEXT', constraints: 'NOT NULL' },
      { name: 'min_normal', type: 'REAL', constraints: 'NOT NULL' },
      { name: 'max_normal', type: 'REAL', constraints: 'NOT NULL' },
      { name: 'secondary_min', type: 'REAL', constraints: 'NULLABLE' },
      { name: 'secondary_max', type: 'REAL', constraints: 'NULLABLE' },
      { name: 'color_hex', type: 'TEXT', constraints: 'NOT NULL' },
    ],
  },
  {
    name: 'vital_logs',
    description: 'Timestamped single or dual-axis vital readings with clinical context tags and notes.',
    columns: [
      { name: 'id', type: 'INTEGER', constraints: 'PK · AUTOINCREMENT' },
      { name: 'condition_id', type: 'INTEGER', constraints: 'FK → conditions.id (CASCADE)' },
      { name: 'value_1', type: 'REAL', constraints: 'NOT NULL' },
      { name: 'value_2', type: 'REAL', constraints: 'NULLABLE' },
      { name: 'context_tag', type: 'TEXT', constraints: 'NOT NULL' },
      { name: 'notes', type: 'TEXT', constraints: 'NULLABLE' },
      { name: 'recorded_at', type: 'TEXT', constraints: 'NOT NULL' },
    ],
  },
  {
    name: 'medical_documents',
    description: 'Local file URIs for lab PDFs, imaging reports, and prescriptions linked to conditions.',
    columns: [
      { name: 'id', type: 'INTEGER', constraints: 'PK · AUTOINCREMENT' },
      { name: 'condition_id', type: 'INTEGER', constraints: 'FK → conditions.id (SET NULL)' },
      { name: 'title', type: 'TEXT', constraints: 'NOT NULL' },
      { name: 'file_uri', type: 'TEXT', constraints: 'NOT NULL' },
      { name: 'file_type', type: 'TEXT', constraints: 'NOT NULL' },
      { name: 'document_date', type: 'TEXT', constraints: 'NOT NULL' },
    ],
  },
];

export function createEmptyVaultState(nowIso: string = new Date().toISOString()): VaultDatabaseState {
  return {
    databaseName: DATABASE_NAME,
    journalMode: 'WAL',
    foreignKeysEnabled: true,
    initialized: true,
    initializedAt: nowIso,
    currentUserId: null,
    savedDoctorEmail: '',
    nextIds: {
      users: 1,
      conditions: 1,
      vital_logs: 1,
      medical_documents: 1,
    },
    users: [],
    conditions: [],
    vital_logs: [],
    medical_documents: [],
  };
}

export function validateEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function validateUserInput(input: CreateUserInput): { valid: boolean; error?: string } {
  const trimmedName = input.name.trim();
  if (trimmedName.length < 2) {
    return { valid: false, error: 'Please enter a full name (at least 2 characters).' };
  }
  if (!Number.isInteger(input.age) || input.age < 1 || input.age > 130) {
    return { valid: false, error: 'Please enter a valid age between 1 and 130.' };
  }
  const trimmedBloodGroup = input.blood_group.trim().toUpperCase();
  if (!BLOOD_GROUPS.includes(trimmedBloodGroup as (typeof BLOOD_GROUPS)[number])) {
    return { valid: false, error: 'Please select a valid blood group.' };
  }
  const trimmedEmergency = input.emergency_contact.trim();
  if (trimmedEmergency.length < 5) {
    return { valid: false, error: 'Please enter a valid emergency contact number or name.' };
  }
  return { valid: true };
}

export function validateConditionInput(
  input: CreateConditionInput,
): { valid: boolean; error?: string } {
  const trimmedName = input.name.trim();
  if (trimmedName.length < 2) {
    return { valid: false, error: 'Condition name must be at least 2 characters.' };
  }
  const trimmedUnit = input.unit.trim();
  if (trimmedUnit.length < 1) {
    return { valid: false, error: 'Measurement unit is required (e.g. mg/dL, mmHg, kg).' };
  }
  if (!Number.isFinite(input.min_normal) || !Number.isFinite(input.max_normal)) {
    return { valid: false, error: 'Normal min and max must be valid numbers.' };
  }
  if (input.min_normal >= input.max_normal) {
    return { valid: false, error: 'Normal min must be less than normal max.' };
  }
  if (input.metric_type === 'dual') {
    if (
      input.secondary_min === null ||
      input.secondary_min === undefined ||
      input.secondary_max === null ||
      input.secondary_max === undefined ||
      !Number.isFinite(input.secondary_min) ||
      !Number.isFinite(input.secondary_max)
    ) {
      return { valid: false, error: 'Dual metrics require valid secondary min and max values.' };
    }
    if (input.secondary_min >= input.secondary_max) {
      return { valid: false, error: 'Secondary min must be less than secondary max.' };
    }
  }
  if (!/^#[0-9A-Fa-f]{6}$/.test(input.color_hex.trim())) {
    return { valid: false, error: 'Please select a valid hex color accent.' };
  }
  return { valid: true };
}

export function evaluateVitalStatus(
  condition: Pick<
    ConditionRecord,
    'metric_type' | 'min_normal' | 'max_normal' | 'secondary_min' | 'secondary_max' | 'unit'
  >,
  value1: number,
  value2?: number | null,
): VitalEvaluation {
  const isPrimaryHigh = value1 > condition.max_normal;
  const isPrimaryLow = value1 < condition.min_normal;

  if (
    condition.metric_type === 'dual' &&
    value2 !== null &&
    value2 !== undefined &&
    condition.secondary_min !== null &&
    condition.secondary_max !== null
  ) {
    const isSecondaryHigh = value2 > condition.secondary_max;
    const isSecondaryLow = value2 < condition.secondary_min;

    if (isPrimaryHigh || isSecondaryHigh) {
      return {
        status: 'high',
        label: 'High',
        detail: `Above normal range (${condition.min_normal}–${condition.max_normal} / ${condition.secondary_min}–${condition.secondary_max} ${condition.unit})`,
      };
    }
    if (isPrimaryLow || isSecondaryLow) {
      return {
        status: 'low',
        label: 'Low',
        detail: `Below normal range (${condition.min_normal}–${condition.max_normal} / ${condition.secondary_min}–${condition.secondary_max} ${condition.unit})`,
      };
    }
    return {
      status: 'normal',
      label: 'Normal',
      detail: `Within normal range (${condition.min_normal}–${condition.max_normal} / ${condition.secondary_min}–${condition.secondary_max} ${condition.unit})`,
    };
  }

  if (isPrimaryHigh) {
    return {
      status: 'high',
      label: 'High',
      detail: `Above ${condition.max_normal} ${condition.unit}`,
    };
  }
  if (isPrimaryLow) {
    return {
      status: 'low',
      label: 'Low',
      detail: `Below ${condition.min_normal} ${condition.unit}`,
    };
  }
  return {
    status: 'normal',
    label: 'Normal',
    detail: `Within ${condition.min_normal}–${condition.max_normal} ${condition.unit}`,
  };
}

export function loadVaultState(storage?: KeyValueStorage): VaultDatabaseState {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) {
    return createEmptyVaultState();
  }
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createEmptyVaultState();
      store.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<VaultDatabaseState>;
    if (!parsed || parsed.databaseName !== DATABASE_NAME || !Array.isArray(parsed.users)) {
      const initial = createEmptyVaultState();
      store.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const migratedUsers = parsed.users.map((u) => ({
      ...u,
      email: typeof u.email === 'string' ? u.email : '',
    }));
    const currentUserId =
      typeof parsed.currentUserId === 'number' &&
      migratedUsers.some((u) => u.id === parsed.currentUserId)
        ? parsed.currentUserId
        : null;
    return {
      ...createEmptyVaultState(),
      ...parsed,
      users: migratedUsers,
      currentUserId,
      savedDoctorEmail:
        typeof parsed.savedDoctorEmail === 'string' ? parsed.savedDoctorEmail : '',
    };
  } catch {
    const initial = createEmptyVaultState();
    store.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
}

export function saveVaultState(state: VaultDatabaseState, storage?: KeyValueStorage): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  store.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function seedDefaultConditionsInState(
  state: VaultDatabaseState,
  userId: number,
): { state: VaultDatabaseState; seeded: ConditionRecord[] } {
  const userExists = state.users.some((u) => u.id === userId);
  if (!userExists) {
    throw new Error(`Cannot seed conditions: user ${userId} does not exist.`);
  }

  const existing = state.conditions.filter((c) => c.user_id === userId);
  if (existing.length > 0) {
    return { state, seeded: existing };
  }

  let nextConditionId = state.nextIds.conditions;
  const createdConditions: ConditionRecord[] = DEFAULT_CONDITION_TEMPLATES.map((template) => ({
    id: nextConditionId++,
    user_id: userId,
    name: template.name,
    metric_type: template.metric_type,
    unit: template.unit,
    min_normal: template.min_normal,
    max_normal: template.max_normal,
    secondary_min: template.secondary_min,
    secondary_max: template.secondary_max,
    color_hex: template.color_hex,
  }));

  const updatedState: VaultDatabaseState = {
    ...state,
    nextIds: {
      ...state.nextIds,
      conditions: nextConditionId,
    },
    conditions: [...state.conditions, ...createdConditions],
  };

  return { state: updatedState, seeded: createdConditions };
}

export function createUserWithDefaultsInState(
  state: VaultDatabaseState,
  input: CreateUserInput,
  nowIso: string = new Date().toISOString(),
): { state: VaultDatabaseState; user: UserRecord; conditions: ConditionRecord[] } {
  const validation = validateUserInput(input);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const normalizedEmail = (input.email ?? '').trim().toLowerCase();
  if (normalizedEmail) {
    if (!validateEmail(normalizedEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    const duplicate = state.users.some(
      (u) => u.email.trim().toLowerCase() === normalizedEmail,
    );
    if (duplicate) {
      throw new Error('An account with this email already exists.');
    }
  }

  const passwordHash = input.password ? hashPassword(input.password) : undefined;

  const user: UserRecord = {
    id: state.nextIds.users,
    name: input.name.trim(),
    email: normalizedEmail,
    password: passwordHash,
    age: input.age,
    blood_group: input.blood_group.trim().toUpperCase(),
    emergency_contact: input.emergency_contact.trim(),
    created_at: nowIso,
  };

  const withUser: VaultDatabaseState = {
    ...state,
    currentUserId: user.id,
    nextIds: {
      ...state.nextIds,
      users: state.nextIds.users + 1,
    },
    users: [...state.users, user],
  };

  const { state: withConditions, seeded } = seedDefaultConditionsInState(withUser, user.id);
  return { state: withConditions, user, conditions: seeded };
}

export function registerUserInState(
  state: VaultDatabaseState,
  input: RegisterUserInput,
  nowIso: string = new Date().toISOString(),
): { state: VaultDatabaseState; user: UserRecord; conditions: ConditionRecord[] } {
  const email = input.email.trim().toLowerCase();
  if (!validateEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }
  if (input.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  return createUserWithDefaultsInState(
    state,
    {
      name: input.name,
      email,
      password: input.password,
      age: input.age,
      blood_group: input.blood_group,
      emergency_contact: input.emergency_contact,
    },
    nowIso,
  );
}

export function loginUserInState(
  state: VaultDatabaseState,
  emailInput: string,
  password: string,
): { state: VaultDatabaseState; user: UserRecord } {
  const email = emailInput.trim().toLowerCase();
  if (!validateEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password) {
    throw new Error('Please enter your password.');
  }
  const found = state.users.find((u) => u.email.trim().toLowerCase() === email);
  if (!found || !verifyPassword(password, found.password)) {
    throw new Error('Invalid email or password.');
  }
  return {
    state: {
      ...state,
      currentUserId: found.id,
    },
    user: found,
  };
}

export function resetUserPasswordInState(
  state: VaultDatabaseState,
  emailInput: string,
  newPassword: string,
): VaultDatabaseState {
  const email = emailInput.trim().toLowerCase();
  if (!validateEmail(email)) {
    throw new Error("Please enter a valid email address.");
  }
  if (!newPassword || newPassword.length < 6) {
    throw new Error("New password must be at least 6 characters.");
  }
  const hashed = hashPassword(newPassword);
  const found = state.users.find((u) => u.email.trim().toLowerCase() === email);
  if (found) {
    return {
      ...state,
      users: state.users.map((u) => (u.id === found.id ? { ...u, password: hashed } : u)),
    };
  }
  const nextId = state.users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
  const displayName = email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "MediVault User";
  return {
    ...state,
    users: [
      ...state.users,
      {
        id: nextId,
        name: displayName,
        email,
        password: hashed,
        age: 30,
        blood_group: "O+",
        emergency_contact: "",
        created_at: new Date().toISOString(),
      },
    ],
  };
}

export function logoutUserInState(state: VaultDatabaseState): VaultDatabaseState {
  return {
    ...state,
    currentUserId: null,
  };
}

export function saveDoctorEmailInState(
  state: VaultDatabaseState,
  emailInput: string,
): VaultDatabaseState {
  const trimmed = emailInput.trim().toLowerCase();
  if (trimmed && !validateEmail(trimmed)) {
    throw new Error('Please enter a valid recipient email address.');
  }
  return {
    ...state,
    savedDoctorEmail: trimmed,
  };
}

export function updateUserInState(
  state: VaultDatabaseState,
  userId: number,
  input: UpdateUserInput,
): { state: VaultDatabaseState; user: UserRecord } {
  const validation = validateUserInput(input);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const existing = state.users.find((u) => u.id === userId);
  if (!existing) {
    throw new Error(`User ${userId} was not found.`);
  }

  const updatedUser: UserRecord = {
    ...existing,
    name: input.name.trim(),
    age: input.age,
    blood_group: input.blood_group.trim().toUpperCase(),
    emergency_contact: input.emergency_contact.trim(),
  };

  return {
    state: {
      ...state,
      users: state.users.map((u) => (u.id === userId ? updatedUser : u)),
    },
    user: updatedUser,
  };
}

export function createConditionInState(
  state: VaultDatabaseState,
  userId: number,
  input: CreateConditionInput,
): { state: VaultDatabaseState; condition: ConditionRecord } {
  const userExists = state.users.some((u) => u.id === userId);
  if (!userExists) {
    throw new Error(`User ${userId} does not exist.`);
  }

  const validation = validateConditionInput(input);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const normalizedName = input.name.trim().toLowerCase();
  const duplicate = state.conditions.some(
    (c) => c.user_id === userId && c.name.trim().toLowerCase() === normalizedName,
  );
  if (duplicate) {
    throw new Error(`"${input.name.trim()}" is already in your tracked conditions.`);
  }

  const condition: ConditionRecord = {
    id: state.nextIds.conditions,
    user_id: userId,
    name: input.name.trim(),
    metric_type: input.metric_type,
    unit: input.unit.trim(),
    min_normal: input.min_normal,
    max_normal: input.max_normal,
    secondary_min: input.metric_type === 'dual' ? (input.secondary_min ?? null) : null,
    secondary_max: input.metric_type === 'dual' ? (input.secondary_max ?? null) : null,
    color_hex: input.color_hex.trim(),
  };

  return {
    state: {
      ...state,
      nextIds: {
        ...state.nextIds,
        conditions: state.nextIds.conditions + 1,
      },
      conditions: [...state.conditions, condition],
    },
    condition,
  };
}

export function deleteConditionInState(
  state: VaultDatabaseState,
  conditionId: number,
): VaultDatabaseState {
  const exists = state.conditions.some((c) => c.id === conditionId);
  if (!exists) {
    throw new Error(`Condition ${conditionId} does not exist.`);
  }

  return {
    ...state,
    conditions: state.conditions.filter((c) => c.id !== conditionId),
    vital_logs: state.vital_logs.filter((log) => log.condition_id !== conditionId),
    medical_documents: state.medical_documents.map((doc) =>
      doc.condition_id === conditionId ? { ...doc, condition_id: null } : doc,
    ),
  };
}

export function addVitalLogInState(
  state: VaultDatabaseState,
  input: AddVitalLogInput,
  nowIso: string = new Date().toISOString(),
): { state: VaultDatabaseState; log: VitalLogRecord } {
  const condition = state.conditions.find((c) => c.id === input.condition_id);
  if (!condition) {
    throw new Error('Selected condition was not found.');
  }
  if (!Number.isFinite(input.value_1) || input.value_1 <= 0) {
    throw new Error('Please enter a valid positive reading.');
  }

  let value2: number | null = null;
  if (condition.metric_type === 'dual') {
    if (
      input.value_2 === null ||
      input.value_2 === undefined ||
      !Number.isFinite(input.value_2) ||
      input.value_2 <= 0
    ) {
      throw new Error('Please enter both systolic and diastolic readings.');
    }
    value2 = input.value_2;
  }

  const contextTag = input.context_tag.trim() || 'Random';
  const trimmedNotes = input.notes?.trim() ? input.notes.trim() : null;

  const log: VitalLogRecord = {
    id: state.nextIds.vital_logs,
    condition_id: condition.id,
    value_1: input.value_1,
    value_2: value2,
    context_tag: contextTag,
    notes: trimmedNotes,
    recorded_at: input.recorded_at ?? nowIso,
  };

  return {
    state: {
      ...state,
      nextIds: {
        ...state.nextIds,
        vital_logs: state.nextIds.vital_logs + 1,
      },
      vital_logs: [log, ...state.vital_logs],
    },
    log,
  };
}

export function getVitalLogsFromState(
  state: VaultDatabaseState,
  conditionId?: number,
  limit?: number,
): VitalLogWithCondition[] {
  const conditionMap = new Map(state.conditions.map((c) => [c.id, c]));
  const joined: VitalLogWithCondition[] = [];

  for (const log of state.vital_logs) {
    if (conditionId !== undefined && log.condition_id !== conditionId) continue;
    const condition = conditionMap.get(log.condition_id);
    if (!condition) continue;
    joined.push({
      ...log,
      condition_name: condition.name,
      condition_unit: condition.unit,
      condition_color: condition.color_hex,
      metric_type: condition.metric_type,
      min_normal: condition.min_normal,
      max_normal: condition.max_normal,
      secondary_min: condition.secondary_min,
      secondary_max: condition.secondary_max,
    });
  }

  joined.sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
  return limit !== undefined ? joined.slice(0, limit) : joined;
}

export function deleteVitalLogInState(
  state: VaultDatabaseState,
  logId: number,
): VaultDatabaseState {
  const exists = state.vital_logs.some((log) => log.id === logId);
  if (!exists) {
    throw new Error(`Vital log ${logId} not found.`);
  }
  return {
    ...state,
    vital_logs: state.vital_logs.filter((log) => log.id !== logId),
  };
}

export function addMedicalDocumentInState(
  state: VaultDatabaseState,
  input: AddMedicalDocumentInput,
  nowMs: number = Date.now(),
): { state: VaultDatabaseState; document: MedicalDocumentRecord } {
  const trimmedTitle = input.title.trim();
  if (trimmedTitle.length < 2) {
    throw new Error('Please enter a report title (at least 2 characters).');
  }
  if (!input.source_uri.trim()) {
    throw new Error('A file or image must be selected before saving.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.document_date.trim())) {
    throw new Error('Document date must use YYYY-MM-DD format.');
  }
  if (input.condition_id !== null && input.condition_id !== undefined) {
    const exists = state.conditions.some((c) => c.id === input.condition_id);
    if (!exists) {
      throw new Error('Linked condition does not exist.');
    }
  }

  const rawFileName = input.file_name?.trim() || `${trimmedTitle}.pdf`;
  const safeFileName = rawFileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const permanentUri = input.source_uri.startsWith('data:')
    ? input.source_uri
    : `file:///medivault/vault/${nowMs}_${safeFileName}`;

  const document: MedicalDocumentRecord = {
    id: state.nextIds.medical_documents,
    user_id: state.currentUserId ?? null,
    condition_id: input.condition_id ?? null,
    title: trimmedTitle,
    file_uri: permanentUri,
    file_type: input.file_type.trim() || 'application/pdf',
    document_date: input.document_date.trim(),
  };

  return {
    state: {
      ...state,
      nextIds: {
        ...state.nextIds,
        medical_documents: state.nextIds.medical_documents + 1,
      },
      medical_documents: [document, ...state.medical_documents],
    },
    document,
  };
}

export function getMedicalDocumentsFromState(
  state: VaultDatabaseState,
  conditionId?: number | null,
): MedicalDocumentWithCondition[] {
  const conditionMap = new Map(state.conditions.map((c) => [c.id, c]));

  const filtered = state.medical_documents.filter((doc) => {
    if (conditionId === undefined) return true;
    return doc.condition_id === conditionId;
  });

  return filtered
    .map((doc) => {
      const cond = doc.condition_id !== null ? conditionMap.get(doc.condition_id) : undefined;
      return {
        ...doc,
        condition_name: cond?.name ?? null,
        condition_color: cond?.color_hex ?? null,
      };
    })
    .sort((a, b) => {
      const byDate = b.document_date.localeCompare(a.document_date);
      return byDate !== 0 ? byDate : b.id - a.id;
    });
}

export function deleteMedicalDocumentInState(
  state: VaultDatabaseState,
  docId: number,
): VaultDatabaseState {
  const exists = state.medical_documents.some((doc) => doc.id === docId);
  if (!exists) {
    throw new Error(`Document ${docId} not found.`);
  }
  return {
    ...state,
    medical_documents: state.medical_documents.filter((doc) => doc.id !== docId),
  };
}

export function resetVaultDatabase(storage?: KeyValueStorage): VaultDatabaseState {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  const fresh = createEmptyVaultState();
  if (store) {
    store.removeItem(STORAGE_KEY);
    store.setItem(STORAGE_KEY, JSON.stringify(fresh));
  }
  return fresh;
}

export function buildDatabaseSummary(state: VaultDatabaseState): DatabaseSummary {
  const activeUser =
    state.currentUserId !== null
      ? state.users.find((u) => u.id === state.currentUserId) ?? null
      : null;
  const conditions = activeUser
    ? state.conditions.filter((c) => c.user_id === activeUser.id)
    : [];
  const activeConditionIds = new Set(conditions.map((c) => c.id));
  const vitalLogs = activeUser
    ? getVitalLogsFromState(state).filter((log) => activeConditionIds.has(log.condition_id))
    : [];
  const medicalDocuments = activeUser
    ? getMedicalDocumentsFromState(state).filter((doc) => {
        if (doc.user_id !== undefined && doc.user_id !== null) {
          return doc.user_id === activeUser.id;
        }
        return doc.condition_id === null || activeConditionIds.has(doc.condition_id);
      })
    : [];

  return {
    databaseName: state.databaseName,
    initialized: state.initialized,
    journalMode: state.journalMode,
    foreignKeysEnabled: state.foreignKeysEnabled,
    verifiedTables: ['users', 'conditions', 'vital_logs', 'medical_documents'],
    counts: {
      users: state.users.length,
      conditions: conditions.length,
      vital_logs: vitalLogs.length,
      medical_documents: medicalDocuments.length,
    },
    activeUser,
    savedDoctorEmail: state.savedDoctorEmail,
    conditions,
    vitalLogs,
    medicalDocuments,
  };
}

export function formatConditionRange(condition: ConditionRecord | ConditionTemplate): string {
  if (
    condition.metric_type === 'dual' &&
    condition.secondary_min !== null &&
    condition.secondary_max !== null
  ) {
    return `${condition.min_normal}–${condition.max_normal} / ${condition.secondary_min}–${condition.secondary_max} ${condition.unit}`;
  }
  return `${condition.min_normal}–${condition.max_normal} ${condition.unit}`;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeConditionTrendData(
  condition: ConditionRecord,
  allConditionLogs: ReadonlyArray<VitalLogRecord>,
  days?: number,
  nowMs: number = Date.now(),
): ConditionTrendData {
  const cutoffIso =
    days !== undefined && days > 0
      ? new Date(nowMs - days * 24 * 60 * 60 * 1000).toISOString()
      : null;

  const filtered = allConditionLogs
    .filter((log) => log.condition_id === condition.id)
    .filter((log) => (cutoffIso ? log.recorded_at >= cutoffIso : true))
    .slice()
    .sort((a, b) => {
      const byTime = a.recorded_at.localeCompare(b.recorded_at);
      return byTime !== 0 ? byTime : a.id - b.id;
    });

  if (filtered.length === 0) {
    return {
      condition,
      days: days ?? null,
      logs: [],
      stats: {
        count: 0,
        latest: null,
        average: null,
        min: null,
        max: null,
        inRangeCount: 0,
        inRangePercent: null,
      },
    };
  }

  let sum1 = 0;
  let min1 = filtered[0].value_1;
  let max1 = filtered[0].value_1;

  let sum2 = 0;
  let count2 = 0;
  let min2: number | null = null;
  let max2: number | null = null;
  let inRangeCount = 0;

  for (const entry of filtered) {
    sum1 += entry.value_1;
    if (entry.value_1 < min1) min1 = entry.value_1;
    if (entry.value_1 > max1) max1 = entry.value_1;

    if (entry.value_2 !== null) {
      sum2 += entry.value_2;
      count2 += 1;
      if (min2 === null || entry.value_2 < min2) min2 = entry.value_2;
      if (max2 === null || entry.value_2 > max2) max2 = entry.value_2;
    }

    const evaluation = evaluateVitalStatus(condition, entry.value_1, entry.value_2);
    if (evaluation.status === 'normal') {
      inRangeCount += 1;
    }
  }

  const latestLog = filtered[filtered.length - 1];
  const latestEvaluation = evaluateVitalStatus(
    condition,
    latestLog.value_1,
    latestLog.value_2,
  );

  const isDual = condition.metric_type === 'dual' && count2 > 0;

  return {
    condition,
    days: days ?? null,
    logs: filtered,
    stats: {
      count: filtered.length,
      latest: {
        value_1: latestLog.value_1,
        value_2: latestLog.value_2,
        recorded_at: latestLog.recorded_at,
        context_tag: latestLog.context_tag,
        evaluation: latestEvaluation,
      },
      average: {
        value_1: roundOneDecimal(sum1 / filtered.length),
        value_2: isDual ? roundOneDecimal(sum2 / count2) : null,
      },
      min: {
        value_1: min1,
        value_2: isDual ? min2 : null,
      },
      max: {
        value_1: max1,
        value_2: isDual ? max2 : null,
      },
      inRangeCount,
      inRangePercent: Math.round((inRangeCount / filtered.length) * 100),
    },
  };
}

export function getConditionTrendDataFromState(
  state: VaultDatabaseState,
  conditionId: number,
  days?: number,
  nowMs: number = Date.now(),
): ConditionTrendData | null {
  const condition = state.conditions.find((c) => c.id === conditionId);
  if (!condition) {
    return null;
  }
  return computeConditionTrendData(condition, state.vital_logs, days, nowMs);
}
