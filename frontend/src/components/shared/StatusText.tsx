import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Globe,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { SecurityAlert, SiteStatus } from '../../types/webcontrol';

export const StatusText: React.FC<{ status: SiteStatus; showHttp?: number }> = ({
  status,
  showHttp,
}) => {
  if (status === 'online') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>Online</span>
        {showHttp !== undefined && (
          <span className="font-mono text-slate-400 dark:text-slate-500 tabular-nums">
            {showHttp}
          </span>
        )}
      </span>
    );
  }
  if (status === 'degraded') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>Degraded</span>
        {showHttp !== undefined && (
          <span className="font-mono text-slate-400 dark:text-slate-500 tabular-nums">
            {showHttp}
          </span>
        )}
      </span>
    );
  }
  if (status === 'deactivated') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 whitespace-nowrap">
        <Ban className="h-3.5 w-3.5 shrink-0" />
        <span>Deactivated</span>
        <span className="font-mono text-slate-400 dark:text-slate-500 tabular-nums">
          402
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
      <XCircle className="h-3.5 w-3.5 shrink-0" />
      <span>Offline</span>
      {showHttp !== undefined && (
        <span className="font-mono text-slate-400 dark:text-slate-500 tabular-nums">
          {showHttp}
        </span>
      )}
    </span>
  );
};

export const SeverityText: React.FC<{ severity: SecurityAlert['severity'] }> = ({
  severity,
}) => {
  const styles: Record<SecurityAlert['severity'], { cls: string; label: string }> = {
    critical: { cls: 'text-red-700 dark:text-red-400', label: 'Critical' },
    high: { cls: 'text-amber-700 dark:text-amber-400', label: 'High' },
    medium: { cls: 'text-blue-700 dark:text-blue-400', label: 'Medium' },
    low: { cls: 'text-slate-600 dark:text-slate-400', label: 'Low' },
  };
  const item = styles[severity];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${item.cls}`}>
      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
      <span>{item.label}</span>
    </span>
  );
};

function isSafeImageSrc(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  return false;
}

export const SafeImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}> = ({ src, alt, className = '', fallbackTitle }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!isSafeImageSrc(src) || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 ${className}`}
      >
        <Globe className="h-6 w-6 mb-1.5 opacity-60" />
        <span className="text-xs font-medium px-3 text-center truncate max-w-full">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
