import React, { useEffect, useState } from 'react';
import { Save, Download, Upload, UserPlus, Database, CheckCircle2 } from 'lucide-react';
import { apiRequest, getApiBase } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/format';

export default function Settings() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [settings, setSettings] = useState({
    company_name: '',
    tagline: '',
    gstin: '',
    phone: '',
    email: '',
    address: '',
    state_name: '',
    invoice_prefix: 'INV',
  });
  const [users, setUsers] = useState([]);
  const [backupLogs, setBackupLogs] = useState([]);
  const [newUser, setNewUser] = useState({ name: '', username: '', password: '', role: 'staff' });
  const [apiUrl, setApiUrl] = useState(getApiBase());
  const [msg, setMsg] = useState('');

  const loadData = async () => {
    const [sRes, bRes] = await Promise.all([
      apiRequest('/api/auth/settings'),
      apiRequest('/api/backup/logs'),
    ]);
    if (sRes.settings) setSettings(sRes.settings);
    setBackupLogs(bRes.logs || []);
    if (isAdmin) {
      const uRes = await apiRequest('/api/auth/users');
      setUsers(uRes.users || []);
    }
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    await apiRequest('/api/auth/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    setMsg('Business settings saved.');
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    await apiRequest('/api/auth/users', {
      method: 'POST',
      body: JSON.stringify(newUser),
    });
    setNewUser({ name: '', username: '', password: '', role: 'staff' });
    setMsg('User created successfully.');
    loadData();
  };

  const handleDownloadBackup = async () => {
    const res = await apiRequest('/api/backup/export', { rawResponse: true });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lpg-battery-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    loadData();
  };

  const handleRestoreBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const json = JSON.parse(text);
    const res = await apiRequest('/api/backup/restore', {
      method: 'POST',
      body: JSON.stringify(json),
    });
    setMsg(`Restored ${res.restored_records} records successfully.`);
    loadData();
  };

  const handleSaveApiUrl = () => {
    if (apiUrl.trim()) {
      localStorage.setItem('api_base_url', apiUrl.trim().replace(/\/$/, ''));
    } else {
      localStorage.removeItem('api_base_url');
    }
    setMsg('Backend connection URL updated.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings, Users & Database Backup</h1>
        <p className="text-sm text-slate-500">
          Configure company GST details, staff accounts, and PostgreSQL backup/restore
        </p>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          <span>{msg}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Business Profile */}
        <form
          onSubmit={handleSaveSettings}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <h2 className="text-base font-bold text-slate-900">Business & GST Profile</h2>
          <div className="grid gap-3 sm:grid-cols-2 text-sm">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600">Company Name</label>
              <input
                disabled={!isAdmin}
                value={settings.company_name || ''}
                onChange={(e) => setSettings({ ...settings, company_name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">GSTIN</label>
              <input
                disabled={!isAdmin}
                value={settings.gstin || ''}
                onChange={(e) => setSettings({ ...settings, gstin: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Invoice Prefix</label>
              <input
                disabled={!isAdmin}
                value={settings.invoice_prefix || 'INV'}
                onChange={(e) => setSettings({ ...settings, invoice_prefix: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Phone</label>
              <input
                disabled={!isAdmin}
                value={settings.phone || ''}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">State</label>
              <input
                disabled={!isAdmin}
                value={settings.state_name || ''}
                onChange={(e) => setSettings({ ...settings, state_name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600">Address</label>
              <input
                disabled={!isAdmin}
                value={settings.address || ''}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>
          {isAdmin && (
            <button
              type="submit"
              className="flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <Save className="h-4 w-4" /> Save Profile
            </button>
          )}
        </form>

        {/* Database Backup & Restore */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-blue-700" />
            <h2 className="text-base font-bold text-slate-900">Secure Database Backup & Sync</h2>
          </div>

          {isAdmin ? (
            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleDownloadBackup}
                className="flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Download className="h-4 w-4" /> Download Full Backup (.json)
              </button>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200">
                <Upload className="h-4 w-4" /> Restore Backup
                <input
                  type="file"
                  accept=".json"
                  onChange={handleRestoreBackup}
                  className="hidden"
                />
              </label>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Admin access required for backup/restore.</p>
          )}

          <div className="rounded-xl bg-slate-50 p-3 text-xs">
            <label className="font-semibold text-slate-700">
              Remote Server URL (Optional for multi-PC Desktop sync)
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="Leave blank for local server"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5"
              />
              <button
                type="button"
                onClick={handleSaveApiUrl}
                className="rounded-lg bg-blue-700 px-3 py-1.5 font-semibold text-white"
              >
                Save
              </button>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase text-slate-500">Recent Backups</h3>
            <div className="max-h-40 space-y-1.5 overflow-y-auto text-xs">
              {backupLogs.map((b) => (
                <div
                  key={b.id}
                  className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-slate-700"
                >
                  <span>{b.file_name} ({b.record_count} rows)</span>
                  <span className="text-slate-400">{formatDate(b.created_at)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* User Management (Admin) */}
      {isAdmin && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-base font-bold text-slate-900">Staff & Admin Accounts</h2>
          <form onSubmit={handleCreateUser} className="mb-4 grid gap-2 sm:grid-cols-5">
            <input
              required
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              placeholder="Full Name"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              placeholder="Username"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              type="password"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              placeholder="Password"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <UserPlus className="h-4 w-4" /> Add User
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2">Name</th>
                  <th className="py-2">Username</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2 font-medium">{u.name}</td>
                    <td className="py-2 text-slate-600">{u.username}</td>
                    <td className="py-2 uppercase text-xs font-bold text-blue-700">{u.role}</td>
                    <td className="py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          u.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {u.active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
