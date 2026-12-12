import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMedicalDocumentInState,
  addVitalLogInState,
  buildDatabaseSummary,
  createEmptyVaultState,
  createUserWithDefaultsInState,
} from './medivaultStore';
import {
  buildConditionSummaryRows,
  buildReportFileName,
  escapeHtml,
  filterDoctorReportData,
  generateDoctorReportHtml,
} from './pdfReportHtml';

test('formats deterministic MediVault PDF filename and escapes HTML safely', () => {
  const fixedDate = new Date(2026, 11, 10, 9, 30, 0);
  assert.equal(buildReportFileName(fixedDate), 'MediVault_Health_Summary_2026-12-10.pdf');
  assert.equal(
    escapeHtml('<script>alert("x")</script> & \'test\''),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;test&#39;',
  );
});

test('filters doctor report logs by timeframe and selected conditions and computes summary stats', () => {
  const initial = createEmptyVaultState();
  const { state: seeded, user, conditions } = createUserWithDefaultsInState(initial, {
    name: 'Aarav Mehta',
    age: 34,
    blood_group: 'O+',
    emergency_contact: '+1 555-0148',
  });
  const sugar = conditions[0];
  const bp = conditions[1];
  const nowMs = Date.parse('2026-12-10T12:00:00.000Z');

  let s = addVitalLogInState(seeded, {
    condition_id: sugar.id,
    value_1: 110,
    context_tag: 'Fasting',
    notes: 'Before breakfast',
    recorded_at: '2026-12-09T08:00:00.000Z',
  }).state;
  s = addVitalLogInState(s, {
    condition_id: sugar.id,
    value_1: 162,
    context_tag: 'Post-Meal',
    notes: 'After lunch <sweet>',
    recorded_at: '2026-12-10T13:00:00.000Z',
  }).state;
  s = addVitalLogInState(s, {
    condition_id: sugar.id,
    value_1: 95,
    context_tag: 'Fasting',
    recorded_at: '2026-11-01T08:00:00.000Z',
  }).state;
  s = addVitalLogInState(s, {
    condition_id: bp.id,
    value_1: 128,
    value_2: 84,
    context_tag: 'Resting',
    recorded_at: '2026-12-10T09:00:00.000Z',
  }).state;
  s = addMedicalDocumentInState(s, {
    condition_id: sugar.id,
    title: 'HbA1c Q4 Lab Report',
    source_uri: 'file:///cache/hba1c.pdf',
    file_name: 'hba1c.pdf',
    file_type: 'application/pdf',
    document_date: '2026-12-08',
  }).state;
  s = addMedicalDocumentInState(s, {
    condition_id: null,
    title: 'General Prescription',
    source_uri: 'file:///cache/rx.jpg',
    file_name: 'rx.jpg',
    file_type: 'image/jpeg',
    document_date: '2026-12-09',
  }).state;

  const summary = buildDatabaseSummary(s);

  const filtered7d = filterDoctorReportData({
    allConditions: summary.conditions,
    selectedConditionIds: [sugar.id],
    allVitalLogs: summary.vitalLogs,
    allDocuments: summary.medicalDocuments,
    days: 7,
    includeDocuments: true,
    nowMs,
  });

  assert.equal(filtered7d.conditions.length, 1);
  assert.equal(filtered7d.vitalLogs.length, 2);
  assert.equal(filtered7d.vitalLogs[0].value_1, 110);
  assert.equal(filtered7d.vitalLogs[1].value_1, 162);
  // Includes General (null) + Blood Sugar doc
  assert.equal(filtered7d.documents.length, 2);

  const rows = buildConditionSummaryRows(
    filtered7d.conditions,
    filtered7d.vitalLogs,
    7,
    nowMs,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].averageText, '136 mg/dL');
  assert.equal(rows[0].minMaxText, '110 – 162 mg/dL');
  assert.equal(rows[0].totalReadings, 2);
  assert.equal(rows[0].inRangePercentText, '50% (1/2)');

  const htmlWithDocs = generateDoctorReportHtml({
    user,
    conditions: filtered7d.conditions,
    vitalLogs: filtered7d.vitalLogs,
    documents: filtered7d.documents,
    timeframeLabel: 'Last 7 Days',
    days: 7,
    includeDocuments: true,
    generatedAt: new Date(nowMs),
  });

  assert.ok(htmlWithDocs.includes('MediVault — Personal Health Summary'));
  assert.ok(htmlWithDocs.includes('Aarav Mehta'));
  assert.ok(htmlWithDocs.includes('After lunch &lt;sweet&gt;'));
  assert.ok(htmlWithDocs.includes('Indexed Lab Reports'));
  assert.ok(htmlWithDocs.includes('HbA1c Q4 Lab Report'));
  assert.ok(htmlWithDocs.includes('badge-high'));
  assert.ok(htmlWithDocs.includes('badge-normal'));

  const htmlWithoutDocs = generateDoctorReportHtml({
    user,
    conditions: filtered7d.conditions,
    vitalLogs: filtered7d.vitalLogs,
    documents: [],
    timeframeLabel: 'Last 7 Days',
    days: 7,
    includeDocuments: false,
    generatedAt: new Date(nowMs),
  });
  assert.ok(!htmlWithoutDocs.includes('Indexed Lab Reports'));
});
