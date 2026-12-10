import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as MailComposer from 'expo-mail-composer';
import * as FileSystem from 'expo-file-system/legacy';
import {
  DoctorReportPayload,
  evaluateVitalStatus,
  formatConditionRange,
  validateEmail,
} from '../database/db';

function escapeHtml(value: string | number | null | undefined): string {
  const str = value == null ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function buildReportFileName(patientName: string): string {
  const safeName = patientName
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const stamp = new Date().toISOString().slice(0, 10);
  return `MediVault_${safeName || 'Patient'}_${stamp}.pdf`;
}

export function buildDoctorReportHtml(payload: DoctorReportPayload): string {
  const summaryRows = payload.condition_summaries
    .map((item) => {
      const c = item.condition;
      const targetRange = formatConditionRange(c);

      const avgText =
        item.avg_1 === null
          ? '—'
          : c.metric_type === 'dual' && item.avg_2 !== null
          ? `${item.avg_1}/${item.avg_2} ${c.unit}`
          : `${item.avg_1} ${c.unit}`;

      const minMaxText =
        item.min_1 === null || item.max_1 === null
          ? '—'
          : c.metric_type === 'dual' && item.min_2 !== null && item.max_2 !== null
          ? `${item.min_1}–${item.max_1} / ${item.min_2}–${item.max_2}`
          : `${item.min_1}–${item.max_1}`;

      const pctText = item.total_readings > 0 ? `${item.in_range_pct}%` : '—';

      return `
        <tr>
          <td><strong>${escapeHtml(c.name)}</strong></td>
          <td class="num">${escapeHtml(targetRange)}</td>
          <td class="num">${escapeHtml(avgText)}</td>
          <td class="num">${escapeHtml(minMaxText)}</td>
          <td class="num">${escapeHtml(item.total_readings)}</td>
          <td class="num"><strong>${escapeHtml(pctText)}</strong></td>
        </tr>`;
    })
    .join('');

  const logRows =
    payload.vital_logs.length > 0
      ? payload.vital_logs
          .map((log) => {
            const status = evaluateVitalStatus(
              {
                metric_type: log.metric_type,
                min_normal: log.min_normal,
                max_normal: log.max_normal,
                secondary_min: log.secondary_min,
                secondary_max: log.secondary_max,
                unit: log.condition_unit,
              },
              log.value_1,
              log.value_2
            );
            const reading =
              log.metric_type === 'dual' && log.value_2 !== null
                ? `${log.value_1}/${log.value_2} ${log.condition_unit}`
                : `${log.value_1} ${log.condition_unit}`;
            const statusLabel =
              status === 'normal' ? 'In Range' : status === 'high' ? 'High' : 'Low';
            const statusClass =
              status === 'normal' ? 'badge-ok' : status === 'high' ? 'badge-high' : 'badge-low';

            return `
              <tr>
                <td class="num">${escapeHtml(formatDateTime(log.recorded_at))}</td>
                <td>${escapeHtml(log.condition_name)}</td>
                <td class="num"><strong>${escapeHtml(reading)}</strong></td>
                <td><span class="badge ${statusClass}">${escapeHtml(statusLabel)}</span></td>
                <td>${escapeHtml(log.context_tag)}</td>
                <td>${escapeHtml(log.notes || '—')}</td>
              </tr>`;
          })
          .join('')
      : `<tr><td colspan="6" class="empty">No readings recorded during this period.</td></tr>`;

  const docRows =
    payload.medical_documents.length > 0
      ? payload.medical_documents
          .map(
            (doc) => `
            <tr>
              <td class="num">${escapeHtml(formatShortDate(doc.document_date))}</td>
              <td><strong>${escapeHtml(doc.title)}</strong></td>
              <td>${escapeHtml(doc.condition_name || 'General')}</td>
              <td>${escapeHtml(doc.file_type.includes('pdf') ? 'PDF Document' : 'Image')}</td>
            </tr>`
          )
          .join('')
      : `<tr><td colspan="4" class="empty">No linked lab reports on file.</td></tr>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>MediVault — Personal Health Summary</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0F172A;
      margin: 0;
      padding: 28px;
      font-size: 12px;
      line-height: 1.45;
      background: #FFFFFF;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #0D9488;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .brand { font-size: 20px; font-weight: 700; color: #0F172A; }
    .brand-sub { font-size: 12px; color: #475569; margin-top: 2px; }
    .meta { text-align: right; font-size: 11px; color: #475569; }
    .patient-box {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 12px 14px;
      margin-bottom: 20px;
    }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B; margin-bottom: 3px; }
    .value { font-size: 13px; font-weight: 600; color: #0F172A; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em; color: #0F172A; margin: 20px 0 8px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; background: #F1F5F9; padding: 8px 10px; border-bottom: 1px solid #CBD5E1; }
    td { padding: 8px 10px; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: 600; }
    .badge-ok { background: #ECFDF5; color: #047857; }
    .badge-high { background: #FEF2F2; color: #B91C1C; }
    .badge-low { background: #EFF6FF; color: #1D4ED8; }
    .empty { text-align: center; color: #64748B; padding: 14px; }
    .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #E2E8F0; font-size: 10px; color: #64748B; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">MediVault — Personal Health Summary</div>
      <div class="brand-sub">Patient-recorded vitals and lab document index</div>
    </div>
    <div class="meta">
      <div><strong>Period:</strong> ${escapeHtml(payload.timeframe_label)}</div>
      <div><strong>Generated:</strong> ${escapeHtml(formatDateTime(payload.generated_at))}</div>
    </div>
  </div>

  <div class="patient-box">
    <div><div class="label">Patient Name</div><div class="value">${escapeHtml(payload.user.name)}</div></div>
    <div><div class="label">Age</div><div class="value">${escapeHtml(payload.user.age)} years</div></div>
    <div><div class="label">Blood Group</div><div class="value">${escapeHtml(payload.user.blood_group)}</div></div>
    <div><div class="label">Emergency Contact</div><div class="value">${escapeHtml(payload.user.emergency_contact)}</div></div>
  </div>

  <h2>Condition Summary</h2>
  <table>
    <thead>
      <tr>
        <th>Condition</th>
        <th>Normal Target</th>
        <th>Average</th>
        <th>Min–Max</th>
        <th>Readings</th>
        <th>In Range</th>
      </tr>
    </thead>
    <tbody>${summaryRows}</tbody>
  </table>

  <h2>Chronological Vitals Log</h2>
  <table>
    <thead>
      <tr>
        <th>Date & Time</th>
        <th>Condition</th>
        <th>Reading</th>
        <th>Status</th>
        <th>Context</th>
        <th>Notes</th>
      </tr>
    </thead>
    <tbody>${logRows}</tbody>
  </table>

  <h2>Linked Lab Reports</h2>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Document Title</th>
        <th>Condition</th>
        <th>Type</th>
      </tr>
    </thead>
    <tbody>${docRows}</tbody>
  </table>

  <div class="footer">
    <span>Generated offline with MediVault</span>
    <span>For clinical review alongside laboratory originals</span>
  </div>
</body>
</html>`;
}

export async function generateDoctorPdfFile(
  payload: DoctorReportPayload
): Promise<{ fileUri: string; fileName: string }> {
  const html = buildDoctorReportHtml(payload);
  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
  });
  const fileName = buildReportFileName(payload.user.name);

  if (FileSystem.cacheDirectory) {
    const namedUri = `${FileSystem.cacheDirectory}${fileName}`;
    try {
      await FileSystem.copyAsync({ from: uri, to: namedUri });
      return { fileUri: namedUri, fileName };
    } catch {
      return { fileUri: uri, fileName };
    }
  }

  return { fileUri: uri, fileName };
}

