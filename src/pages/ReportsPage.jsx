import React, { useEffect, useState } from 'react';
import { Download, FileEdit, CheckCircle2, XCircle, BarChart3 } from 'lucide-react';
import { apiFetch, downloadWithAuth } from '../api.js';
import { Modal } from '../components/Modal.jsx';

export function ReportsPage({ notify }) {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState('');
  const [report, setReport] = useState(null);
  const [tab, setTab] = useState('nilai'); // 'nilai' | 'analisis'

  // Essay grading modal
  const [detailModal, setDetailModal] = useState(false);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    apiFetch('/api/exams').then((res) => {
      setExams(res.exams || []);
      if (res.exams?.length) setExamId(String(res.exams[0].id));
    });
  }, []);

  const loadReport = async (id) => {
    if (!id) return;
    try {
      const res = await apiFetch(`/api/reports/exam/${id}`);
      setReport(res);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    loadReport(examId);
  }, [examId]);

  const openDetail = async (sessionId) => {
    try {
      const res = await apiFetch(`/api/reports/session/${sessionId}/detail`);
      setDetail(res);
      setDetailModal(true);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const saveEssayScore = async (questionId, score) => {
    try {
      const res = await apiFetch(`/api/reports/session/${detail.session.id}/grade-essay`, {
        method: 'POST',
        body: JSON.stringify({ questionId, score: Number(score) }),
      });
      notify(`Nilai essay disimpan. Nilai akhir siswa: ${res.nilaiAkhir}`, 'success');
      setDetail((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.questionId === questionId ? { ...it, manualScore: res.manualScore } : it
        ),
      }));
      loadReport(examId);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800">Nilai &amp; Analisis Butir Soal</h2>
          <p className="text-sm text-slate-500">
            Koreksi otomatis untuk PG/PGK/BS/Isian, koreksi manual Essay, dan export rekap Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-medium"
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.judul}
              </option>
            ))}
          </select>
          {examId && (
            <button
              onClick={() =>
                downloadWithAuth(
                  `/api/reports/exam/${examId}/export-excel`,
                  `Rekap_Nilai_${examId}.xlsx`
                )
              }
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Export Excel
            </button>
          )}
        </div>
      </div>

      {report && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ['Total Peserta', report.stats.totalPeserta, 'text-slate-800'],
              ['Sudah Selesai', report.stats.selesai, 'text-blue-700'],
              ['Rata-rata Nilai', report.stats.rataRata, 'text-emerald-700'],
              ['Tertinggi / Terendah', `${report.stats.tertinggi} / ${report.stats.terendah}`, 'text-indigo-700'],
            ].map(([lbl, val, cls]) => (
              <div key={lbl} className="bg-white p-4 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500">{lbl}</p>
                <p className={`text-2xl font-extrabold mt-1 ${cls}`}>{val}</p>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setTab('nilai')}
              className={`px-4 py-2 rounded-xl text-xs font-bold ${
                tab === 'nilai' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              Rekap Nilai Siswa
            </button>
            <button
              onClick={() => setTab('analisis')}
              className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                tab === 'analisis' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" /> Analisis Butir Soal
            </button>
          </div>

          {tab === 'nilai' ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-3">Nama Siswa</th>
                    <th className="p-3">Kelas</th>
                    <th className="p-3">Dijawab</th>
                    <th className="p-3">Benar</th>
                    <th className="p-3">Nilai Akhir</th>
                    <th className="p-3">Pelanggaran</th>
                    <th className="p-3 text-right">Detail / Essay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.results.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        Belum ada siswa yang mengikuti ujian ini.
                      </td>
                    </tr>
                  ) : (
                    report.results.map((r) => (
                      <tr key={r.sessionId}>
                        <td className="p-3">
                          <p className="font-bold text-slate-800">{r.nama}</p>
                          <p className="text-[11px] text-slate-400">{r.username}</p>
                        </td>
                        <td className="p-3">{r.kelas}</td>
                        <td className="p-3">
                          {r.answeredCount}/{r.totalQuestions}
                        </td>
                        <td className="p-3 font-semibold">{r.correctCount}</td>
                        <td className="p-3">
                          <span className="text-sm font-extrabold text-blue-700">{r.nilaiAkhir}</span>
                          {r.hasUngradedEssay && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Perlu Koreksi Essay
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          {r.jumlahPelanggaran > 0 ? (
                            <span className="text-rose-600 font-bold">{r.jumlahPelanggaran}x</span>
                          ) : (
                            <span className="text-emerald-600">0x</span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => openDetail(r.sessionId)}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 font-bold inline-flex items-center gap-1"
                          >
                            <FileEdit className="w-3.5 h-3.5" /> Periksa
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-3">No</th>
                    <th className="p-3">Jenis</th>
                    <th className="p-3">Pertanyaan</th>
                    <th className="p-3">Menjawab</th>
                    <th className="p-3">Benar</th>
                    <th className="p-3">Tingkat Keberhasilan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.itemAnalysis.map((it) => (
                    <tr key={it.questionId}>
                      <td className="p-3 font-bold">{it.no}</td>
                      <td className="p-3">
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">
                          {it.jenis}
                        </span>
                      </td>
                      <td className="p-3 max-w-sm truncate">{it.pertanyaan}</td>
                      <td className="p-3">{it.totalAnswered}</td>
                      <td className="p-3 font-bold text-emerald-700">{it.totalCorrect}</td>
                      <td className="p-3 w-48">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                it.persentaseBenar >= 70
                                  ? 'bg-emerald-500'
                                  : it.persentaseBenar >= 40
                                    ? 'bg-amber-500'
                                    : 'bg-rose-500'
                              }`}
                              style={{ width: `${it.persentaseBenar}%` }}
                            />
                          </div>
                          <span className="font-bold w-9 text-right">{it.persentaseBenar}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Detail & Manual Essay Grading Modal */}
      <Modal
        open={detailModal}
        title={detail ? `Lembar Jawaban: ${detail.student.nama} (${detail.student.kelas})` : 'Detail'}
        onClose={() => setDetailModal(false)}
        size="xl"
      >
        {detail && (
          <div className="space-y-3">
            {detail.items.map((it) => (
              <div key={it.questionId} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded bg-slate-800 text-white text-xs font-bold flex items-center justify-center">
                      {it.no}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px] font-bold">
                      {it.jenis}
                    </span>
                    <span className="text-[11px] text-slate-500">Maks: {it.poin} poin</span>
                  </div>
                  {it.jenis !== 'ESSAY' ? (
                    it.isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-xs">
                        <CheckCircle2 className="w-4 h-4" /> Benar (+{it.autoScore})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-600 font-bold text-xs">
                        <XCircle className="w-4 h-4" /> Salah (0)
                      </span>
                    )
                  ) : (
                    <span className="text-xs font-bold text-indigo-700">
                      Skor Essay: {it.manualScore ?? 'Belum dinilai'} / {it.poin}
                    </span>
                  )}
                </div>

                <p className="text-sm font-medium text-slate-800">{it.pertanyaan}</p>
                <div className="mt-2 grid sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-slate-400 font-semibold block mb-0.5">Jawaban Siswa:</span>
                    <span className="font-bold text-slate-800">{it.jawabanSiswa || '(Kosong)'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <span className="text-emerald-700 font-semibold block mb-0.5">Kunci / Rubrik:</span>
                    <span className="font-semibold text-emerald-900">{it.kunci || '-'}</span>
                  </div>
                </div>

                {it.jenis === 'ESSAY' && (
                  <div className="mt-3 space-y-2.5 bg-indigo-50/60 border border-indigo-100 rounded-xl p-3">
                    {it.essaySuggestion && (
                      <div className="space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-indigo-800">
                            Saran Sistem (Fleksibel): {it.essaySuggestion.suggestedScore}/{it.poin} poin •{' '}
                            {it.essaySuggestion.label} ({it.essaySuggestion.matchPercent}% kata kunci)
                          </span>
                          <button
                            onClick={() =>
                              saveEssayScore(it.questionId, it.essaySuggestion.suggestedScore)
                            }
                            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px]"
                          >
                            Pakai Saran ({it.essaySuggestion.suggestedScore})
                          </button>
                        </div>

                        {(it.essaySuggestion.matchedKeywords?.length > 0 ||
                          it.essaySuggestion.missedKeywords?.length > 0) && (
                          <div className="flex flex-wrap gap-1">
                            {it.essaySuggestion.matchedKeywords?.map((kw) => (
                              <span
                                key={`m-${kw}`}
                                className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-[10px]"
                              >
                                ✓ {kw}
                              </span>
                            ))}
                            {it.essaySuggestion.missedKeywords?.map((kw) => (
                              <span
                                key={`x-${kw}`}
                                className="px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-600 text-[10px]"
                              >
                                ○ {kw}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-indigo-100">
                      <span className="text-xs font-bold text-slate-700">Nilai Cepat:</span>
                      <button
                        onClick={() => saveEssayScore(it.questionId, it.poin)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[11px] font-bold"
                      >
                        Benar Penuh ({it.poin})
                      </button>
                      <button
                        onClick={() => saveEssayScore(it.questionId, Math.round(it.poin * 0.5))}
                        className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 text-[11px] font-bold"
                      >
                        Setengah ({Math.round(it.poin * 0.5)})
                      </button>
                      <button
                        onClick={() => saveEssayScore(it.questionId, 0)}
                        className="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 text-[11px] font-bold"
                      >
                        Salah (0)
                      </button>
                      <div className="flex items-center gap-1.5 ml-auto">
                        <input
                          type="number"
                          min={0}
                          max={it.poin}
                          defaultValue={it.manualScore ?? ''}
                          id={`essay-score-${it.questionId}`}
                          placeholder="0"
                          className="w-20 px-2.5 py-1 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                        <button
                          onClick={() => {
                            const val = document.getElementById(`essay-score-${it.questionId}`)?.value;
                            saveEssayScore(it.questionId, val);
                          }}
                          className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-bold"
                        >
                          Simpan
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
