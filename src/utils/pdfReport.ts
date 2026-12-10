import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as MailComposer from 'expo-mail-composer';
import * as FileSystem from 'expo-file-system/legacy';
import {
  formatConditionRange,
  type Condition,
  type MedicalDocumentWithCondition,
  type User,
  type VitalLogWithCondition,
} from '../database/db';

export interface ClinicalReportInput {
  user: User;
  conditions: Condition[];
  logs: VitalLogWithCondition[];
  documents: MedicalDocumentWithCondition[];
  periodLabel: string;
  generatedAt?: Date;
}

function escapeHtml(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTime(iso: string | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function isReadingInRange(log: VitalLogWithCondition): boolean | null {
  const hasPrimary = log.min_normal !== null && log.max_normal !== null;
  if (!hasPrimary) return null;

  const primaryOk =
    log.value_1 >= (log.min_normal as number) && log.value_1 <= (log.max_normal as number);

  if (log.metric_type === 'dual') {
    const hasSecondary = log.secondary_min !== null && log.secondary_max !== null;
    if (log.value_2 === null || !hasSecondary) return primaryOk;
    const secondaryOk =
      log.value_2 >= (log.secondary_min as number) && log.value_2 <= (log.secondary_max as number);
    return primaryOk && secondaryOk;
  }

  return primaryOk;
}

function formatReadingValue(
  value1: number,
  value2: number | null,
  metricType: 'single' | 'dual',
  unit: string
): string {
  if (metricType === 'dual' && value2 !== null) {
    return `${formatNumber(value1)}/${formatNumber(value2)} ${unit}`;
  }
  return `${formatNumber(value1)} ${unit}`;
}

export function buildClinicalReportHtml(payload: ClinicalReportInput): string {
  const { user, conditions, logs, documents, periodLabel } = payload;
  const generatedAt = payload.generatedAt ?? new Date();

  const sortedLogs = [...logs].sort(
    (a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime()
  );

  const conditionSummaryRows = conditions
    .map((condition) => {
      const condLogs = sortedLogs.filter((l) => l.condition_id === condition.id);
      if (condLogs.length === 0) {
        return `
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-weight:600;color:#0F172A;">
              ${escapeHtml(condition.name)}
            </td>
            <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;">
              ${escapeHtml(formatConditionRange(condition))}
            </td>
            <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#94A3B8;" colspan="4">
              No readings recorded in this timeframe
            </td>
          </tr>
        `;
      }

      const latest = condLogs[0];
      const v1Values = condLogs.map((l) => l.value_1);
      const avg1 = v1Values.reduce((sum, v) => sum + v, 0) / v1Values.length;
      const min1 = Math.min(...v1Values);
      const max1 = Math.max(...v1Values);

      let avgDisplay = `${formatNumber(avg1)} ${condition.unit}`;
      let minMaxDisplay = `${formatNumber(min1)} – ${formatNumber(max1)} ${condition.unit}`;

      if (condition.metric_type === 'dual') {
        const v2Values = condLogs
          .map((l) => l.value_2)
          .filter((v): v is number => v !== null && !Number.isNaN(v));
        if (v2Values.length > 0) {
          const avg2 = v2Values.reduce((sum, v) => sum + v, 0) / v2Values.length;
          const min2 = Math.min(...v2Values);
          const max2 = Math.max(...v2Values);
          avgDisplay = `${formatNumber(avg1)}/${formatNumber(avg2)} ${condition.unit}`;
          minMaxDisplay = `${formatNumber(min1)}/${formatNumber(min2)} – ${formatNumber(max1)}/${formatNumber(max2)} ${condition.unit}`;
        }
      }

      const evaluated = condLogs
        .map((l) => isReadingInRange(l))
        .filter((flag): flag is boolean => flag !== null);
      const inRangePct =
        evaluated.length > 0
          ? `${Math.round((evaluated.filter(Boolean).length / evaluated.length) * 100)}%`
          : '—';

      return `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-weight:600;color:#0F172A;">
            ${escapeHtml(condition.name)}
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;">
            ${escapeHtml(formatConditionRange(condition))}
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-weight:600;color:#0F172A;font-variant-numeric:tabular-nums;">
            ${escapeHtml(formatReadingValue(latest.value_1, latest.value_2, condition.metric_type, condition.unit))}
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#334155;font-variant-numeric:tabular-nums;">
            ${escapeHtml(avgDisplay)}
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#334155;font-size:12px;font-variant-numeric:tabular-nums;">
            ${escapeHtml(minMaxDisplay)}
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-weight:600;color:#0F766E;font-variant-numeric:tabular-nums;">
            ${escapeHtml(inRangePct)} (${condLogs.length})
          </td>
        </tr>
      `;
    })
    .join('');

  const vitalLogRows = sortedLogs
    .slice(0, 120)
    .map((log) => {
      const inRange = isReadingInRange(log);
      const statusLabel = inRange === null ? 'Logged' : inRange ? 'In Range' : 'Outside Range';
      const statusBg = inRange === null ? '#F1F5F9' : inRange ? '#CCFBF1' : '#FEE2E2';
      const statusColor = inRange === null ? '#475569' : inRange ? '#0F766E' : '#B91C1C';

      return `
        <tr>
          <td style="padding:9px 10px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;white-space:nowrap;">
            ${escapeHtml(formatDateTime(log.recorded_at))}
          </td>
          <td style="padding:9px 10px;border-bottom:1px solid #E2E8F0;font-weight:600;color:#0F172A;font-size:13px;">
            ${escapeHtml(log.condition_name)}
          </td>
          <td style="padding:9px 10px;border-bottom:1px solid #E2E8F0;font-weight:700;color:#0F172A;font-size:13px;font-variant-numeric:tabular-nums;">
            ${escapeHtml(formatReadingValue(log.value_1, log.value_2, log.metric_type, log.condition_unit))}
          </td>
          <td style="padding:9px 10px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;">
            ${escapeHtml(log.context_tag || '—')}
          </td>
          <td style="padding:9px 10px;border-bottom:1px solid #E2E8F0;">
            <span style="display:inline-block;padding:3px 8px;border-radius:999px;background-color:${statusBg};color:${statusColor};font-size:11px;font-weight:600;">
              ${escapeHtml(statusLabel)}
            </span>
          </td>
          <td style="padding:9px 10px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;">
            ${escapeHtml(log.notes || '—')}
          </td>
        </tr>
      `;
    })
    .join('');

  const documentRows = documents
    .map((doc) => {
      const kindLabel = doc.file_type.toLowerCase().includes('pdf') ? 'PDF Document' : 'Image Record';
      return `
        <tr>
          <td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;font-weight:600;color:#0F172A;font-size:13px;">
            ${escapeHtml(doc.title)}
          </td>
          <td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;">
            ${escapeHtml(doc.condition_name || 'General Record')}
          </td>
          <td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;">
            ${escapeHtml(kindLabel)}
          </td>
          <td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;white-space:nowrap;">
            ${escapeHtml(formatShortDate(doc.document_date))}
          </td>
        </tr>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MediVault — Personal Health Summary</title>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8FAFC;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:760px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#0F766E;padding:24px 28px;color:#FFFFFF;">
              <div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#CCFBF1;font-weight:600;">
                Clinical Health Record
              </div>
              <div style="font-size:22px;font-weight:700;margin-top:4px;">
                MediVault — Personal Health Summary
              </div>
              <div style="font-size:13px;color:#E2E8F0;margin-top:8px;">
                Timeframe: <strong style="color:#FFFFFF;">${escapeHtml(periodLabel)}</strong>
                &nbsp;&bull;&nbsp;
                Generated: ${escapeHtml(formatDateTime(generatedAt))}
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:24px 28px 8px 28px;">
              <div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#0F766E;margin-bottom:10px;">
                Patient Demographics
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-radius:8px;background-color:#F8FAFC;">
                <tr>
                  <td width="50%" style="padding:12px 16px;border-bottom:1px solid #E2E8F0;border-right:1px solid #E2E8F0;">
                    <div style="font-size:11px;color:#64748B;text-transform:uppercase;font-weight:600;">Full Name</div>
                    <div style="font-size:15px;font-weight:700;color:#0F172A;margin-top:2px;">${escapeHtml(user.name || 'Not Provided')}</div>
                  </td>
                  <td width="50%" style="padding:12px 16px;border-bottom:1px solid #E2E8F0;">
                    <div style="font-size:11px;color:#64748B;text-transform:uppercase;font-weight:600;">Age</div>
                    <div style="font-size:15px;font-weight:700;color:#0F172A;margin-top:2px;">${user.age !== null && user.age !== undefined ? `${escapeHtml(user.age)} years` : 'Not Provided'}</div>
                  </td>
                </tr>
                <tr>
                  <td width="50%" style="padding:12px 16px;border-right:1px solid #E2E8F0;">
                    <div style="font-size:11px;color:#64748B;text-transform:uppercase;font-weight:600;">Blood Group</div>
                    <div style="font-size:15px;font-weight:700;color:#0F172A;margin-top:2px;">${escapeHtml(user.blood_group || 'Not Provided')}</div>
                  </td>
                  <td width="50%" style="padding:12px 16px;">
                    <div style="font-size:11px;color:#64748B;text-transform:uppercase;font-weight:600;">Emergency Contact</div>
                    <div style="font-size:15px;font-weight:700;color:#0F172A;margin-top:2px;">${escapeHtml(user.emergency_contact || 'Not Provided')}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 28px 8px 28px;">
              <div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#0F766E;margin-bottom:10px;">
                Condition Summary
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-collapse:collapse;font-size:13px;">
                <thead>
                  <tr style="background-color:#F1F5F9;text-align:left;">
                    <th style="padding:10px 12px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Condition</th>
                    <th style="padding:10px 12px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Target Range</th>
                    <th style="padding:10px 12px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Latest</th>
                    <th style="padding:10px 12px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Average</th>
                    <th style="padding:10px 12px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Min – Max</th>
                    <th style="padding:10px 12px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">In Range</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    conditionSummaryRows ||
                    `<tr><td colspan="6" style="padding:14px;color:#64748B;text-align:center;">No conditions selected for this summary.</td></tr>`
                  }
                </tbody>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 28px 8px 28px;">
              <div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#0F766E;margin-bottom:10px;">
                Recorded Vitals (${sortedLogs.length})
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-collapse:collapse;font-size:13px;">
                <thead>
                  <tr style="background-color:#F1F5F9;text-align:left;">
                    <th style="padding:9px 10px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Date</th>
                    <th style="padding:9px 10px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Condition</th>
                    <th style="padding:9px 10px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Reading</th>
                    <th style="padding:9px 10px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Context</th>
                    <th style="padding:9px 10px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Status</th>
                    <th style="padding:9px 10px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    vitalLogRows ||
                    `<tr><td colspan="6" style="padding:14px;color:#64748B;text-align:center;">No vital readings logged in this timeframe.</td></tr>`
                  }
                </tbody>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 28px 24px 28px;">
              <div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#0F766E;margin-bottom:10px;">
                Vault Lab Reports &amp; Documents (${documents.length})
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-collapse:collapse;font-size:13px;">
                <thead>
                  <tr style="background-color:#F1F5F9;text-align:left;">
                    <th style="padding:9px 12px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Document Title</th>
                    <th style="padding:9px 12px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Category</th>
                    <th style="padding:9px 12px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Format</th>
                    <th style="padding:9px 12px;border-bottom:1px solid #CBD5E1;color:#334155;font-size:11px;text-transform:uppercase;">Added</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    documentRows ||
                    `<tr><td colspan="4" style="padding:14px;color:#64748B;text-align:center;">No medical documents saved in this category.</td></tr>`
                  }
                </tbody>
              </table>
            </td>
          </tr>

          <tr>
            <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:16px 28px;font-size:11px;color:#64748B;line-height:1.5;">
              This report was generated from patient-recorded entries in MediVault for informational and clinical discussion purposes. Please review alongside certified laboratory reports.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export const buildDoctorReportHtml = buildClinicalReportHtml;

export function buildReportFileName(patientName: string, generatedAt = new Date()): string {
  const safeName = (patientName || 'Patient')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Patient';
  const yyyy = generatedAt.getFullYear();
  const mm = String(generatedAt.getMonth() + 1).padStart(2, '0');
  const dd = String(generatedAt.getDate()).padStart(2, '0');
  return `MediVault_${safeName}_${yyyy}-${mm}-${dd}.pdf`;
}

export async function generateDoctorPdfFile(
  payload: ClinicalReportInput
): Promise<{ uri: string; fileName: string }> {
  const generatedAt = payload.generatedAt ?? new Date();
  const html = buildClinicalReportHtml({ ...payload, generatedAt });
  const { uri } = await Print.printToFileAsync({ html });
  const fileName = buildReportFileName(payload.user.name, generatedAt);

  const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!baseDir) {
    return { uri, fileName };
  }

  const targetUri = `${baseDir}${fileName}`;
  try {
    const existing = await FileSystem.getInfoAsync(targetUri);
    if (existing.exists) {
      await FileSystem.deleteAsync(targetUri, { idempotent: true });
    }
    await FileSystem.copyAsync({ from: uri, to: targetUri });
    return { uri: targetUri, fileName };
  } catch {
    return { uri, fileName };
  }
}

export async function generateAndShareDoctorPdf(payload: ClinicalReportInput): Promise<void> {
  const { uri } = await generateDoctorPdfFile(payload);
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Share MediVault Health Summary',
    UTI: 'com.adobe.pdf',
  });
}

export async function sendDoctorPdfViaEmail(
  payload: ClinicalReportInput,
  recipientEmail?: string
): Promise<void> {
  const available = await MailComposer.isAvailableAsync();
  if (!available) {
    throw new Error('No email app is configured on this device.');
  }

  const { uri } = await generateDoctorPdfFile(payload);
  await MailComposer.composeAsync({
    recipients: recipientEmail ? [recipientEmail.trim()] : [],
    subject: `MediVault Health Summary — ${payload.user.name || 'Patient'} (${payload.periodLabel})`,
    body: `Hello,\n\nAttached is the MediVault Personal Health Summary for ${payload.user.name || 'Patient'} covering ${payload.periodLabel}.\n`,
    attachments: [uri],
  });
}
