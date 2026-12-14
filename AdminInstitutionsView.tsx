import { useState, type FormEvent } from 'react';
import { Building2, Plus, X } from 'lucide-react';
import { dataService } from '../../services/dataService';
import type { Course, Institution, Profile } from '../../types/database';

interface AdminInstitutionsViewProps {
  institutions: Institution[];
  profiles: Profile[];
  courses: Course[];
  onRefresh: () => Promise<void> | void;
}

export function AdminInstitutionsView({
  institutions,
  profiles,
  courses,
  onRefresh,
}: AdminInstitutionsViewProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [city, setCity] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await dataService.addInstitution({ name, code, city });
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setShowAdd(false);
        setName('');
        setCode('');
        setCity('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-900">
          {errorMsg}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Manajemen Institusi</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Daftar perguruan tinggi dan unit akademik yang terhubung pada platform TugasPintar.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 font-semibold text-xs sm:text-sm px-4 py-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Institusi</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {institutions.map((inst) => {
          const userCount = profiles.filter((p) => p.institution === inst.name).length;
          const courseCount = courses.filter((c) => c.institution === inst.name).length;

          return (
            <div
              key={inst.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-mono font-semibold text-slate-500">{inst.code}</div>
                  <h3 className="mt-1 font-display text-base font-bold text-slate-900">
                    {inst.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{inst.city}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#0F172A] text-lime-400 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                <span>
                  <strong className="text-slate-900">{userCount}</strong> pengguna
                </span>
                <span>
                  <strong className="text-slate-900">{courseCount}</strong> mata kuliah
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAdd}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">Tambah Institusi</h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nama Institusi</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Universitas..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kode</label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="ITN-JKT"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kota</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Jakarta"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                Simpan Institusi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
