import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Inbox,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  Company,
  SupportTicket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from '../../types/webcontrol';
import { type GmailMessageRecord } from '../../lib/gmailClient';
import { formatRelativeTime, formatTimestamp } from '../../utils/format';
import { GmailInboxPanel } from './GmailInboxPanel';

interface TicketsViewProps {
  tickets: SupportTicket[];
  companies: Company[];
  smtpConfigured: boolean;
  gmailEmail: string | null;
  gmailToken: string | null;
  isGmailSigningIn: boolean;
  gmailAuthNotice: string | null;
  onGmailSignIn: () => void;
  onGmailSignOut: () => void;
  onGmailTokenExpired: () => void;
  onSyncGmailReplies: (ticketId: string) => Promise<void>;
  onClockTicketFromEmail: (email: GmailMessageRecord, companyId: string) => void;
  onClockTicket: (input: {
    companyId: string;
    reporterName: string;
    reporterEmail: string;
    subject: string;
    description: string;
    category: TicketCategory;
    priority: TicketPriority;
    sendEmailNow: boolean;
  }) => void;
  onUpdateTicketStatus: (ticketId: string, status: TicketStatus) => void;
  onSendEmailReply: (input: {
    ticketId: string;
    to: string;
    subject: string;
    body: string;
  }) => Promise<void>;
  onLogIncomingReply: (input: {
    ticketId: string;
    from: string;
    subject: string;
    body: string;
  }) => void;
  onNotify: (msg: string) => void;
}

const STATUS_OPTIONS: TicketStatus[] = [
  'open',
  'in_progress',
  'waiting_client',
  'resolved',
  'closed',
];

function statusTextLabel(status: TicketStatus): string {
  switch (status) {
    case 'open':
      return 'Open';
    case 'in_progress':
      return 'In progress';
    case 'waiting_client':
      return 'Waiting client';
    case 'resolved':
      return 'Resolved';
    case 'closed':
      return 'Closed';
  }
}

function statusColor(status: TicketStatus): string {
  switch (status) {
    case 'open':
      return 'text-red-700 dark:text-red-400';
    case 'in_progress':
      return 'text-blue-700 dark:text-blue-400';
    case 'waiting_client':
      return 'text-amber-700 dark:text-amber-400';
    case 'resolved':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'closed':
      return 'text-slate-500 dark:text-slate-400';
  }
}

function priorityColor(priority: TicketPriority): string {
  switch (priority) {
    case 'critical':
      return 'text-red-700 dark:text-red-400 font-semibold';
    case 'high':
      return 'text-amber-700 dark:text-amber-400 font-medium';
    case 'medium':
      return 'text-blue-700 dark:text-blue-400';
    case 'low':
      return 'text-slate-500 dark:text-slate-400';
  }
}

