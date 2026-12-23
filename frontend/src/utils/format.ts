import { ConnectorType, PublishPolicy, UserRole } from '../types/webcontrol';

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60_000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-ZA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('en-ZA', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function connectorLabel(type: ConnectorType): string {
  switch (type) {
    case 'wordpress_rest':
      return 'WordPress REST';
    case 'webcontrol_sdk':
      return 'WebControl SDK';
    case 'headless_cms':
      return 'Headless CMS';
    case 'git_webhook':
      return 'Git Webhook';
  }
}

export function policyLabel(policy: PublishPolicy): string {
  switch (policy) {
    case 'approval_required':
      return 'Approval required';
    case 'auto_publish':
      return 'Auto-publish';
    case 'hybrid':
      return 'Hybrid policy';
  }
}

export function roleLabel(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return 'Super Administrator';
    case 'operations':
      return 'Operations Employee';
    case 'content_editor':
      return 'Content Editor';
    case 'client_viewer':
      return 'Client Viewer';
  }
}

export function sanitizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('/')) return trimmed;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '#';
}

export function downloadTextFile(filename: string, content: string, mime = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
