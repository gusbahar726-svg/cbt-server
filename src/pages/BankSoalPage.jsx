import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  FileSpreadsheet,
  FileText,
  Download,
  Upload,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  ImagePlus,
  Copy,
} from 'lucide-react';
import { apiFetch, downloadWithAuth } from '../api.js';
import { Modal } from '../components/Modal.jsx';

const JENIS_LABEL = {
  PG: 'Pilihan Ganda',
  PGK: 'PG Kompleks',
  BS: 'Benar / Salah',
  ISIAN: 'Isian Singkat',
  ESSAY: 'Uraian / Essay',
};

const EMPTY_Q = {
  jenis: 'PG',
  pertanyaan: '',
  gambarUrl: '',
  opsi: [
    { key: 'A', text: '' },
    { key: 'B', text: '' },
    { key: 'C', text: '' },
    { key: 'D', text: '' },
  ],
  kunci: 'A',
  poin: 10,
};

export function BankSoalPage({ notify }) {
  const [banks, setBanks] = useState([]);
  const [selectedBank, setSelectedBank] = useState(null);
  const [questions, setQuestions] = useState([]);

  // Modals
  const [bankModal, setBankModal] = useState(false);
  const [bankForm, setBankForm] = useState({ judul: '', mapel: '', kelas: '6', kode: '' });

  const [qModal, setQModal] = useState(false);
  const [editingQ, setEditingQ] = useState(null);
  const [qForm, setQForm] = useState(EMPTY_Q);

  // Import Excel / Word modal
  const [importModal, setImportModal] = useState(false);
  const [importMode, setImportMode] = useState('excel'); // 'excel' | 'word'
  const [wordText, setWordText] = useState('');
  const [parsedQuestions, setParsedQuestions] = useState([]);
  const [parseErrors, setParseErrors] = useState([]);
  const [replaceAll, setReplaceAll] = useState(false);
  const [importing, setImporting] = useState(false);

  const loadBanks = async () => {
    try {
      const res = await apiFetch('/api/banks');
      setBanks(res.banks);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const openBank = async (bank) => {
    try {
      const res = await apiFetch(`/api/banks/${bank.id}/questions`);
      setSelectedBank(res.bank);
      setQuestions(res.questions);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    loadBanks();
  }, []);

  const createBank = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/banks', {
        method: 'POST',
        body: JSON.stringify(bankForm),
      });
      setBankModal(false);
      setBankForm({ judul: '', mapel: '', kelas: '6', kode: '' });
      await loadBanks();
      notify('Bank soal berhasil dibuat.', 'success');
      openBank(res.bank);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const deleteBank = async (bank) => {
    if (!confirm(`Hapus bank soal "${bank.judul}" beserta seluruh soalnya?`)) return;
    try {
      await apiFetch(`/api/banks/${bank.id}`, { method: 'DELETE' });
      if (selectedBank?.id === bank.id) setSelectedBank(null);
      await loadBanks();
      notify('Bank soal dihapus.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const openAddQ = () => {
    setEditingQ(null);
    setQForm(JSON.parse(JSON.stringify(EMPTY_Q)));
    setQModal(true);
  };

  const openEditQ = (q) => {
    setEditingQ(q);
    const defaultOpts =
      q.opsi && q.opsi.length
        ? q.opsi
        : [
            { key: 'A', text: '' },
            { key: 'B', text: '' },
            { key: 'C', text: '' },
            { key: 'D', text: '' },
          ];
    setQForm({ ...q, opsi: JSON.parse(JSON.stringify(defaultOpts)) });
    setQModal(true);
  };

  const duplicateQ = async (q) => {
    try {
      await apiFetch(`/api/banks/${selectedBank.id}/questions`, {
        method: 'POST',
        body: JSON.stringify({
          jenis: q.jenis,
          pertanyaan: q.pertanyaan + ' (salinan)',
          gambarUrl: q.gambarUrl,
          opsi: q.opsi,
          kunci: q.kunci,
          poin: q.poin,
        }),
      });
      await openBank(selectedBank);
      await loadBanks();
      notify('Soal berhasil diduplikasi.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const saveQuestion = async (e) => {
    e.preventDefault();
    try {
      if (editingQ) {
        await apiFetch(`/api/banks/${selectedBank.id}/questions/${editingQ.id}`, {
          method: 'PUT',
          body: JSON.stringify(qForm),
        });
        notify('Soal berhasil diperbarui.', 'success');
      } else {
        await apiFetch(`/api/banks/${selectedBank.id}/questions`, {
          method: 'POST',
          body: JSON.stringify(qForm),
        });
        notify('Soal baru ditambahkan.', 'success');
      }
      setQModal(false);
      await openBank(selectedBank);
      await loadBanks();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const deleteQuestion = async (q) => {
    if (!confirm('Hapus soal ini?')) return;
    try {
      await apiFetch(`/api/banks/${selectedBank.id}/questions/${q.id}`, { method: 'DELETE' });
      await openBank(selectedBank);
      await loadBanks();
      notify('Soal dihapus.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    try {
      const res = await apiFetch('/api/banks/upload-image', { method: 'POST', body: fd });
      setQForm((f) => ({ ...f, gambarUrl: res.url }));
      notify('Gambar berhasil diunggah.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // --- IMPORT EXCEL / WORD ---
  const openImport = (mode) => {
    setImportMode(mode);
    setParsedQuestions([]);
    setParseErrors([]);
    setReplaceAll(false);
    setImportModal(true);
  };

  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiFetch('/api/banks/parse/excel', { method: 'POST', body: fd });
      setParsedQuestions(res.questions || []);
      setParseErrors(res.errors || []);
      notify(`Berhasil membaca ${res.questions?.length || 0} soal dari Excel.`, 'info');
    } catch (err) {
      notify(err.message, 'error');
    }
    e.target.value = '';
  };

  const handleWordFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiFetch('/api/banks/parse/word', { method: 'POST', body: fd });
      setParsedQuestions(res.questions || []);
      setParseErrors(res.errors || []);
      notify(`Berhasil membaca ${res.questions?.length || 0} soal dari dokumen Word.`, 'info');
    } catch (err) {
      notify(err.message, 'error');
    }
    e.target.value = '';
  };

  const handleWordTextParse = async () => {
    if (!wordText.trim()) return notify('Tempel teks soal terlebih dahulu.', 'warning');
    try {
      const res = await apiFetch('/api/banks/parse/word', {
        method: 'POST',
        body: JSON.stringify({ text: wordText }),
      });
      setParsedQuestions(res.questions || []);
      setParseErrors(res.errors || []);
      notify(`Berhasil memproses ${res.questions?.length || 0} soal dari teks.`, 'info');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const commitImport = async () => {
    const validOnes = parsedQuestions.filter((q) => q.valid);
    if (validOnes.length === 0) {
      return notify('Tidak ada soal valid untuk disimpan.', 'warning');
    }
    setImporting(true);
    try {
      const res = await apiFetch(`/api/banks/${selectedBank.id}/import-commit`, {
        method: 'POST',
        body: JSON.stringify({ questions: validOnes, replaceAll }),
      });
      notify(`Sukses! ${res.added} soal masuk ke bank soal.`, 'success');
      setImportModal(false);
      await openBank(selectedBank);
      await loadBanks();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setImporting(false);
    }
  };

  // --- VIEW: BANK LIST ---
  if (!selectedBank) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800">Bank Soal &amp; Import</h2>
            <p className="text-sm text-slate-500">
              Pilih paket soal untuk mengedit atau import massal dari <strong>Excel (.xlsx)</strong> &amp; <strong>Word (.docx)</strong>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => downloadWithAuth('/api/banks/template/excel', 'template_soal_cbt.xlsx')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold"
            >
              <Download className="w-4 h-4" /> Template Excel
            </button>
            <button
              onClick={() => downloadWithAuth('/api/banks/template/word-txt', 'contoh_format_soal_word.txt')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold"
            >
              <Download className="w-4 h-4" /> Format Word
            </button>
            <button
              onClick={() => setBankModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Buat Bank Soal
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {banks.map((b) => (
            <div
              key={b.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                    {b.kode}
                  </span>
                  <button
                    onClick={() => deleteBank(b)}
                    className="p-1 text-slate-400 hover:text-rose-600"
                    title="Hapus Bank Soal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="font-bold text-slate-800 mt-3 text-base">{b.judul}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Mapel: {b.mapel} • Kelas: {b.kelas}
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                <div className="text-xs font-semibold text-slate-600">
                  {b.totalSoal} Soal • {b.totalPoin} Poin
                </div>
                <button
                  onClick={() => openBank(b)}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  Kelola Soal
                </button>
              </div>
            </div>
          ))}
        </div>

        <Modal open={bankModal} title="Buat Bank Soal Baru" onClose={() => setBankModal(false)} size="sm">
          <form onSubmit={createBank} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Paket Soal</label>
              <input
                required
                value={bankForm.judul}
                onChange={(e) => setBankForm({ ...bankForm, judul: e.target.value })}
                placeholder="Contoh: UTS Bahasa Indonesia Kelas 6"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mata Pelajaran</label>
                <input
                  required
                  value={bankForm.mapel}
                  onChange={(e) => setBankForm({ ...bankForm, mapel: e.target.value })}
                  placeholder="Bahasa Indonesia"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
                <input
                  value={bankForm.kelas}
                  onChange={(e) => setBankForm({ ...bankForm, kelas: e.target.value })}
                  placeholder="6A / 6"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Paket (opsional)</label>
              <input
                value={bankForm.kode}
                onChange={(e) => setBankForm({ ...bankForm, kode: e.target.value })}
                placeholder="BIN-6-UTS"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
            >
              Simpan Bank Soal
            </button>
          </form>
        </Modal>
      </div>
    );
  }

  // --- VIEW: QUESTIONS INSIDE BANK ---
  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <button
            onClick={() => setSelectedBank(null)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Daftar Bank Soal
          </button>
          <h2 className="text-xl font-extrabold text-slate-800">{selectedBank.judul}</h2>
          <p className="text-xs text-slate-500">
            {questions.length} Soal • Total {questions.reduce((s, q) => s + (Number(q.poin) || 0), 0)} Poin
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => openImport('excel')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4" /> Import Excel
          </button>
          <button
            onClick={() => openImport('word')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
          >
            <FileText className="w-4 h-4" /> Import Word / Teks
          </button>
          <button
            onClick={openAddQ}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Tambah Manual
          </button>
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <p className="text-slate-600 font-semibold">Belum ada soal di paket ini.</p>
          <p className="text-xs text-slate-400 mt-1">
            Gunakan tombol <strong>Import Excel</strong>, <strong>Import Word</strong>, atau <strong>Tambah Manual</strong> di atas.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q, idx) => (
            <div key={q.id} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-slate-800 text-white text-xs font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[11px] font-bold">
                    {JENIS_LABEL[q.jenis] || q.jenis}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    {q.poin} poin
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => duplicateQ(q)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                    title="Duplikasi Soal"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openEditQ(q)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                    title="Edit Soal"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteQuestion(q)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Hapus Soal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="mt-3 text-sm text-slate-800 font-medium whitespace-pre-wrap">{q.pertanyaan}</p>
              {q.gambarUrl && (
                <img
                  src={q.gambarUrl}
                  alt="Gambar soal"
                  className="mt-3 max-h-44 rounded-xl border border-slate-200 object-contain"
                />
              )}

              {q.opsi && q.opsi.length > 0 && (
                <div className="grid sm:grid-cols-2 gap-2 mt-3">
                  {q.opsi.map((o) => {
                    const keys = String(q.kunci || '')
                      .split(',')
                      .map((s) => s.trim().toUpperCase());
                    const isKey = keys.includes(o.key.toUpperCase());
                    return (
                      <div
                        key={o.key}
                        className={`px-3 py-2 rounded-xl text-xs border flex items-center gap-2 ${
                          isKey
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <span className="font-bold">{o.key}.</span>
                        <span>{o.text}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {(q.jenis === 'ISIAN' || q.jenis === 'ESSAY') && (
                <div className="mt-3 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  <strong>Kunci / Rubrik:</strong> {q.kunci || '-'}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Visual Question Editor Modal */}
      <Modal
        open={qModal}
        title={editingQ ? 'Edit Soal' : 'Tambah Soal Baru'}
        onClose={() => setQModal(false)}
        size="lg"
      >
        <form onSubmit={saveQuestion} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Soal</label>
              <select
                value={qForm.jenis}
                onChange={(e) => {
                  const j = e.target.value;
                  setQForm({
                    ...qForm,
                    jenis: j,
                    kunci: j === 'BS' ? 'B' : j === 'PG' ? 'A' : '',
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="PG">Pilihan Ganda (PG)</option>
                <option value="PGK">Pilihan Ganda Kompleks (Multi Jawaban)</option>
                <option value="BS">Benar / Salah</option>
                <option value="ISIAN">Isian Singkat</option>
                <option value="ESSAY">Uraian / Essay</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bobot Poin</label>
              <input
                type="number"
                min={1}
                value={qForm.poin}
                onChange={(e) => setQForm({ ...qForm, poin: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pertanyaan</label>
            <textarea
              required
              rows={3}
              value={qForm.pertanyaan}
              onChange={(e) => setQForm({ ...qForm, pertanyaan: e.target.value })}
              placeholder="Ketik pertanyaan di sini..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Gambar Soal (opsional)</label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">
                <ImagePlus className="w-4 h-4" /> Upload Gambar
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
              <input
                value={qForm.gambarUrl}
                onChange={(e) => setQForm({ ...qForm, gambarUrl: e.target.value })}
                placeholder="Atau tempel URL gambar..."
                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            {qForm.gambarUrl && (
              <img src={qForm.gambarUrl} alt="Preview" className="mt-2 max-h-32 rounded-lg border" />
            )}
          </div>

          {(qForm.jenis === 'PG' || qForm.jenis === 'PGK') && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">Pilihan Jawaban</label>
              {qForm.opsi.map((opt, idx) => (
                <div key={opt.key} className="flex items-center gap-2">
                  <span className="w-7 text-center font-bold text-sm text-slate-600">{opt.key}.</span>
                  <input
                    value={opt.text}
                    onChange={(e) => {
                      const next = [...qForm.opsi];
                      next[idx] = { ...opt, text: e.target.value };
                      setQForm({ ...qForm, opsi: next });
                    }}
                    placeholder={`Opsi ${opt.key}`}
                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              ))}
              {qForm.opsi.length < 5 && (
                <button
                  type="button"
                  onClick={() =>
                    setQForm({
                      ...qForm,
                      opsi: [...qForm.opsi, { key: 'E', text: '' }],
                    })
                  }
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  + Tambah Opsi E
                </button>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {qForm.jenis === 'PG' && 'Kunci Jawaban (mis: A)'}
              {qForm.jenis === 'PGK' && 'Kunci Jawaban (pisahkan koma, mis: A,C)'}
              {qForm.jenis === 'BS' && 'Kunci Jawaban (B = Benar, S = Salah)'}
              {qForm.jenis === 'ISIAN' && 'Kunci Jawaban (bisa multi pakai | mis: 48|empat puluh delapan)'}
              {qForm.jenis === 'ESSAY' && 'Panduan / Rubrik Penilaian Guru'}
            </label>
            {qForm.jenis === 'BS' ? (
              <select
                value={qForm.kunci}
                onChange={(e) => setQForm({ ...qForm, kunci: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="B">Benar (B)</option>
                <option value="S">Salah (S)</option>
              </select>
            ) : (
              <input
                value={qForm.kunci}
                onChange={(e) => setQForm({ ...qForm, kunci: e.target.value })}
                placeholder={qForm.jenis === 'PGK' ? 'A,C' : qForm.jenis === 'PG' ? 'B' : 'Jawaban benar...'}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            )}
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
          >
            Simpan Soal
          </button>
        </form>
      </Modal>

      {/* Import Excel / Word Modal */}
      <Modal
        open={importModal}
        title={importMode === 'excel' ? 'Import Soal dari Excel (.xlsx / .csv)' : 'Import Soal dari Word (.docx) / Teks'}
        onClose={() => setImportModal(false)}
        size="xl"
      >
        <div className="space-y-4">
          <div className="flex gap-2 border-b border-slate-200 pb-3">
            <button
              onClick={() => {
                setImportMode('excel');
                setParsedQuestions([]);
                setParseErrors([]);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                importMode === 'excel' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" /> Excel / CSV
            </button>
            <button
              onClick={() => {
                setImportMode('word');
                setParsedQuestions([]);
                setParseErrors([]);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                importMode === 'word' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <FileText className="w-4 h-4" /> Word (.docx) / Paste Teks
            </button>
          </div>

          {importMode === 'excel' ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-emerald-900">Langkah Mudah Import Excel</p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  1. Unduh template → 2. Isi soal di Excel → 3. Upload file &amp; cek pratinjau → 4. Simpan.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadWithAuth('/api/banks/template/excel', 'template_soal_cbt.xlsx')}
                  className="px-3 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-700 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" /> Download Template
                </button>
                <label className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-4 h-4" /> Pilih File Excel
                  <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelUpload} className="hidden" />
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-indigo-900">Upload File Word (.docx) atau Tempel Teks</p>
                  <p className="text-xs text-indigo-700 mt-0.5">
                    Format standar: <code>1. Pertanyaan</code>, <code>A. Opsi</code>, <code>KUNCI: B</code>, <code>POIN: 10</code>.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => downloadWithAuth('/api/banks/template/word-txt', 'contoh_format_soal_word.txt')}
                    className="px-3 py-2 rounded-xl bg-white border border-indigo-300 text-indigo-700 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" /> Contoh Format
                  </button>
                  <label className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-4 h-4" /> Upload .docx
                    <input type="file" accept=".docx,.txt" onChange={handleWordFileUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div>
                <textarea
                  rows={6}
                  value={wordText}
                  onChange={(e) => setWordText(e.target.value)}
                  placeholder={`Atau paste langsung dari Word di sini:\n1. Ibu kota Sulawesi Selatan adalah...\nA. Makassar\nB. Medan\nC. Bandung\nD. Denpasar\nKUNCI: A\nPOIN: 10`}
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={handleWordTextParse}
                  className="mt-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
                >
                  Proses &amp; Pratinjau Teks
                </button>
              </div>
            </div>
          )}

          {parseErrors.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
              <p className="font-bold flex items-center gap-1.5 mb-1">
                <AlertTriangle className="w-4 h-4" /> Ada {parseErrors.length} soal perlu diperbaiki (tidak akan diimport):
              </p>
              <ul className="list-disc pl-5 space-y-0.5">
                {parseErrors.slice(0, 5).map((e, i) => (
                  <li key={i}>
                    Soal #{e.no}: {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {parsedQuestions.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-700">
                  Pratinjau: {parsedQuestions.filter((q) => q.valid).length} valid dari {parsedQuestions.length} soal
                </p>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceAll}
                    onChange={(e) => setReplaceAll(e.target.checked)}
                    className="rounded"
                  />
                  Ganti semua soal lama di bank soal ini
                </label>
              </div>

              <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 sticky top-0">
                    <tr>
                      <th className="p-2.5">#</th>
                      <th className="p-2.5">Jenis</th>
                      <th className="p-2.5">Pertanyaan</th>
                      <th className="p-2.5">Opsi</th>
                      <th className="p-2.5">Kunci</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedQuestions.map((q) => (
                      <tr key={q.no} className={q.valid ? '' : 'bg-rose-50/50'}>
                        <td className="p-2.5 font-bold">{q.no}</td>
                        <td className="p-2.5">
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">
                            {q.jenis}
                          </span>
                        </td>
                        <td className="p-2.5 max-w-xs truncate">{q.pertanyaan}</td>
                        <td className="p-2.5 text-slate-500">{q.opsi?.length || 0} opsi</td>
                        <td className="p-2.5 font-mono font-bold text-emerald-700">{q.kunci || '-'}</td>
                        <td className="p-2.5">
                          {q.valid ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                            </span>
                          ) : (
                            <span className="text-rose-600 font-semibold">{q.error}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                disabled={importing}
                onClick={commitImport}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm shadow-md"
              >
                {importing
                  ? 'Menyimpan ke Database...'
                  : `Simpan ${parsedQuestions.filter((q) => q.valid).length} Soal Valid ke Bank Soal`}
              </button>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
