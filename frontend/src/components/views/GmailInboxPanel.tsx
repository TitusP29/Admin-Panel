import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Inbox,
  LifeBuoy,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  Send,
} from 'lucide-react';
import { Company } from '../../types/webcontrol';
import {
  GmailApiError,
  GmailMessageRecord,
  listGmailMessages,
  sendGmailMessage,
} from '../../lib/gmailClient';
import { formatRelativeTime, formatTimestamp } from '../../utils/format';
import { GoogleSignInButton } from '../shared/GoogleSignInButton';

interface GmailInboxPanelProps {
  companies: Company[];
  gmailEmail: string | null;
  gmailToken: string | null;
  isSigningIn: boolean;
  authNotice: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onTokenExpired: () => void;
  onClockTicketFromEmail: (email: GmailMessageRecord, companyId: string) => void;
  onNotify: (msg: string) => void;
}

export const GmailInboxPanel: React.FC<GmailInboxPanelProps> = ({
  companies,
  gmailEmail,
  gmailToken,
  isSigningIn,
  authNotice,
  onSignIn,
  onSignOut,
  onTokenExpired,
  onClockTicketFromEmail,
  onNotify,
}) => {
  const [messages, setMessages] = useState<GmailMessageRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [searchDraft, setSearchDraft] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);

  // Reply composer + mandatory confirmation modal state
  const [replyBody, setReplyBody] = useState('');
  const [pendingSend, setPendingSend] = useState<{
    to: string;
    subject: string;
    body: string;
    threadId: string;
    inReplyTo?: string;
    references?: string;
  } | null>(null);
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(
    async (query: string) => {
      if (!gmailToken) return;
      setLoading(true);
      setError(null);
      setNeedsReauth(false);
      try {
        const items = await listGmailMessages({
          accessToken: gmailToken,
          query: query || 'in:inbox',
          maxResults: 15,
        });
        setMessages(items);
        setSelectedId((prev) =>
          prev && items.some((m) => m.id === prev) ? prev : items[0]?.id || ''
        );
      } catch (err) {
        if (err instanceof GmailApiError && err.status === 401) {
          setNeedsReauth(true);
          setError('Your Gmail session expired. Please sign in with Google again.');
          onTokenExpired();
        } else {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load messages from Gmail right now.'
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [gmailToken, onTokenExpired]
  );

  useEffect(() => {
    if (gmailToken) {
      void loadMessages(activeQuery);
    } else {
      setMessages([]);
      setSelectedId('');
    }
  }, [gmailToken, activeQuery, loadMessages]);

  if (!gmailToken) {
    return (
      <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-8 sm:p-12 text-center">
        <div className="mx-auto max-w-md space-y-4">
          <div className="mx-auto h-11 w-11 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-200/70 dark:border-blue-900/60 flex items-center justify-center">
            <Mail className="h-5 w-5 text-blue-700 dark:text-blue-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              Connect your Gmail inbox
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Sign in to read incoming client emails, turn messages directly into support tickets, and send replies from your own Gmail account—always with your confirmation before any email is sent.
            </p>
          </div>
          {authNotice && (
            <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
              {authNotice}
            </p>
          )}
          <div className="pt-1 flex justify-center">
            <GoogleSignInButton
              onClick={onSignIn}
              disabled={isSigningIn}
              label={isSigningIn ? 'Connecting Gmail…' : 'Sign in with Google'}
            />
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Access tokens stay strictly in memory for this session and clear when you sign out or close the tab.
          </p>
        </div>
      </section>
    );
  }

  const activeMessage = messages.find((m) => m.id === selectedId) || null;

  const guessCompanyForEmail = (senderEmail: string): string => {
    const domain = senderEmail.split('@')[1]?.toLowerCase() || '';
    const match = companies.find(
      (c) => domain && (c.domain.toLowerCase().includes(domain) || domain.includes(c.domain.toLowerCase()))
    );
    return match?.id || companies[0]?.id || '';
  };

  const handleRequestReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMessage || !replyBody.trim()) return;
    const replySubject = /^re:/i.test(activeMessage.subject)
      ? activeMessage.subject
      : `Re: ${activeMessage.subject}`;
    const refs = [activeMessage.referencesHeader, activeMessage.messageIdHeader]
      .filter(Boolean)
      .join(' ');
    setPendingSend({
      to: activeMessage.fromEmail,
      subject: replySubject,
      body: replyBody.trim(),
      threadId: activeMessage.threadId,
      inReplyTo: activeMessage.messageIdHeader,
      references: refs || undefined,
    });
  };

  const handleConfirmSend = async () => {
    if (!pendingSend || !gmailToken) return;
    setSending(true);
    try {
      await sendGmailMessage({
        accessToken: gmailToken,
        to: pendingSend.to,
        subject: pendingSend.subject,
        body: pendingSend.body,
        threadId: pendingSend.threadId,
        inReplyTo: pendingSend.inReplyTo,
        references: pendingSend.references,
      });
      setReplyBody('');
      setPendingSend(null);
      onNotify(`Reply sent via Gmail to ${pendingSend.to}.`);
    } catch (err) {
      if (err instanceof GmailApiError && err.status === 401) {
        setPendingSend(null);
        setNeedsReauth(true);
        setError('Your Gmail session expired. Please sign in with Google again.');
        onTokenExpired();
      } else {
        onNotify(err instanceof Error ? err.message : 'Failed to send reply via Gmail.');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Connected toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setActiveQuery(searchDraft.trim());
          }}
          className="flex items-center gap-2 flex-1 max-w-lg"
        >
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search Gmail (e.g. from:client.co.za or invoice)"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Search
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadMessages(activeQuery)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </form>

        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 shrink-0">
          <span className="truncate font-mono">{gmailEmail}</span>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Disconnect
          </button>
        </div>
      </div>

      {/* Inline API error / re-auth notice */}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-300/70 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 text-xs text-amber-900 dark:text-amber-200">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          {needsReauth ? (
            <GoogleSignInButton onClick={onSignIn} label="Reconnect Google" />
          ) : (
            <button
              type="button"
              onClick={() => void loadMessages(activeQuery)}
              className="font-medium underline"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Master-detail live Gmail inbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{activeQuery ? `Results for “${activeQuery}”` : 'Inbox (latest 15)'}</span>
            <span className="font-mono tabular-nums">{messages.length}</span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[580px] overflow-y-auto">
            {loading ? (
              <div className="p-4 space-y-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="space-y-2 animate-pulse">
                    <div className="h-3 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-3 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
                  </div>
                ))}
              </div>
            ) : messages.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                <Inbox className="h-6 w-6 mx-auto mb-2 opacity-50" />
                No emails matched your inbox query.
              </div>
            ) : (
              messages.map((msg) => (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(msg.id);
                    setReplyBody('');
                  }}
                  className={`w-full text-left p-4 transition-colors ${
                    selectedId === msg.id
                      ? 'bg-blue-50/70 dark:bg-blue-950/25'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span
                      className={`truncate ${
                        msg.isUnread
                          ? 'font-semibold text-slate-900 dark:text-slate-50'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {msg.fromName}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                      {formatRelativeTime(msg.date)}
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-sm line-clamp-1 ${
                      msg.isUnread
                        ? 'font-semibold text-slate-900 dark:text-slate-100'
                        : 'font-medium text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {msg.subject}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {msg.snippet}
                  </p>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="xl:col-span-7 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
          {!activeMessage ? (
            <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Select an email from your Gmail inbox to read or reply.
            </div>
          ) : (
            <div className="flex flex-col">
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {activeMessage.subject}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-medium text-slate-900 dark:text-slate-200">
                        {activeMessage.fromName}
                      </span>{' '}
                      ({activeMessage.fromEmail}) · {formatTimestamp(activeMessage.date)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onClockTicketFromEmail(
                        activeMessage,
                        guessCompanyForEmail(activeMessage.fromEmail)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <LifeBuoy className="h-3.5 w-3.5" />
                    Clock as ticket
                  </button>
                </div>
              </div>

              <div className="p-5 max-h-[340px] overflow-y-auto bg-slate-50/50 dark:bg-slate-950/40">
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {activeMessage.bodyText}
                </pre>
              </div>

              <form
                onSubmit={handleRequestReply}
                className="p-5 border-t border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Reply via Gmail</span>
                  <span className="font-mono truncate">To: {activeMessage.fromEmail}</span>
                </div>
                <textarea
                  rows={3}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Write your reply to send straight from Gmail..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!replyBody.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-40 transition-colors"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Review & send reply
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      </div>

      {/* Mandatory Confirmation Modal before sending real email via Gmail */}
      {pendingSend && (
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
                  {pendingSend.to}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-slate-500 w-14 shrink-0">Subject</dt>
                <dd className="text-slate-900 dark:text-slate-100">{pendingSend.subject}</dd>
              </div>
            </dl>
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-sm whitespace-pre-wrap text-slate-700 dark:text-slate-200">
              {pendingSend.body}
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={sending}
                onClick={() => setPendingSend(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleConfirmSend()}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-50"
              >
                {sending ? 'Sending…' : 'Confirm & send'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
