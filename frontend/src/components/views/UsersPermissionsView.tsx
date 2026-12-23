import React, { useState } from 'react';
import { Plus, Trash2, UserCheck, X } from 'lucide-react';
import {
  Company,
  PermissionKey,
  PlatformUser,
  UserRole,
} from '../../types/webcontrol';
import { formatRelativeTime, roleLabel } from '../../utils/format';
import { SafeImage } from '../shared/StatusText';

interface UsersPermissionsViewProps {
  users: PlatformUser[];
  companies: Company[];
  activeUserId: string;
  canManageUsers: boolean;
  onSwitchActiveUser: (id: string) => void;
  onTogglePermission: (userId: string, key: PermissionKey) => void;
  onAddUser: (input: {
    name: string;
    email: string;
    role: UserRole;
    companyScope: 'all' | string[];
  }) => void;
  onRemoveUser: (userId: string) => void;
}

const PERMISSION_LIST: { key: PermissionKey; label: string }[] = [
  { key: 'edit_content', label: 'Edit content' },
  { key: 'publish_live', label: 'Publish live' },
  { key: 'manage_seo', label: 'Manage SEO' },
  { key: 'manage_backups', label: 'Backups & restore' },
  { key: 'deploy_code', label: 'Deploy updates' },
  { key: 'view_security', label: 'Security alerts' },
  { key: 'manage_users', label: 'Manage users' },
];

export const UsersPermissionsView: React.FC<UsersPermissionsViewProps> = ({
  users,
  companies,
  activeUserId,
  canManageUsers,
  onSwitchActiveUser,
  onTogglePermission,
  onAddUser,
  onRemoveUser,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('content_editor');
  const [allCompanies, setAllCompanies] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    companies[0] ? [companies[0].id] : []
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    onAddUser({
      name: name.trim(),
      email: email.trim(),
      role,
      companyScope: allCompanies ? 'all' : selectedIds,
    });
    setName('');
    setEmail('');
    setRole('content_editor');
    setAllCompanies(false);
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Users & permissions
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Control tenant-scoped access across Super Administrators, internal staff, and company clients.
          </p>
        </div>
        {canManageUsers && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add user
          </button>
        )}
      </div>

      {/* Team Directory */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-2.5">User</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Company access</th>
                <th className="px-4 py-2.5">MFA</th>
                <th className="px-4 py-2.5">Last active</th>
                <th className="px-5 py-2.5 text-right">Session preview</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {users.map((u) => {
                const isActive = u.id === activeUserId;
                const scopeLabel =
                  u.companyScope === 'all'
                    ? `All companies (${companies.length})`
                    : `${u.companyScope.length} assigned`;
                return (
                  <tr
                    key={u.id}
                    className={`transition-colors ${
                      isActive
                        ? 'bg-blue-50/40 dark:bg-blue-950/15'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        {u.avatarUrl ? (
                          <SafeImage
                            src={u.avatarUrl}
                            alt={u.name}
                            className="h-8 w-8 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center shrink-0">
                            {u.name
                              .split(' ')
                              .map((p) => p[0])
                              .slice(0, 2)
                              .join('')}
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {u.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {u.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 dark:text-slate-300">
                      {roleLabel(u.role)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                      {scopeLabel}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-xs ${
                        u.mfaEnabled
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {u.mfaEnabled ? 'Enabled' : 'Not set'}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatRelativeTime(u.lastActiveAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSwitchActiveUser(u.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                            isActive
                              ? 'bg-blue-700 text-white'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          {isActive ? 'Viewing as' : 'Preview as'}
                        </button>
                        {canManageUsers && u.role !== 'super_admin' && (
                          <button
                            type="button"
                            onClick={() => onRemoveUser(u.id)}
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                            aria-label={`Remove ${u.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Permission Matrix */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Permission matrix
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Toggle capabilities per team member. Use “Preview as” above to verify how approval rules behave.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-2.5">Capability</th>
                {users.map((u) => (
                  <th key={u.id} className="px-4 py-2.5 text-center whitespace-nowrap">
                    {u.name.split(' ')[0]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {PERMISSION_LIST.map((perm) => (
                <tr key={perm.key}>
                  <td className="px-5 py-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {perm.label}
                  </td>
                  {users.map((u) => (
                    <td key={u.id} className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        aria-label={`${perm.label} for ${u.name}`}
                        disabled={!canManageUsers || u.role === 'super_admin'}
                        checked={u.permissions[perm.key]}
                        onChange={() => onTogglePermission(u.id, perm.key)}
                        className="rounded border-slate-300 text-blue-700 focus:ring-blue-600/30 disabled:opacity-50"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add User Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Add user
              </h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Full name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Sipho Khumalo"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sipho@company.co.za"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="operations">Operations Employee</option>
                  <option value="content_editor">Content Editor</option>
                  <option value="client_viewer">Client Viewer</option>
                </select>
              </div>
              <div className="space-y-2 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={allCompanies}
                    onChange={(e) => setAllCompanies(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Grant access to all companies
                </label>
                {!allCompanies && (
                  <div className="pt-1 space-y-1.5 pl-1">
                    {companies.map((c) => (
                      <label
                        key={c.id}
                        className="flex items-center gap-2 text-slate-600 dark:text-slate-400"
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(c.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, c.id]
                                : prev.filter((id) => id !== c.id)
                            )
                          }
                          className="rounded border-slate-300 text-blue-700"
                        />
                        {c.name} ({c.domain})
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white"
                >
                  Create user
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
