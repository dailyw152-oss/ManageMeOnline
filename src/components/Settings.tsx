import React, { useState } from 'react';
import { db } from '../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { Setting } from '../types';
import { Save, RefreshCcw } from 'lucide-react';
import { toast } from 'sonner';

interface SettingsProps {
  settings: Setting;
  onSave: (s: Setting) => void;
}

export default function Settings({ settings, onSave }: SettingsProps) {
  const [formData, setFormData] = useState<Setting>(settings);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(db, 'settings', 'global'), formData);
      onSave(formData);
      toast.success('Settings updated successfully');
    } catch (error) {
      console.error(error);
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-1">
        <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Package Configuration</h3>
        <p className="text-slate-500 dark:text-slate-400">Customize the names and prices of your operation packages.</p>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { key: 'basic', label: 'Basic Package', color: 'cyan' },
          { key: 'standard', label: 'Standard Package', color: 'blue' },
          { key: 'premium', label: 'Premium Package', color: 'indigo' },
        ].map(({ key, label, color }) => (
          <div 
            key={key}
            className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-none hover:border-cyan-500/50 transition-all group"
          >
            <div className={`w-12 h-12 rounded-2xl bg-${color}-500/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
              <div className={`w-3 h-3 rounded-full bg-${color}-500 shadow-[0_0_12px_rgba(6,182,212,0.5)]`} />
            </div>
            
            <h4 className="font-bold text-lg mb-4">{label}</h4>
            
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Display Name</label>
                <input
                  type="text"
                  value={(formData as any)[`${key}PackageName`]}
                  onChange={(e) => setFormData({ ...formData, [`${key}PackageName`]: e.target.value })}
                  placeholder="e.g. Bronze Package"
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-cyan-500 outline-none transition-all"
                  required
                />
              </div>
              
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Price (BDT)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium">৳</span>
                  <input
                    type="number"
                    value={(formData as any)[`${key}PackagePrice`]}
                    onChange={(e) => setFormData({ ...formData, [`${key}PackagePrice`]: parseFloat(e.target.value) })}
                    className="w-full pl-9 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-cyan-500 outline-none transition-all"
                    required
                  />
                </div>
              </div>
            </div>
          </div>
        ))}

        <div className="md:col-span-3 flex justify-end gap-3 pt-4">
          <button
            type="button"
            onClick={() => setFormData(settings)}
            className="px-6 py-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-2 font-medium"
          >
            <RefreshCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-8 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold shadow-lg shadow-cyan-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2 disabled:opacity-50"
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