export async function generateAndShareDoctorPdf(
  payload: DoctorReportPayload
): Promise<string> {
  const { fileUri } = await generateDoctorPdfFile(payload);
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(fileUri, {
    mimeType: 'application/pdf',
    dialogTitle: `Share ${payload.user.name} Health Summary`,
    UTI: 'com.adobe.pdf',
  });
  return fileUri;
}

export interface EmailDoctorPdfResult {
  status: 'sent' | 'saved' | 'cancelled' | 'undetermined' | 'unavailable';
  fileUri: string;
}

export async function sendDoctorPdfViaEmail(
  payload: DoctorReportPayload,
  recipientEmail: string
): Promise<EmailDoctorPdfResult> {
  const cleanEmail = recipientEmail.trim();
  if (!validateEmail(cleanEmail)) {
    throw new Error('Please enter a valid recipient email address.');
  }

  const { fileUri } = await generateDoctorPdfFile(payload);
  const available = await MailComposer.isAvailableAsync();

  if (!available) {
    return {
      status: 'unavailable',
      fileUri,
    };
  }

  const subject = `MediVault Health Summary — ${payload.user.name} (${payload.timeframe_label})`;
  const body = [
    'Hello,',
    '',
    `Attached is the MediVault Personal Health Summary for ${payload.user.name} covering ${payload.timeframe_label}.`,
    `Included conditions: ${payload.conditions.map((c) => c.name).join(', ') || 'None'}.`,
    `Total readings included: ${payload.vital_logs.length}.`,
    '',
    'Sent from MediVault',
  ].join('\n');

  const res = await MailComposer.composeAsync({
    recipients: [cleanEmail],
    subject,
    body,
    attachments: [fileUri],
  });

  return {
    status: res.status,
    fileUri,
  };
}
