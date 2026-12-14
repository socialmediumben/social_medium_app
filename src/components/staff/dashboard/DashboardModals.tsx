'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Save,
  FolderOpen,
  Download,
  Upload,
  Trash2,
  Info,
  Settings,
  Mail,
  KeyRound,
  Send,
  CheckCircle2,
} from 'lucide-react';
import {
  DashboardActivity,
  DashboardPresetConfig,
  DashboardServerConfig,
  SECTION_DOCS,
  SectionHelpKey,
  formatDateToMMDDYY,
  getSavedDashboardPresets,
  saveDashboardPreset,
  deleteDashboardPreset,
  updateDashboardServerConfig,
  sendDashboardTestReport,
} from '@/lib/staff-dashboard';

// ─── Activity Detail Modal ───────────────────────────────────────────────────

interface ActivityDetailModalProps {
  activity: DashboardActivity | null;
  onClose: () => void;
}

export function ActivityDetailModal({ activity, onClose }: ActivityDetailModalProps) {
  useEffect(() => {
    if (!activity) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activity, onClose]);

  if (!activity) return null;

  const memberDisplay = activity['Client Name']
    ? `${activity['Client Name']} (#${activity['Client ID'] || activity['Account ID'] || '—'})`
    : `Member #${activity['Client ID'] || activity['Account ID'] || '—'}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-stone-50 border-b border-stone-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-600">
              Activity #{activity['Activity ID'] || '—'}
            </span>
            <h3 className="font-fredoka text-lg font-bold text-stone-900 leading-snug">
              {activity['Activity Subject'] || 'Activity Details'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close activity details"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Date</div>
              <div className="text-xs sm:text-sm font-semibold text-stone-900 mt-0.5">
                {formatDateToMMDDYY(activity['Activity Date']) || '—'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Type</div>
              <div className="text-xs sm:text-sm font-semibold text-stone-900 mt-0.5">
                {activity['Activity Type'] || '—'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Member</div>
              <div className="text-xs sm:text-sm font-semibold text-stone-900 mt-0.5 break-words">
                {memberDisplay}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Assigned Staff</div>
              <div className="text-xs sm:text-sm font-semibold text-stone-900 mt-0.5">
                {activity['Created By'] || 'Unassigned'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Status</div>
              <div className="text-xs sm:text-sm font-semibold text-stone-900 mt-0.5">
                {activity.Status || 'Pending'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Priority</div>
              <div className="text-xs sm:text-sm font-semibold text-stone-900 mt-0.5">
                {activity.Priority || 'Normal'}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-stone-50 border border-stone-200/80 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Activity Notes
            </div>
            <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
              {activity['Activity Note'] || 'No notes recorded for this activity.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Section Help Modal ──────────────────────────────────────────────────────

interface SectionHelpModalProps {
  section: SectionHelpKey | null;
  onClose: () => void;
}

export function SectionHelpModal({ section, onClose }: SectionHelpModalProps) {
  if (!section) return null;
  const doc = SECTION_DOCS[section];

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-600" />
            <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900">
              {doc.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help dialog"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs sm:text-sm text-stone-600">
          <p className="leading-relaxed text-stone-700">{doc.summary}</p>
          <ul className="space-y-2 pt-1">
            {doc.bullets.map((b) => (
              <li key={b.label} className="p-3 rounded-xl bg-stone-50 border border-stone-200/80">
                <span className="font-bold text-stone-900">{b.label}: </span>
                <span>{b.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// ─── Save / Load Preset Modal ────────────────────────────────────────────────

interface PresetModalProps {
  mode: 'save' | 'load' | null;
  onClose: () => void;
  getCurrentConfig: () => DashboardPresetConfig;
  onApplyConfig: (config: DashboardPresetConfig) => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export function PresetModal({
  mode,
  onClose,
  getCurrentConfig,
  onApplyConfig,
  onNotify,
}: PresetModalProps) {
  if (!mode) return null;
  return (
    <PresetModalContent
      key={mode}
      mode={mode}
      onClose={onClose}
      getCurrentConfig={getCurrentConfig}
      onApplyConfig={onApplyConfig}
      onNotify={onNotify}
    />
  );
}

function PresetModalContent({
  mode,
  onClose,
  getCurrentConfig,
  onApplyConfig,
  onNotify,
}: Omit<PresetModalProps, 'mode'> & { mode: 'save' | 'load' }) {
  const [presetName, setPresetName] = useState('');
  const [presets, setPresets] = useState<Record<string, DashboardPresetConfig>>(() =>
    getSavedDashboardPresets()
  );
  const [selectedPreset, setSelectedPreset] = useState<string>(() => {
    const names = Object.keys(getSavedDashboardPresets()).sort();
    return names[0] || '';
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const presetNames = Object.keys(presets).sort();

  const handleSaveToBrowser = () => {
    const cleanName = presetName.trim() || `Preset ${new Date().toLocaleDateString()}`;
    const cfg = getCurrentConfig();
    cfg.presetName = cleanName;
    saveDashboardPreset(cleanName, cfg);
    onNotify(`Saved preset "${cleanName}" to browser storage.`, 'success');
    onClose();
  };

  const handleExportJson = () => {
    const cfg = getCurrentConfig();
    const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sm_staff_dashboard_preset_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Exported dashboard preset JSON file.', 'success');
    onClose();
  };

  const handleLoadFromBrowser = () => {
    if (!selectedPreset || !presets[selectedPreset]) {
      onNotify('Select a saved preset to load.', 'info');
      return;
    }
    onApplyConfig(presets[selectedPreset]);
    onNotify(`Loaded preset "${selectedPreset}".`, 'success');
    onClose();
  };

  const handleDeletePreset = () => {
    if (!selectedPreset) return;
    deleteDashboardPreset(selectedPreset);
    const next = getSavedDashboardPresets();
    setPresets(next);
    const names = Object.keys(next).sort();
    setSelectedPreset(names[0] || '');
    onNotify(`Deleted preset "${selectedPreset}".`, 'info');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}')) as DashboardPresetConfig;
        onApplyConfig(parsed);
        onNotify('Imported dashboard preset JSON file.', 'success');
        onClose();
      } catch (err) {
        onNotify(
          `Invalid preset JSON: ${err instanceof Error ? err.message : 'parse error'}`,
          'error'
        );
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {mode === 'save' ? (
              <Save className="w-4 h-4 text-indigo-600" />
            ) : (
              <FolderOpen className="w-4 h-4 text-indigo-600" />
            )}
            <h3 className="font-fredoka text-lg font-bold text-stone-900">
              {mode === 'save' ? 'Save Dashboard Preset' : 'Load Dashboard Preset'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preset modal"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {mode === 'save' ? (
            <>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-stone-700">
                  Preset Name (Browser Storage)
                </label>
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="e.g., Q4 Staff Report"
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 focus:bg-white border border-stone-200 focus:border-indigo-400 focus:outline-none text-sm text-stone-900"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveToBrowser}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs sm:text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Preset to Browser</span>
              </button>

              <div className="flex items-center gap-3 text-[11px] font-bold text-stone-400 uppercase">
                <span className="flex-1 h-px bg-stone-200" />
                <span>or share with coworkers</span>
                <span className="flex-1 h-px bg-stone-200" />
              </div>

              <button
                type="button"
                onClick={handleExportJson}
                className="w-full py-2.5 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold text-xs sm:text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export as Shared JSON File</span>
              </button>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <label className="block text-xs font-bold text-stone-700">
                  Saved Browser Presets
                </label>
                <select
                  value={selectedPreset}
                  onChange={(e) => setSelectedPreset(e.target.value)}
                  disabled={presetNames.length === 0}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:border-indigo-400 focus:outline-none text-sm text-stone-800 disabled:opacity-60"
                >
                  {presetNames.length === 0 ? (
                    <option value="">(No saved presets yet)</option>
                  ) : (
                    presetNames.map((name) => {
                      const d = presets[name]?.savedAt
                        ? new Date(presets[name].savedAt!).toLocaleDateString()
                        : '';
                      return (
                        <option key={name} value={name}>
                          {name} {d ? `(${d})` : ''}
                        </option>
                      );
                    })
                  )}
                </select>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={presetNames.length === 0}
                    onClick={handleLoadFromBrowser}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-stone-300 text-white font-semibold text-xs sm:text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span>Load Selected Preset</span>
                  </button>
                  <button
                    type="button"
                    disabled={presetNames.length === 0}
                    onClick={handleDeletePreset}
                    title="Delete selected preset"
                    className="p-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-600 border border-rose-200 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-bold text-stone-400 uppercase">
                <span className="flex-1 h-px bg-stone-200" />
                <span>or upload shared file</span>
                <span className="flex-1 h-px bg-stone-200" />
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleImportFile}
              />
              <button
                type="button"
                onClick={() => {
                  if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                    fileInputRef.current.click();
                  }
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold text-xs sm:text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Import Shared JSON File</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Backend Settings Modal (API Config & Email Digest) ──────────────────────

interface DashboardSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: DashboardServerConfig | null;
  onSaved: () => Promise<void>;
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export function DashboardSettingsModal({
  isOpen,
  onClose,
  config,
  onSaved,
  onNotify,
}: DashboardSettingsModalProps) {
  if (!isOpen) return null;
  return (
    <DashboardSettingsModalContent
      config={config}
      onClose={onClose}
      onSaved={onSaved}
      onNotify={onNotify}
    />
  );
}

function DashboardSettingsModalContent({
  onClose,
  config,
  onSaved,
  onNotify,
}: Omit<DashboardSettingsModalProps, 'isOpen'>) {
  const [tab, setTab] = useState<'email' | 'api'>('email');
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  // API Form
  const [neonOrgId, setNeonOrgId] = useState(config?.neonOrgId || '');
  const [neonApiKey, setNeonApiKey] = useState('');
  const [neonApiUrl, setNeonApiUrl] = useState(config?.neonApiUrl || 'https://api.neoncrm.com/v2');

  // Email Digest Form
  const [smtpHost, setSmtpHost] = useState(config?.smtpHost || '');
  const [smtpPort, setSmtpPort] = useState(String(config?.smtpPort || '587'));
  const [smtpSecure, setSmtpSecure] = useState(Boolean(config?.smtpSecure));
  const [smtpUser, setSmtpUser] = useState(config?.smtpUser || '');
  const [smtpPass, setSmtpPass] = useState('');
  const [emailFrom, setEmailFrom] = useState(
    config?.emailFrom || '"Social Medium Dashboard" <noreply@socialmedium.space>'
  );
  const [emailRecipient, setEmailRecipient] = useState(config?.emailRecipient || '');
  const [emailSchedule, setEmailSchedule] = useState(config?.emailSchedule || '0 8 * * *');
  const [emailEnabled, setEmailEnabled] = useState(Boolean(config?.emailEnabled));

  const handleSaveApi = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, string | number | boolean | undefined> = {
        neonOrgId,
        neonApiUrl,
      };
      if (neonApiKey.trim()) payload.neonApiKey = neonApiKey.trim();
      await updateDashboardServerConfig(payload);
      onNotify('Neon CRM API settings updated.', 'success');
      await onSaved();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save API settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, string | number | boolean | undefined> = {
        smtpHost,
        smtpPort: parseInt(smtpPort, 10) || 587,
        smtpSecure,
        smtpUser,
        emailFrom,
        emailRecipient,
        emailSchedule,
        emailEnabled,
      };
      if (smtpPass.trim()) payload.smtpPass = smtpPass.trim();
      await updateDashboardServerConfig(payload);
      onNotify('Email digest settings saved.', 'success');
      await onSaved();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save email settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    setSendingTest(true);
    try {
      const res = await sendDashboardTestReport();
      onNotify(res.message, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to send test email.', 'error');
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-indigo-600" />
            <h3 className="font-fredoka text-lg font-bold text-stone-900">
              Dashboard Backend Settings
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 border-b border-stone-200 flex items-center gap-2 bg-white">
          <button
            type="button"
            onClick={() => setTab('email')}
            className={`px-3.5 py-2 text-xs font-bold rounded-t-xl border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'email'
                ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Scheduled Email Digest</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('api')}
            className={`px-3.5 py-2 text-xs font-bold rounded-t-xl border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'api'
                ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Neon API Proxy</span>
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          {tab === 'email' ? (
            <form onSubmit={handleSaveEmail} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">SMTP Host</label>
                  <input
                    type="text"
                    required
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    placeholder="smtp.gmail.com"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-indigo-400 focus:outline-none text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">SMTP Port</label>
                  <input
                    type="number"
                    required
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-indigo-400 focus:outline-none text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">SMTP Username</label>
                  <input
                    type="text"
                    required
                    value={smtpUser}
                    onChange={(e) => setSmtpUser(e.target.value)}
                    placeholder="username@gmail.com"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-indigo-400 focus:outline-none text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    SMTP Password (leave blank to keep)
                  </label>
                  <input
                    type="password"
                    value={smtpPass}
                    onChange={(e) => setSmtpPass(e.target.value)}
                    placeholder="••••••••••••••••"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-indigo-400 focus:outline-none text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Sender Name & Address</label>
                  <input
                    type="text"
                    required
                    value={emailFrom}
                    onChange={(e) => setEmailFrom(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-indigo-400 focus:outline-none text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Recipient Email</label>
                  <input
                    type="email"
                    required
                    value={emailRecipient}
                    onChange={(e) => setEmailRecipient(e.target.value)}
                    placeholder="staff@socialmedium.space"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-indigo-400 focus:outline-none text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Cron Schedule</label>
                  <input
                    type="text"
                    required
                    value={emailSchedule}
                    onChange={(e) => setEmailSchedule(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-indigo-400 focus:outline-none text-xs sm:text-sm font-mono"
                  />
                  <p className="text-[11px] text-stone-400 mt-1">
                    e.g. <code>0 8 * * *</code> daily at 8:00 AM
                  </p>
                </div>
                <div className="flex flex-col justify-center gap-2 pt-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={smtpSecure}
                      onChange={(e) => setSmtpSecure(e.target.checked)}
                      className="rounded border-stone-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Use SSL (Port 465)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={emailEnabled}
                      onChange={(e) => setEmailEnabled(e.target.checked)}
                      className="rounded border-stone-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Enable Scheduled Email Reports</span>
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  disabled={sendingTest}
                  onClick={handleSendTest}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 disabled:opacity-50 text-stone-800 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingTest ? 'Sending...' : 'Send Test Email Now'}</span>
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save Email Settings'}</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSaveApi} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Organization ID</label>
                  <input
                    type="text"
                    required
                    value={neonOrgId}
                    onChange={(e) => setNeonOrgId(e.target.value)}
                    placeholder="socialmedium"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-indigo-400 focus:outline-none text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    API Key (leave blank to retain existing)
                  </label>
                  <input
                    type="password"
                    value={neonApiKey}
                    onChange={(e) => setNeonApiKey(e.target.value)}
                    placeholder="••••••••••••••••••••"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-indigo-400 focus:outline-none text-xs sm:text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-stone-700 mb-1">API Base URL</label>
                  <input
                    type="url"
                    required
                    value={neonApiUrl}
                    onChange={(e) => setNeonApiUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:border-indigo-400 focus:outline-none text-xs sm:text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-stone-100">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save & Test Connection'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
