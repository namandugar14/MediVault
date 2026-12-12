import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMedicalDocumentInState,
  addVitalLogInState,
  buildDatabaseSummary,
  CONDITION_PRESETS,
  createConditionInState,
  createEmptyVaultState,
  createUserWithDefaultsInState,
  deleteConditionInState,
  deleteMedicalDocumentInState,
  deleteVitalLogInState,
  evaluateVitalStatus,
  formatConditionRange,
  getConditionTrendDataFromState,
  getMedicalDocumentsFromState,
  getVitalLogsFromState,
  loadVaultState,
  loginUserInState,
  logoutUserInState,
  registerUserInState,
  resetVaultDatabase,
  saveDoctorEmailInState,
  saveVaultState,
  seedDefaultConditionsInState,
  updateUserInState,
  validateEmail,
  validateUserInput,
  type KeyValueStorage,
} from './medivaultStore';

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem(key) {
      return map.get(key) ?? null;
    },
    setItem(key, value) {
      map.set(key, value);
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

test('initializes medivault.db with all 4 tables and zero rows', () => {
  const storage = createMemoryStorage();
  const state = loadVaultState(storage);
  const summary = buildDatabaseSummary(state);

  assert.equal(summary.databaseName, 'medivault.db');
  assert.equal(summary.initialized, true);
  assert.equal(summary.foreignKeysEnabled, true);
  assert.deepEqual(summary.verifiedTables, [
    'users',
    'conditions',
    'vital_logs',
    'medical_documents',
  ]);
  assert.deepEqual(summary.counts, {
    users: 0,
    conditions: 0,
    vital_logs: 0,
    medical_documents: 0,
  });
  assert.equal(summary.activeUser, null);
});

test('validates patient profile inputs strictly before writing', () => {
  assert.equal(
    validateUserInput({ name: 'A', age: 30, blood_group: 'O+', emergency_contact: '555-0199' })
      .valid,
    false,
  );
  assert.equal(
    validateUserInput({ name: 'Maya Lin', age: 0, blood_group: 'O+', emergency_contact: '555-0199' })
      .valid,
    false,
  );
  assert.equal(
    validateUserInput({ name: 'Maya Lin', age: 30, blood_group: 'Z+', emergency_contact: '555-0199' })
      .valid,
    false,
  );
  assert.equal(
    validateUserInput({ name: 'Maya Lin', age: 30, blood_group: 'O+', emergency_contact: '123' })
      .valid,
    false,
  );
  assert.equal(
    validateUserInput({
      name: 'Maya Lin',
      age: 34,
      blood_group: 'O+',
      emergency_contact: '+1 555-0148',
    }).valid,
    true,
  );
});

test('creates user and seeds Blood Sugar and Blood Pressure templates idempotently', () => {
  const storage = createMemoryStorage();
  const initial = createEmptyVaultState('2026-12-09T10:00:00.000Z');
  const { state, user, conditions } = createUserWithDefaultsInState(
    initial,
    {
      name: 'Aarav Mehta',
      age: 34,
      blood_group: 'o+',
      emergency_contact: '+1 555-0148',
    },
    '2026-12-09T10:05:00.000Z',
  );

  assert.equal(user.id, 1);
  assert.equal(user.blood_group, 'O+');
  assert.equal(conditions.length, 2);
  assert.equal(formatConditionRange(conditions[0]), '70–140 mg/dL');
  assert.equal(formatConditionRange(conditions[1]), '90–120 / 60–80 mmHg');

  const secondSeed = seedDefaultConditionsInState(state, user.id);
  assert.equal(secondSeed.state.conditions.length, 2);

  saveVaultState(secondSeed.state, storage);
  const reloaded = loadVaultState(storage);
  assert.equal(reloaded.users.length, 1);
  assert.equal(reloaded.conditions.length, 2);

  const wiped = resetVaultDatabase(storage);
  assert.equal(wiped.users.length, 0);
  assert.equal(wiped.conditions.length, 0);
});

test('exports all 6 Chunk 2 condition presets and supports profile updates', () => {
  assert.deepEqual(
    CONDITION_PRESETS.map((p) => p.name),
    [
      'Blood Sugar',
      'Blood Pressure',
      'Thyroid TSH',
      'Total Cholesterol',
      'Uric Acid',
      'Body Weight',
    ],
  );

  const initial = createEmptyVaultState();
  const { state, user } = createUserWithDefaultsInState(initial, {
    name: 'Aarav Mehta',
    age: 34,
    blood_group: 'O+',
    emergency_contact: '+1 555-0148',
  });

  const updated = updateUserInState(state, user.id, {
    name: 'Aarav K. Mehta',
    age: 35,
    blood_group: 'a+',
    emergency_contact: '+1 555-0199',
  });

  assert.equal(updated.user.name, 'Aarav K. Mehta');
  assert.equal(updated.user.blood_group, 'A+');
});

test('evaluates normal, high, and low vital statuses for single and dual metrics', () => {
  const sugar = CONDITION_PRESETS[0];
  const bp = CONDITION_PRESETS[1];

  assert.equal(evaluateVitalStatus(sugar, 62).status, 'low');
  assert.equal(evaluateVitalStatus(sugar, 102).status, 'normal');
  assert.equal(evaluateVitalStatus(sugar, 168).status, 'high');

  assert.equal(evaluateVitalStatus(bp, 85, 70).status, 'low');
  assert.equal(evaluateVitalStatus(bp, 118, 76).status, 'normal');
  assert.equal(evaluateVitalStatus(bp, 138, 86).status, 'high');
  assert.equal(evaluateVitalStatus(bp, 115, 88).status, 'high');
});

test('adds, joins, filters, and deletes vital logs with strict dual-metric validation', () => {
  const initial = createEmptyVaultState();
  const { state: seeded, conditions } = createUserWithDefaultsInState(initial, {
    name: 'Aarav Mehta',
    age: 34,
    blood_group: 'O+',
    emergency_contact: '+1 555-0148',
  });

  const sugar = conditions[0];
  const bp = conditions[1];

  // Dual metric without value_2 must throw
  assert.throws(() => {
    addVitalLogInState(seeded, {
      condition_id: bp.id,
      value_1: 120,
      context_tag: 'Resting',
    });
  });

  const s1 = addVitalLogInState(
    seeded,
    {
      condition_id: sugar.id,
      value_1: 158,
      context_tag: 'Post-Meal',
      notes: 'After lunch',
      recorded_at: '2026-12-09T13:00:00.000Z',
    },
  );
  const s2 = addVitalLogInState(
    s1.state,
    {
      condition_id: bp.id,
      value_1: 118,
      value_2: 76,
      context_tag: 'Resting',
      recorded_at: '2026-12-09T14:00:00.000Z',
    },
  );

  const allLogs = getVitalLogsFromState(s2.state);
  assert.equal(allLogs.length, 2);
  assert.equal(allLogs[0].condition_name, 'Blood Pressure');
  assert.equal(allLogs[0].value_2, 76);
  assert.equal(allLogs[1].condition_name, 'Blood Sugar');

  const sugarOnly = getVitalLogsFromState(s2.state, sugar.id);
  assert.equal(sugarOnly.length, 1);
  assert.equal(sugarOnly[0].notes, 'After lunch');

  const afterDelete = deleteVitalLogInState(s2.state, s1.log.id);
  assert.equal(afterDelete.vital_logs.length, 1);
});

test('stores permanent vault copies for medical documents, supports General/condition filtering, and deletes cleanly', () => {
  const initial = createEmptyVaultState();
  const { state: seeded, user, conditions } = createUserWithDefaultsInState(initial, {
    name: 'Aarav Mehta',
    age: 34,
    blood_group: 'O+',
    emergency_contact: '+1 555-0148',
  });

  const sugar = conditions[0];
  const tsh = createConditionInState(seeded, user.id, CONDITION_PRESETS[2]);

  const d1 = addMedicalDocumentInState(
    tsh.state,
    {
      condition_id: sugar.id,
      title: 'HbA1c Lab Report',
      source_uri: 'file:///cache/hba1c.pdf',
      file_name: 'hba1c.pdf',
      file_type: 'application/pdf',
      document_date: '2026-12-08',
    },
    1700000001,
  );

  const d2 = addMedicalDocumentInState(
    d1.state,
    {
      condition_id: null,
      title: 'Annual Health Checkup',
      source_uri: 'file:///cache/checkup.jpg',
      file_name: 'checkup.jpg',
      file_type: 'image/jpeg',
      document_date: '2026-12-09',
    },
    1700000002,
  );

  assert.equal(d1.document.file_uri, 'file:///medivault/vault/1700000001_hba1c.pdf');

  const allDocs = getMedicalDocumentsFromState(d2.state);
  assert.equal(allDocs.length, 2);
  assert.equal(allDocs[0].title, 'Annual Health Checkup');
  assert.equal(allDocs[0].condition_name, null);
  assert.equal(allDocs[1].condition_name, 'Blood Sugar');

  const sugarDocs = getMedicalDocumentsFromState(d2.state, sugar.id);
  assert.equal(sugarDocs.length, 1);

  const afterCondDelete = deleteConditionInState(d2.state, sugar.id);
  assert.equal(
    afterCondDelete.medical_documents.find((d) => d.id === d1.document.id)?.condition_id,
    null,
  );

  const afterDocDelete = deleteMedicalDocumentInState(afterCondDelete, d2.document.id);
  assert.equal(afterDocDelete.medical_documents.length, 1);
});

test('computes chronological single-metric trend stats and respects days window filter', () => {
  const initial = createEmptyVaultState();
  const { state: seeded, conditions } = createUserWithDefaultsInState(initial, {
    name: 'Aarav Mehta',
    age: 34,
    blood_group: 'O+',
    emergency_contact: '+1 555-0148',
  });
  const sugar = conditions[0]; // 70-140 mg/dL
  const nowMs = Date.parse('2026-12-10T12:00:00.000Z');

  // Insert intentionally out of order + one older than 7 days
  let s = addVitalLogInState(seeded, {
    condition_id: sugar.id,
    value_1: 112,
    context_tag: 'Fasting',
    recorded_at: '2026-12-10T08:00:00.000Z',
  }).state;
  s = addVitalLogInState(s, {
    condition_id: sugar.id,
    value_1: 158,
    context_tag: 'Post-Meal',
    recorded_at: '2026-12-08T13:00:00.000Z',
  }).state;
  s = addVitalLogInState(s, {
    condition_id: sugar.id,
    value_1: 98,
    context_tag: 'Fasting',
    recorded_at: '2026-12-05T07:30:00.000Z',
  }).state;
  s = addVitalLogInState(s, {
    condition_id: sugar.id,
    value_1: 180,
    context_tag: 'Post-Meal',
    recorded_at: '2026-11-20T14:00:00.000Z',
  }).state;

  const sevenDay = getConditionTrendDataFromState(s, sugar.id, 7, nowMs);
  assert.ok(sevenDay);
  assert.equal(sevenDay.logs.length, 3);
  assert.deepEqual(
    sevenDay.logs.map((l) => l.value_1),
    [98, 158, 112],
  );
  assert.equal(sevenDay.stats.latest?.value_1, 112);
  assert.equal(sevenDay.stats.latest?.evaluation.status, 'normal');
  assert.equal(sevenDay.stats.average?.value_1, 122.7);
  assert.equal(sevenDay.stats.min?.value_1, 98);
  assert.equal(sevenDay.stats.max?.value_1, 158);
  assert.equal(sevenDay.stats.inRangeCount, 2);
  assert.equal(sevenDay.stats.inRangePercent, 67);

  const allTime = getConditionTrendDataFromState(s, sugar.id, undefined, nowMs);
  assert.ok(allTime);
  assert.equal(allTime.logs.length, 4);
  assert.equal(allTime.stats.max?.value_1, 180);
  assert.equal(allTime.stats.inRangePercent, 50);
});

test('computes dual-metric Blood Pressure trend stats and handles empty windows cleanly', () => {
  const initial = createEmptyVaultState();
  const { state: seeded, conditions } = createUserWithDefaultsInState(initial, {
    name: 'Aarav Mehta',
    age: 34,
    blood_group: 'O+',
    emergency_contact: '+1 555-0148',
  });
  const bp = conditions[1]; // 90-120 / 60-80 mmHg
  const nowMs = Date.parse('2026-12-10T12:00:00.000Z');

  const emptyTrend = getConditionTrendDataFromState(seeded, bp.id, 30, nowMs);
  assert.ok(emptyTrend);
  assert.equal(emptyTrend.logs.length, 0);
  assert.equal(emptyTrend.stats.latest, null);
  assert.equal(emptyTrend.stats.inRangePercent, null);

  let s = addVitalLogInState(seeded, {
    condition_id: bp.id,
    value_1: 118,
    value_2: 76,
    context_tag: 'Morning',
    recorded_at: '2026-12-08T08:00:00.000Z',
  }).state;
  s = addVitalLogInState(s, {
    condition_id: bp.id,
    value_1: 134,
    value_2: 86,
    context_tag: 'Resting',
    recorded_at: '2026-12-10T09:00:00.000Z',
  }).state;

  const bpTrend = getConditionTrendDataFromState(s, bp.id, 30, nowMs);
  assert.ok(bpTrend);
  assert.equal(bpTrend.logs.length, 2);
  assert.equal(bpTrend.stats.latest?.value_1, 134);
  assert.equal(bpTrend.stats.latest?.value_2, 86);
  assert.equal(bpTrend.stats.latest?.evaluation.status, 'high');
  assert.equal(bpTrend.stats.average?.value_1, 126);
  assert.equal(bpTrend.stats.average?.value_2, 81);
  assert.equal(bpTrend.stats.min?.value_1, 118);
  assert.equal(bpTrend.stats.min?.value_2, 76);
  assert.equal(bpTrend.stats.max?.value_1, 134);
  assert.equal(bpTrend.stats.max?.value_2, 86);
  assert.equal(bpTrend.stats.inRangePercent, 50);
});

test('registers, hashes passwords, authenticates, logs out, and isolates multiple local accounts', () => {
  const initial = createEmptyVaultState();

  const reg1 = registerUserInState(initial, {
    name: 'Aarav Mehta',
    email: 'Aarav@Example.com',
    password: 'secret-password',
    age: 34,
    blood_group: 'O+',
    emergency_contact: '+1 555-0148',
  });

  assert.equal(reg1.user.email, 'aarav@example.com');
  assert.ok(reg1.user.password?.startsWith('v1:'));
  assert.notEqual(reg1.user.password, 'secret-password');
  assert.equal(reg1.conditions.length, 2);
  assert.equal(reg1.state.currentUserId, reg1.user.id);

  // Duplicate email (case-insensitive) must fail
  assert.throws(() => {
    registerUserInState(reg1.state, {
      name: 'Duplicate',
      email: 'aarav@example.com',
      password: 'another-password',
      age: 30,
      blood_group: 'A+',
      emergency_contact: '+1 555-0100',
    });
  });

  // Add a vital log for user 1
  const withLog = addVitalLogInState(reg1.state, {
    condition_id: reg1.conditions[0].id,
    value_1: 105,
    context_tag: 'Fasting',
  }).state;

  // Log out clears active user
  const loggedOut = logoutUserInState(withLog);
  assert.equal(buildDatabaseSummary(loggedOut).activeUser, null);
  assert.equal(buildDatabaseSummary(loggedOut).conditions.length, 0);

  // Wrong password must fail
  assert.throws(() => {
    loginUserInState(loggedOut, 'aarav@example.com', 'wrong-password');
  });

  // Register second account and confirm isolation
  const reg2 = registerUserInState(loggedOut, {
    name: 'Priya Nair',
    email: 'priya@example.com',
    password: 'second-password',
    age: 29,
    blood_group: 'B+',
    emergency_contact: '+1 555-0199',
  });
  const priyaSummary = buildDatabaseSummary(reg2.state);
  assert.equal(priyaSummary.activeUser?.name, 'Priya Nair');
  assert.equal(priyaSummary.vitalLogs.length, 0);

  // Log back in as Aarav and verify his log is restored
  const relogin = loginUserInState(reg2.state, 'AARAV@EXAMPLE.COM', 'secret-password');
  const aaravSummary = buildDatabaseSummary(relogin.state);
  assert.equal(aaravSummary.activeUser?.name, 'Aarav Mehta');
  assert.equal(aaravSummary.vitalLogs.length, 1);
});

test('validates and persists recipient doctor email safely', () => {
  assert.equal(validateEmail('doctor@clinic.org'), true);
  assert.equal(validateEmail('bad-email'), false);
  assert.equal(validateEmail('doctor@clinic.org\r\nBcc:evil@x.com'), false);

  const initial = createEmptyVaultState();
  const saved = saveDoctorEmailInState(initial, 'Dr.Smith@Clinic.org');
  assert.equal(saved.savedDoctorEmail, 'dr.smith@clinic.org');

  assert.throws(() => {
    saveDoctorEmailInState(saved, 'not-an-email');
  });
});

