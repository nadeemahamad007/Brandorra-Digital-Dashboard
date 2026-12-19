export const CREATOR_STATUSES = ['prospect', 'contacted', 'negotiating', 'active', 'inactive', 'archived'];
export const PAYMENT_STATUSES = ['pending', 'paid', 'partial', 'overdue', 'waived'];
export const MODELS = ['none', 'retainer', 'commission', 'hybrid', 'per_service'];
export const CYCLES = ['monthly', 'quarterly', 'half_yearly', 'yearly', 'one_time'];
export const PLATFORMS = ['Instagram', 'YouTube', 'Facebook', 'LinkedIn', 'X', 'Moj', 'Snapchat', 'Other'];
export const PAYMENT_MODES = ['UPI', 'Bank transfer', 'Card', 'Cash', 'Razorpay', 'Other'];
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];

export const MODEL_LABELS = {
  none: 'No management',
  retainer: 'Monthly retainer',
  commission: 'Commission',
  hybrid: 'Hybrid',
  per_service: 'Per service'
};

export const CYCLE_LABELS = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  half_yearly: 'Half-yearly',
  yearly: 'Yearly',
  one_time: 'One-time'
};

export const CYCLE_SHORT = {
  monthly: 'mo',
  quarterly: 'qtr',
  half_yearly: '6mo',
  yearly: 'yr',
  one_time: 'once'
};

export function dateOnly(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export function todayIso() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysFromToday(value) {
  const iso = dateOnly(value);
  if (!iso) return null;
  const target = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(target)) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - todayUtc) / 86400000);
}

export function daysLabel(days) {
  if (days === null || days === undefined) return '';
  if (days === 0) return 'Today';
  if (days === 1) return 'in 1 day';
  if (days === -1) return '1 day ago';
  if (days > 0) return `in ${days} days`;
  return `${Math.abs(days)} days ago`;
}

export function money(value, currency = 'INR') {
  if (value === null || value === undefined || value === '') return '—';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  const code = String(currency || 'INR').toUpperCase();
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 0
    }).format(amount);
  } catch {
    return `${code} ${amount.toLocaleString('en-IN')}`;
  }
}

export function monthlyEquivalent(record) {
  const fee = Number(record.monthly_fee);
  if (!Number.isFinite(fee) || fee <= 0) return 0;
  switch (record.billing_cycle) {
    case 'quarterly':
      return fee / 3;
    case 'half_yearly':
      return fee / 6;
    case 'yearly':
      return fee / 12;
    case 'one_time':
      return 0;
    case 'monthly':
    default:
      return fee;
  }
}

export function outstandingFor(record) {
  if (record.status === 'archived') return 0;
  if (!['pending', 'partial', 'overdue'].includes(record.payment_status)) return 0;
  const fee = Number(record.monthly_fee) || 0;
  const received = Number(record.amount_received) || 0;
  return Math.max(0, fee - received);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function statusClass(value) {
  return String(value || '').toLowerCase().replace(/[^a-z]+/g, '-');
}

export function statusLabel(value) {
  return String(value || '—').replace(/_/g, ' ');
}
