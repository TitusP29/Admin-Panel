import React, { useState } from 'react';
import { AlertTriangle, CheckCheck, Info, X, XCircle } from 'lucide-react';
import { AppNotification } from '../types/webcontrol';
import { formatRelativeTime } from '../utils/format';

interface NotificationsPanelProps {
  open: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onJumpToCompany: (companyId: string) => void;
}

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({
  open,
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onJumpToCompany,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  if (!open) return null;

  const list =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]">
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Notifications
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {notifications.filter((n) => !n.read).length} unread items
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close notifications"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1">
          {(['all', 'unread'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                filter === f
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
          {list.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No {filter === 'unread' ? 'unread ' : ''}notifications right now.
            </div>
          ) : (
            list.map((n) => (
              <div
                key={n.id}
                className={`p-4 transition-colors ${
                  n.read ? 'opacity-75' : 'bg-blue-50/40 dark:bg-blue-950/15'
                }`}
              >
                <div className="flex items-start gap-3">
                  {n.severity === 'critical' ? (
                    <XCircle className="h-4 w-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                  ) : n.severity === 'warning' ? (
                    <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                  ) : (
                    <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {n.title}
                      </p>
                      <span className="text-[11px] font-mono text-slate-400 shrink-0 tabular-nums">
                        {formatRelativeTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {n.body}
                    </p>
                    <div className="mt-2.5 flex items-center gap-3">
                      {n.companyId && (
                        <button
                          type="button"
                          onClick={() => {
                            onMarkRead(n.id);
                            onJumpToCompany(n.companyId!);
                            onClose();
                          }}
                          className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                        >
                          Open website
                        </button>
                      )}
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => onMarkRead(n.id)}
                          className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
