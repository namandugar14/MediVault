import {
  computeConditionTrendData,
  evaluateVitalStatus,
  formatConditionRange,
  type ConditionRecord,
  type MedicalDocumentWithCondition,
  type UserRecord,
  type VitalLogWithCondition,
} from './medivaultStore';

export type DoctorReportRangeKey = '7D' | '30D' | '90D' | 'ALL';

export interface DoctorReportRangeOption {
  key: DoctorReportRangeKey;
  label: string;
  days: number | undefined;
}

export const DOCTOR_REPORT_RANGE_OPTIONS: ReadonlyArray<DoctorReportRangeOption> = [
  { key: '7D', label: 'Last 7 Days', days: 7 },
  { key: '30D', label: 'Last 30 Days', days: 30 },
  { key: '90D', label: 'Last 90 Days', days: 90 },
  { key: 'ALL', label: 'All History', days: undefined },
];

export interface DoctorReportPayload {
  user: UserRecord;
  conditions: ReadonlyArray<ConditionRecord>;
  vitalLogs: ReadonlyArray<VitalLogWithCondition>;
  documents: ReadonlyArray<MedicalDocumentWithCondition>;
  timeframeLabel: string;
  days?: number;
  includeDocuments: boolean;
  generatedAt?: Date;
}

export interface ConditionSummaryRow {
  condition: ConditionRecord;
  targetRange: string;
  averageText: string;
  minMaxText: string;
  totalReadings: number;
  inRangePercentText: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildReportFileName(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `MediVault_Health_Summary_${year}-${month}-${day}.pdf`;
}

function formatReadingValue(
  value1: number,
  value2: number | null,
  unit: string,
): string {
  if (value2 !== null) {
    return `${value1} / ${value2} ${unit}`;
  }
  return `${value1} ${unit}`;
}

function formatReadableDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatFileTypeLabel(fileType: string): string {
  const lower = fileType.toLowerCase();
  if (lower.includes('pdf')) return 'PDF Document';
  if (lower.includes('png')) return 'PNG Image';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'JPEG Image';
  if (lower.includes('image')) return 'Image Scan';
  return fileType || 'Medical File';
}

export function filterDoctorReportData(params: {
  allConditions: ReadonlyArray<ConditionRecord>;
  selectedConditionIds: ReadonlyArray<number>;
  allVitalLogs: ReadonlyArray<VitalLogWithCondition>;
  allDocuments: ReadonlyArray<MedicalDocumentWithCondition>;
  days?: number;
  includeDocuments: boolean;
  nowMs?: number;
}): {
  conditions: ConditionRecord[];
  vitalLogs: VitalLogWithCondition[];
  documents: MedicalDocumentWithCondition[];
} {
  const selectedSet = new Set(params.selectedConditionIds);
  const conditions = params.allConditions.filter((c) => selectedSet.has(c.id));
  const nowMs = params.nowMs ?? Date.now();
  const cutoffIso =
    params.days !== undefined && params.days > 0
      ? new Date(nowMs - params.days * 24 * 60 * 60 * 1000).toISOString()
      : null;

  const vitalLogs = params.allVitalLogs
    .filter((log) => selectedSet.has(log.condition_id))
    .filter((log) => (cutoffIso ? log.recorded_at >= cutoffIso : true))
    .slice()
    .sort((a, b) => {
      const byDate = a.recorded_at.localeCompare(b.recorded_at);
      return byDate !== 0 ? byDate : a.id - b.id;
    });

  const documents = params.includeDocuments
    ? params.allDocuments
        .filter(
          (doc) => doc.condition_id === null || selectedSet.has(doc.condition_id),
        )
        .slice()
        .sort((a, b) => {
          const byDate = b.document_date.localeCompare(a.document_date);
          return byDate !== 0 ? byDate : b.id - a.id;
        })
    : [];

  return { conditions, vitalLogs, documents };
}

export function buildConditionSummaryRows(
  conditions: ReadonlyArray<ConditionRecord>,
  vitalLogs: ReadonlyArray<VitalLogWithCondition>,
  days?: number,
  nowMs: number = Date.now(),
): ConditionSummaryRow[] {
  return conditions.map((condition) => {
    const trend = computeConditionTrendData(condition, vitalLogs, days, nowMs);
    const { stats } = trend;

    const averageText = stats.average
      ? formatReadingValue(stats.average.value_1, stats.average.value_2, condition.unit)
      : '—';

    const minMaxText =
      stats.min && stats.max
        ? stats.min.value_2 !== null && stats.max.value_2 !== null
          ? `${stats.min.value_1}/${stats.min.value_2} – ${stats.max.value_1}/${stats.max.value_2} ${condition.unit}`
          : `${stats.min.value_1} – ${stats.max.value_1} ${condition.unit}`
        : '—';

    const inRangePercentText =
      stats.inRangePercent !== null
        ? `${stats.inRangePercent}% (${stats.inRangeCount}/${stats.count})`
        : '—';

    return {
      condition,
      targetRange: formatConditionRange(condition),
      averageText,
      minMaxText,
      totalReadings: stats.count,
      inRangePercentText,
    };
  });
}

export function generateDoctorReportHtml(payload: DoctorReportPayload): string {
  const generatedAt = payload.generatedAt ?? new Date();
  const generatedText = formatReadableDateTime(generatedAt.toISOString());

  const summaryRows = buildConditionSummaryRows(
    payload.conditions,
    payload.vitalLogs,
    payload.days,
    generatedAt.getTime(),
  );

  const sortedLogs = payload.vitalLogs.slice().sort((a, b) => {
    const byDate = a.recorded_at.localeCompare(b.recorded_at);
    return byDate !== 0 ? byDate : a.id - b.id;
  });

  const conditionSummaryHtml =
    summaryRows.length > 0
      ? summaryRows
          .map(
            (row) => `
            <tr>
              <td>
                <span class="dot" style="background:${escapeHtml(row.condition.color_hex)};"></span>
                <strong>${escapeHtml(row.condition.name)}</strong>
              </td>
              <td class="num">${escapeHtml(row.targetRange)}</td>
              <td class="num">${escapeHtml(row.averageText)}</td>
              <td class="num">${escapeHtml(row.minMaxText)}</td>
              <td class="num center">${row.totalReadings}</td>
              <td class="num center">${escapeHtml(row.inRangePercentText)}</td>
            </tr>`,
          )
          .join('')
      : `<tr><td colspan="6" class="empty-cell">No conditions selected for this summary.</td></tr>`;

  const vitalsLogHtml =
    sortedLogs.length > 0
      ? sortedLogs
          .map((log) => {
            const evaluation = evaluateVitalStatus(
              {
                metric_type: log.metric_type,
                min_normal: log.min_normal,
                max_normal: log.max_normal,
                secondary_min: log.secondary_min,
                secondary_max: log.secondary_max,
                unit: log.condition_unit,
              },
              log.value_1,
              log.value_2,
            );
            const badgeClass =
              evaluation.status === 'high'
                ? 'badge-high'
                : evaluation.status === 'low'
                ? 'badge-low'
                : 'badge-normal';
            const readingText = formatReadingValue(
              log.value_1,
              log.value_2,
              log.condition_unit,
            );
            return `
            <tr>
              <td class="num nowrap">${escapeHtml(formatReadableDateTime(log.recorded_at))}</td>
              <td>${escapeHtml(log.condition_name)}</td>
              <td class="num"><strong>${escapeHtml(readingText)}</strong></td>
              <td class="center"><span class="badge ${badgeClass}">${escapeHtml(evaluation.label)}</span></td>
              <td>${escapeHtml(log.context_tag)}</td>
              <td>${log.notes ? escapeHtml(log.notes) : '<span class="muted">—</span>'}</td>
            </tr>`;
          })
          .join('')
      : `<tr><td colspan="6" class="empty-cell">No vital readings recorded in the selected timeframe.</td></tr>`;

  const documentsAppendixHtml = payload.includeDocuments
    ? `
    <section class="section">
      <h2>Indexed Lab Reports &amp; Medical Documents</h2>
      <table>
        <thead>
          <tr>
            <th>Document Title</th>
            <th>Linked Condition</th>
            <th>Document Date</th>
            <th>File Type</th>
          </tr>
        </thead>
        <tbody>
          ${
            payload.documents.length > 0
              ? payload.documents
                  .map(
                    (doc) => `
                  <tr>
                    <td><strong>${escapeHtml(doc.title)}</strong></td>
                    <td>${escapeHtml(doc.condition_name ?? 'General')}</td>
                    <td class="num nowrap">${escapeHtml(doc.document_date)}</td>
                    <td>${escapeHtml(formatFileTypeLabel(doc.file_type))}</td>
                  </tr>`,
                  )
                  .join('')
              : `<tr><td colspan="4" class="empty-cell">No medical reports stored for the selected conditions.</td></tr>`
          }
        </tbody>
      </table>
    </section>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>MediVault — Personal Health Summary</title>
    <style>
      * { box-sizing: border-box; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        color: #0F172A;
        background: #FFFFFF;
        margin: 0;
        padding: 28px;
        font-size: 12px;
        line-height: 1.45;
      }
      .header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        border-bottom: 2px solid #0D9488;
        padding-bottom: 14px;
        margin-bottom: 18px;
        gap: 16px;
      }
      .brand-title {
        margin: 0;
        font-size: 20px;
        font-weight: 700;
        color: #0F172A;
        letter-spacing: -0.02em;
      }
      .brand-subtitle {
        margin: 4px 0 0;
        font-size: 11px;
        color: #475569;
      }
      .header-meta {
        text-align: right;
        font-size: 11px;
        color: #475569;
        font-variant-numeric: tabular-nums;
      }
      .header-meta strong {
        color: #0F172A;
      }
      .demographics {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 10px;
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 10px;
        padding: 12px 14px;
        margin-bottom: 20px;
      }
      .demo-label {
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #64748B;
        font-weight: 600;
      }
      .demo-value {
        font-size: 13px;
        font-weight: 700;
        color: #0F172A;
        margin-top: 3px;
        font-variant-numeric: tabular-nums;
      }
      .blood-tag {
        display: inline-block;
        padding: 1px 7px;
        border-radius: 6px;
        background: #FEF2F2;
        border: 1px solid #FECACA;
        color: #B91C1C;
      }
      .section {
        margin-bottom: 20px;
        page-break-inside: avoid;
      }
      .section-logs {
        margin-bottom: 20px;
      }
      h2 {
        margin: 0 0 8px;
        font-size: 13px;
        font-weight: 700;
        color: #0F172A;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        border: 1px solid #E2E8F0;
      }
      th {
        background: #F1F5F9;
        color: #334155;
        font-size: 10.5px;
        font-weight: 700;
        text-align: left;
        padding: 8px 9px;
        border-bottom: 1px solid #CBD5E1;
      }
      td {
        padding: 7px 9px;
        border-bottom: 1px solid #E2E8F0;
        vertical-align: top;
        font-size: 11.5px;
        color: #1E293B;
      }
      tr:last-child td {
        border-bottom: none;
      }
      .num {
        font-variant-numeric: tabular-nums;
      }
      .nowrap {
        white-space: nowrap;
      }
      .center {
        text-align: center;
      }
      .dot {
        display: inline-block;
        width: 8px;
        height: 8px;
        border-radius: 2px;
        margin-right: 6px;
        vertical-align: middle;
      }
      .badge {
        display: inline-block;
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        border: 1px solid transparent;
      }
      .badge-normal {
        background: #F0FDFA;
        color: #0F766E;
        border-color: #CCFBF1;
      }
      .badge-high {
        background: #FEF2F2;
        color: #B91C1C;
        border-color: #FECACA;
      }
      .badge-low {
        background: #FFFBEB;
        color: #B45309;
        border-color: #FDE68A;
      }
      .muted {
        color: #94A3B8;
      }
      .empty-cell {
        text-align: center;
        color: #64748B;
        padding: 14px;
        font-style: italic;
      }
      .footer {
        margin-top: 24px;
        padding-top: 10px;
        border-top: 1px solid #E2E8F0;
        font-size: 10px;
        color: #64748B;
        display: flex;
        justify-content: space-between;
      }
      @media print {
        body { padding: 14px; }
      }
    </style>
  </head>
  <body>
    <header class="header">
      <div>
        <h1 class="brand-title">MediVault — Personal Health Summary</h1>
        <p class="brand-subtitle">Offline Patient Record &amp; Clinical Vitals Export</p>
      </div>
      <div class="header-meta">
        <div><strong>Timeframe:</strong> ${escapeHtml(payload.timeframeLabel)}</div>
        <div><strong>Generated:</strong> ${escapeHtml(generatedText)}</div>
      </div>
    </header>

    <section class="demographics">
      <div>
        <div class="demo-label">Patient Name</div>
        <div class="demo-value">${escapeHtml(payload.user.name)}</div>
      </div>
      <div>
        <div class="demo-label">Age</div>
        <div class="demo-value">${payload.user.age} yrs</div>
      </div>
      <div>
        <div class="demo-label">Blood Group</div>
        <div class="demo-value"><span class="blood-tag">${escapeHtml(payload.user.blood_group)}</span></div>
      </div>
      <div>
        <div class="demo-label">Emergency Contact</div>
        <div class="demo-value">${escapeHtml(payload.user.emergency_contact)}</div>
      </div>
    </section>

    <section class="section">
      <h2>Condition Summary</h2>
      <table>
        <thead>
          <tr>
            <th>Condition</th>
            <th>Target Normal Range</th>
            <th>Period Average</th>
            <th>Min – Max</th>
            <th class="center">Readings</th>
            <th class="center">In-Range %</th>
          </tr>
        </thead>
        <tbody>
          ${conditionSummaryHtml}
        </tbody>
      </table>
    </section>

    <section class="section-logs">
      <h2>Chronological Vitals Log (${sortedLogs.length})</h2>
      <table>
        <thead>
          <tr>
            <th>Date &amp; Time</th>
            <th>Condition</th>
            <th>Reading</th>
            <th class="center">Status</th>
            <th>Context</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          ${vitalsLogHtml}
        </tbody>
      </table>
    </section>

    ${documentsAppendixHtml}

    <footer class="footer">
      <span>Generated locally on-device by MediVault</span>
      <span>Patient-maintained record for clinical consultation</span>
    </footer>
  </body>
</html>`;
}