export const TicketsView: React.FC<TicketsViewProps> = ({
  tickets,
  companies,
  smtpConfigured,
  gmailEmail,
  gmailToken,
  isGmailSigningIn,
  gmailAuthNotice,
  onGmailSignIn,
  onGmailSignOut,
  onGmailTokenExpired,
  onSyncGmailReplies,
  onClockTicketFromEmail,
  onClockTicket,
  onUpdateTicketStatus,
  onSendEmailReply,
  onLogIncomingReply,
  onNotify,
}) => {
  const [subView, setSubView] = useState<'tickets' | 'inbox'>('tickets');
  const [selectedId, setSelectedId] = useState<string>(tickets[0]?.id || '');
  const [filter, setFilter] = useState<'all' | TicketStatus>('all');
  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [syncingTicketId, setSyncingTicketId] = useState<string | null>(null);
  const [confirmGmailSend, setConfirmGmailSend] = useState<{
    ticketId: string;
    to: string;
    subject: string;
    body: string;
  } | null>(null);

  // Create ticket form
  const [companyId, setCompanyId] = useState(companies[0]?.id || '');
  const [reporterName, setReporterName] = useState('');
  const [reporterEmail, setReporterEmail] = useState(
    companies[0]?.content.contactEmail || ''
  );
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TicketCategory>('downtime');
  const [priority, setPriority] = useState<TicketPriority>('high');
  const [sendEmailNow, setSendEmailNow] = useState(true);

  // Reply composer
  const [replyMode, setReplyMode] = useState<'outbound' | 'inbound'>('outbound');
  const [replyBody, setReplyBody] = useState('');
  const [sending, setSending] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tickets.filter((t) => {
      const matchFilter = filter === 'all' || t.status === filter;
      const matchQuery =
        !q ||
        t.ticketNumber.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.companyName.toLowerCase().includes(q) ||
        t.companyDomain.toLowerCase().includes(q) ||
        t.reporterEmail.toLowerCase().includes(q);
      return matchFilter && matchQuery;
    });
  }, [tickets, filter, query]);

  const activeTicket =
    filtered.find((t) => t.id === selectedId) ||
    tickets.find((t) => t.id === selectedId) ||
    filtered[0] ||
    null;

  const openCount = tickets.filter(
    (t) => t.status === 'open' || t.status === 'in_progress'
  ).length;

  const handleSelectCompany = (id: string) => {
    setCompanyId(id);
    const comp = companies.find((c) => c.id === id);
    if (comp) {
      setReporterEmail(comp.content.contactEmail || `support@${comp.domain}`);
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !subject.trim() || !reporterEmail.trim()) return;
    onClockTicket({
      companyId,
      reporterName: reporterName.trim() || 'Client Contact',
      reporterEmail: reporterEmail.trim(),
      subject: subject.trim(),
      description: description.trim() || subject.trim(),
      category,
      priority,
      sendEmailNow,
    });
    setSubject('');
    setDescription('');
    setReporterName('');
    setShowCreate(false);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyBody.trim()) return;
    if (replyMode === 'outbound' && gmailToken) {
      setConfirmGmailSend({
        ticketId: activeTicket.id,
        to: activeTicket.reporterEmail,
        subject: `[${activeTicket.ticketNumber}] ${activeTicket.subject}`,
        body: replyBody.trim(),
      });
      return;
    }
    setSending(true);
    try {
      if (replyMode === 'outbound') {
        await onSendEmailReply({
          ticketId: activeTicket.id,
          to: activeTicket.reporterEmail,
          subject: activeTicket.subject,
          body: replyBody.trim(),
        });
      } else {
        onLogIncomingReply({
          ticketId: activeTicket.id,
          from: activeTicket.reporterEmail,
          subject: activeTicket.subject,
          body: replyBody.trim(),
        });
      }
      setReplyBody('');
    } finally {
      setSending(false);
    }
  };

  const handleConfirmTicketGmailSend = async () => {
    if (!confirmGmailSend) return;
    setSending(true);
    try {
      await onSendEmailReply({
        ticketId: confirmGmailSend.ticketId,
        to: confirmGmailSend.to,
        subject: confirmGmailSend.subject,
        body: confirmGmailSend.body,
      });
      setReplyBody('');
      setConfirmGmailSend(null);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Support tickets & email
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Clock website issues, track resolution status in real time, and send or record client email responses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!companyId && companies[0]) handleSelectCompany(companies[0].id);
            setShowCreate(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Clock ticket
        </button>
      </div>

      {/* Subtle summary & Email connection status */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSubView('tickets')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subView === 'tickets'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Ticket queue ({openCount} open)
            </button>
            <button
              type="button"
              onClick={() => setSubView('inbox')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subView === 'inbox'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Gmail inbox
            </button>
          </div>
        </div>
        <div className="inline-flex items-center gap-2.5">
          <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span>
            {gmailToken && gmailEmail
              ? `Gmail connected (${gmailEmail})`
              : smtpConfigured
                ? 'SMTP connected — outbound emails deliver live'
                : 'Connect Gmail in “Gmail inbox” for 2-way email'}
          </span>
          {gmailToken ? (
            <button
              type="button"
              onClick={onGmailSignOut}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 underline whitespace-nowrap"
            >
              <LogOut className="h-3 w-3" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSubView('inbox')}
              className="font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Connect Gmail
            </button>
          )}
        </div>
      </div>

      {subView === 'inbox' ? (
        <GmailInboxPanel
          companies={companies}
          gmailEmail={gmailEmail}
          gmailToken={gmailToken}
          isSigningIn={isGmailSigningIn}
          authNotice={gmailAuthNotice}
          onSignIn={onGmailSignIn}
          onSignOut={onGmailSignOut}
          onTokenExpired={onGmailTokenExpired}
          onClockTicketFromEmail={(email, cId) => {
            onClockTicketFromEmail(email, cId);
            setSubView('tickets');
          }}
          onNotify={onNotify}
        />
      ) : (
      /* Master-detail layout */
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Ticket queue */}
        <section className="xl:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ticket ID, domain, or subject"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {(['all', 'open', 'in_progress', 'waiting_client', 'resolved'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFilter(st)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      filter === st
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {st === 'all' ? 'All' : statusTextLabel(st)}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                <Inbox className="h-6 w-6 mx-auto mb-2 opacity-50" />
                No tickets match this filter.
              </div>
            ) : (
              filtered.map((t) => {
                const isSelected = activeTicket?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full text-left p-4 transition-colors ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/25'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {t.ticketNumber} · {t.companyDomain}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                        {formatRelativeTime(t.updatedAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                      {t.subject}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-xs">
                      <span className={statusColor(t.status)}>
                        {statusTextLabel(t.status)}
                      </span>
                      <span className={`capitalize ${priorityColor(t.priority)}`}>
                        {t.priority} · {t.emails.length} email{t.emails.length === 1 ? '' : 's'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Active Ticket Detail & Email Conversation */}
        <section className="xl:col-span-7 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
          {!activeTicket ? (
            <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Select a ticket from the queue or click “Clock ticket” to log a new issue.
            </div>
          ) : (
            <div className="flex flex-col">
              {/* Ticket header */}
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{activeTicket.ticketNumber}</span>
                      <span>·</span>
                      <span>{activeTicket.companyName}</span>
                      <span>·</span>
                      <span className="capitalize">{activeTicket.category}</span>
                      <span>·</span>
                      <span className={`capitalize ${priorityColor(activeTicket.priority)}`}>
                        {activeTicket.priority} priority
                      </span>
                    </div>
                    <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {activeTicket.subject}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Reporter: {activeTicket.reporterName} ({activeTicket.reporterEmail})
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {gmailToken && (
                      <button
                        type="button"
                        disabled={syncingTicketId === activeTicket.id}
                        onClick={async () => {
                          setSyncingTicketId(activeTicket.id);
                          try {
                            await onSyncGmailReplies(activeTicket.id);
                          } finally {
                            setSyncingTicketId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            syncingTicketId === activeTicket.id ? 'animate-spin' : ''
                          }`}
                        />
                        Sync Gmail
                      </button>
                    )}
                    <select
                      aria-label="Update ticket status"
                      value={activeTicket.status}
                      onChange={(e) =>
                        onUpdateTicketStatus(
                          activeTicket.id,
                          e.target.value as TicketStatus
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {statusTextLabel(st)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800">
                  {activeTicket.description}
                </p>
              </div>

              {/* Email thread */}
              <div className="p-5 space-y-4 max-h-[380px] overflow-y-auto bg-slate-50/50 dark:bg-slate-950/40">
                {activeTicket.emails.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
                    No emails sent on this ticket yet. Use the composer below to notify the client.
                  </p>
                ) : (
                  activeTicket.emails.map((email) => {
                    const isOutbound = email.direction === 'outbound';
                    return (
                      <div
                        key={email.id}
                        className={`rounded-xl border p-4 ${
                          isOutbound
                            ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                            : 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/70 dark:border-blue-900/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {isOutbound
                              ? `${email.senderName || 'WebControl Team'} → ${email.to}`
                              : `${email.from} → Support`}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            {email.deliveryStatus === 'sent' ? (
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Clock className="h-3 w-3 text-amber-600" />
                            )}
                            <span>
                              {email.deliveryStatus === 'sent'
                                ? email.provider === 'gmail'
                                  ? 'Sent via Gmail'
                                  : 'Sent via SMTP'
                                : email.deliveryStatus === 'received'
                                  ? email.provider === 'gmail'
                                    ? 'Received via Gmail'
                                    : 'Incoming reply'
                                  : email.deliveryStatus === 'failed'
                                    ? 'Delivery failed'
                                    : 'Logged (email unset)'}
                            </span>
                            <span>·</span>
                            <span>{formatTimestamp(email.sentAt)}</span>
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                          {email.body}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Email composer */}
              <form
                onSubmit={handleSendReply}
                className="p-5 border-t border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setReplyMode('outbound')}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        replyMode === 'outbound'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Send email reply
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyMode('inbound')}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        replyMode === 'inbound'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Log client email reply
                    </button>
                  </div>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                    {replyMode === 'outbound'
                      ? `To: ${activeTicket.reporterEmail}`
                      : `From: ${activeTicket.reporterEmail}`}
                  </span>
                </div>

                <textarea
                  rows={3}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder={
                    replyMode === 'outbound'
                      ? 'Write your email response to the client...'
                      : 'Paste or record the client email response...'
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="submit"
                    disabled={sending || !replyBody.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-40 transition-colors"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sending
                      ? 'Sending...'
                      : replyMode === 'outbound'
                        ? gmailToken
                          ? 'Review & send via Gmail'
                          : 'Send email'
                        : 'Save reply to thread'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      </div>
      )}

      {/* Mandatory Confirmation Modal before sending real Gmail reply from a ticket */}
      {confirmGmailSend && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xl space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Confirm sending email via Gmail
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                This will send a real email from your connected Gmail account immediately.
              </p>
            </div>
            <dl className="text-xs space-y-1.5 border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-slate-50 dark:bg-slate-950">
              <div className="flex gap-2">
                <dt className="text-slate-500 w-14 shrink-0">From</dt>
                <dd className="font-mono text-slate-900 dark:text-slate-100 truncate">
                  {gmailEmail}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-slate-500 w-14 shrink-0">To</dt>
                <dd className="font-mono text-slate-900 dark:text-slate-100 truncate">
                  {confirmGmailSend.to}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-slate-500 w-14 shrink-0">Subject</dt>
                <dd className="text-slate-900 dark:text-slate-100">{confirmGmailSend.subject}</dd>
              </div>
            </dl>
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-sm whitespace-pre-wrap text-slate-700 dark:text-slate-200">
              {confirmGmailSend.body}
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={sending}
                onClick={() => setConfirmGmailSend(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleConfirmTicketGmailSend()}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-50"
              >
                {sending ? 'Sending…' : 'Confirm & send'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clock Ticket Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Clock a website ticket
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Company website
                  </label>
                  <select
                    value={companyId}
                    onChange={(e) => handleSelectCompany(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.domain})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TicketCategory)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="downtime">Downtime / Offline</option>
                    <option value="billing">Billing / Deactivation</option>
                    <option value="security">Security / SSL</option>
                    <option value="performance">Slow performance</option>
                    <option value="content">Content update</option>
                    <option value="other">Other issue</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Contact name
                  </label>
                  <input
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="e.g. Site Manager"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Client email
                  </label>
                  <input
                    type="email"
                    required
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    placeholder="client@company.co.za"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Brief issue summary"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TicketPriority)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Problem description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the website problem, error code, or billing notice..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmailNow}
                  onChange={(e) => setSendEmailNow(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700"
                />
                Automatically send an initial confirmation email to the client
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white"
                >
                  Clock ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
