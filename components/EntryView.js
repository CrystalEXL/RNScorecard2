'use client';

import { useEffect, useState } from 'react';
import {
  METRICS, PENALTIES, PENALTY_OPTIONS, PENALTY_KEY, SCORE_OPTIONS, MONTH_NAMES, SCORE_KEY_COLS, SCORE_KEY, PRODUCTIVITY_SCALE,
  computeTotal, fmt, badge, entryId,
} from '@/lib/scoring';
import { saveEntry, deleteEntry } from '@/lib/data';

const selectBase = {
  width: '100%', padding: '12px 13px', border: '1.5px solid #ded7c8', borderRadius: '10px',
  background: '#fff', fontSize: '14px', outline: 'none', cursor: 'pointer',
};

const fieldLabel = {
  display: 'block', fontSize: '12px', fontWeight: 600, color: '#7b847f',
  textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '7px',
};

const ALL_FIELDS = [...METRICS, ...PENALTIES];

function blankScores() {
  const s = {};
  ALL_FIELDS.forEach((m) => { s[m.key] = ''; });
  return s;
}

export default function EntryView({ nurses, entriesByNurse, year, uid, managerNames, initialNurseId, initialMonth }) {
  const [showKey, setShowKey] = useState(false);
  const [nurseId, setNurseId] = useState(initialNurseId || (nurses[0] && nurses[0].id) || '');
  const [month, setMonth] = useState(() => (initialMonth != null ? String(initialMonth) : String(new Date().getMonth() + 1)));
  const [scores, setScores] = useState(blankScores());
  const [onLeave, setOnLeave] = useState(false);
  const [onPip, setOnPip] = useState(false);
  const [note, setNote] = useState('');
  const [lastEdited, setLastEdited] = useState(null);
  const [existed, setExisted] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (initialNurseId) setNurseId(initialNurseId);
  }, [initialNurseId]);

  useEffect(() => {
    if (initialMonth != null) setMonth(String(initialMonth));
  }, [initialMonth]);

  useEffect(() => {
    const entries = entriesByNurse[nurseId] || {};
    const rec = entries[entryId(year, month)];
    if (rec) {
      const next = {};
      ALL_FIELDS.forEach((m) => { next[m.key] = String(rec.scores[m.key]); });
      setScores(next);
      setExisted(true);
      setOnLeave(!!rec.onLeave);
      setOnPip(!!rec.onPip);
      setNote(rec.note || '');
      setLastEdited(rec.updatedBy ? { by: rec.updatedBy, at: rec.updatedAt } : null);
    } else {
      setScores(blankScores());
      setExisted(false);
      setOnLeave(false);
      setOnPip(false);
      setNote('');
      setLastEdited(null);
    }
    setSavedMsg('');
    setErrMsg('');
  }, [nurseId, month, year, entriesByNurse]);

  const liveTotal = onLeave ? null : computeTotal(scores);
  const lb = badge(liveTotal);
  const liveBadgeLabel = onLeave
    ? 'On leave — no score this month'
    : (liveTotal == null ? 'Complete all fields' : (liveTotal >= 3.5 ? 'Bonus eligible pace' : 'Below bonus threshold'));
  const liveColor = liveTotal == null ? '#5f7a78' : (liveTotal >= 4.5 ? '#7BD6A0' : liveTotal >= 3.5 ? '#8FD3CE' : liveTotal >= 3 ? '#E0B96B' : '#E39A8C');
  const liveBadgeStyle = liveTotal == null
    ? { display: 'inline-block', marginTop: '14px', padding: '5px 12px', borderRadius: '8px', background: '#33504f', color: '#9fb2b0', fontSize: '12.5px', fontWeight: 600 }
    : (liveTotal >= 3.5
      ? { display: 'inline-block', marginTop: '14px', padding: '5px 12px', borderRadius: '8px', background: '#1c4d3a', color: '#8FE3B8', fontSize: '12.5px', fontWeight: 600 }
      : { display: 'inline-block', marginTop: '14px', padding: '5px 12px', borderRadius: '8px', background: '#4d2c26', color: '#E39A8C', fontSize: '12.5px', fontWeight: 600 });

  const onToggleLeave = () => {
    setOnLeave((v) => !v);
    setSavedMsg('');
    setErrMsg('');
  };

  const onTogglePip = () => {
    setOnPip((v) => !v);
    setSavedMsg('');
    setErrMsg('');
  };

  const onSave = async () => {
    let rec;
    if (onLeave) {
      rec = {};
      METRICS.forEach((m) => { rec[m.key] = 'NA'; });
      PENALTIES.forEach((p) => { rec[p.key] = 0; });
    } else {
      for (const m of ALL_FIELDS) {
        if (!scores[m.key]) { setErrMsg('Please score every metric before saving.'); setSavedMsg(''); return; }
      }
      rec = {};
      ALL_FIELDS.forEach((m) => { rec[m.key] = scores[m.key] === 'NA' ? 'NA' : Number(scores[m.key]); });
    }
    setSaving(true);
    try {
      const total = await saveEntry({ nurseId, year, month, scores: rec, uid, onLeave, onPip, note });
      const nurse = nurses.find((n) => n.id === nurseId);
      setExisted(true);
      setErrMsg('');
      setSavedMsg(
        onLeave
          ? `Saved — ${(nurse?.name || '').split(' ')[0]} marked on leave for ${MONTH_NAMES[Number(month) - 1]}.`
          : `Saved — ${(nurse?.name || '').split(' ')[0]} scored ${fmt(total)} for ${MONTH_NAMES[Number(month) - 1]}${onPip ? ' (active PIP)' : ''}.`
      );
    } catch (e) {
      setErrMsg(e?.message || 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const onClear = () => {
    setScores(blankScores());
    setOnLeave(false);
    setOnPip(false);
    setNote('');
    setSavedMsg('');
    setErrMsg('');
  };

  const onDelete = async () => {
    const nurse = nurses.find((n) => n.id === nurseId);
    if (!window.confirm(`Delete ${(nurse?.name || 'this nurse')}'s scorecard for ${MONTH_NAMES[Number(month) - 1]} ${year}? This can't be undone.`)) {
      return;
    }
    setDeleting(true);
    try {
      await deleteEntry({ nurseId, year, month });
      setScores(blankScores());
      setOnLeave(false);
      setOnPip(false);
      setNote('');
      setLastEdited(null);
      setExisted(false);
      setErrMsg('');
      setSavedMsg(`Deleted the scorecard for ${MONTH_NAMES[Number(month) - 1]} ${year}.`);
    } catch (e) {
      setErrMsg(e?.message || 'Could not delete. Try again.');
    } finally {
      setDeleting(false);
    }
  };

  const scoreKeyCols = SCORE_KEY_COLS.map((c) => {
    const b = badge(Number(c));
    return { label: c, bg: b.bg, fg: b.fg };
  });
  const scoreKeyRows = METRICS.map((m) => ({
    label: m.label,
    weight: m.weight + '%',
    note: m.note,
    cells: SCORE_KEY_COLS.map((c) => ({ v: (SCORE_KEY[m.key] && SCORE_KEY[m.key][c]) || '—' })),
  }));

  const scoringKeyPanels = (
    <>
      <div style={{ background: '#fff', border: '1px solid #E7E2D8', borderRadius: '14px', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #EBE6DB' }}>
          <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: '15px' }}>Scoring Key</div>
          <div style={{ fontSize: '12.5px', color: '#98a09d', marginTop: '3px' }}>Raw performance thresholds that map to each score. Blank / TBD cells are not yet defined.</div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '600px' }}>
            <thead>
              <tr style={{ background: '#FAF8F2', borderBottom: '1px solid #EBE6DB' }}>
                <th style={{ textAlign: 'left', padding: '11px 16px', fontSize: '11px', fontWeight: 600, color: '#7b847f', textTransform: 'uppercase', letterSpacing: '.05em' }}>Metric</th>
                {scoreKeyCols.map((c) => (
                  <th key={c.label} style={{ padding: '8px 5px', textAlign: 'center' }}>
                    <span style={{ display: 'inline-block', minWidth: '34px', padding: '3px 6px', borderRadius: '7px', background: c.bg, color: c.fg, fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: '12px' }}>{c.label}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {scoreKeyRows.map((row) => (
                <tr key={row.label} style={{ borderBottom: '1px solid #F2EEE4' }}>
                  <td style={{ padding: '10px 16px' }}>
                    <div>
                      <span style={{ fontWeight: 600, color: '#1B2A2C' }}>{row.label}</span>{' '}
                      <span style={{ color: '#b3b8b2', fontSize: '12px' }}>{row.weight}</span>
                    </div>
                    {row.note && (
                      <div style={{ color: '#98a09d', fontSize: '11.5px', marginTop: '2px' }}>{row.note}</div>
                    )}
                  </td>
                  {row.cells.map((cell, i) => (
                    <td key={i} style={{ padding: '10px 5px', textAlign: 'center', fontFamily: "'Space Grotesk'", color: '#4b5654' }}>{cell.v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #E7E2D8', borderRadius: '14px', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #EBE6DB' }}>
          <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: '15px' }}>Productivity Scale</div>
          <div style={{ fontSize: '12.5px', color: '#98a09d', marginTop: '3px' }}>Detailed breakdown behind each Productivity score.</div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '700px' }}>
            <thead>
              <tr style={{ background: '#FAF8F2', borderBottom: '1px solid #EBE6DB', color: '#7b847f', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em' }}>
                <th style={{ padding: '10px 10px', textAlign: 'center' }}>Rating</th>
                <th style={{ padding: '10px 14px', textAlign: 'left' }}>Label</th>
                <th style={{ padding: '10px 10px', textAlign: 'left' }}>Calls/Day</th>
                <th style={{ padding: '10px 10px', textAlign: 'left' }}>Attempts/Day</th>
                <th style={{ padding: '10px 10px', textAlign: 'left' }}>Monthly Contacts</th>
                <th style={{ padding: '10px 10px', textAlign: 'left' }}>Cadence Compliance</th>
                <th style={{ padding: '10px 14px', textAlign: 'left' }}>Documentation</th>
              </tr>
            </thead>
            <tbody>
              {PRODUCTIVITY_SCALE.map((row) => {
                const b = badge(Number(row.rating));
                return (
                  <tr key={row.rating} style={{ borderBottom: '1px solid #F2EEE4' }}>
                    <td style={{ padding: '9px 10px', textAlign: 'center' }}>
                      <span style={{ display: 'inline-block', minWidth: '34px', padding: '3px 6px', borderRadius: '7px', background: b.bg, color: b.fg, fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: '12px' }}>{row.rating}</span>
                    </td>
                    <td style={{ padding: '9px 14px', fontWeight: 600, color: '#1B2A2C' }}>{row.label}</td>
                    <td style={{ padding: '9px 10px', color: '#4b5654' }}>{row.calls}</td>
                    <td style={{ padding: '9px 10px', color: '#4b5654' }}>{row.attempts}</td>
                    <td style={{ padding: '9px 10px', color: '#4b5654' }}>{row.contacts}</td>
                    <td style={{ padding: '9px 10px', color: '#4b5654' }}>{row.cadence}</td>
                    <td style={{ padding: '9px 14px', color: '#4b5654' }}>{row.documentation}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #E7E2D8', borderRadius: '14px', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #EBE6DB' }}>
          <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: '15px' }}>Deductions Key</div>
          <div style={{ fontSize: '12.5px', color: '#98a09d', marginTop: '3px' }}>Criteria behind each deduction category's 0 or -1.</div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '520px' }}>
            <thead>
              <tr style={{ background: '#FAF8F2', borderBottom: '1px solid #EBE6DB', color: '#7b847f', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em' }}>
                <th style={{ padding: '10px 16px', textAlign: 'left' }}>Category</th>
                <th style={{ padding: '10px 12px', textAlign: 'left' }}>0 (no deduction)</th>
                <th style={{ padding: '10px 12px', textAlign: 'left' }}>-1 (deducted)</th>
              </tr>
            </thead>
            <tbody>
              {PENALTY_KEY.map((row) => (
                <tr key={row.key} style={{ borderBottom: '1px solid #F2EEE4' }}>
                  <td style={{ padding: '10px 16px', fontWeight: 600, color: '#1B2A2C', verticalAlign: 'top' }}>{row.label}</td>
                  <td style={{ padding: '10px 12px', color: '#4b5654', verticalAlign: 'top' }}>{row.zero}</td>
                  <td style={{ padding: '10px 12px', color: '#4b5654', verticalAlign: 'top' }}>{row.minusOne}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );

  const summaryCard = (
    <div style={{ background: '#233B3C', color: '#F4F1EA', borderRadius: '14px', padding: '26px' }}>
      <div style={{ fontSize: '12px', fontWeight: 600, color: '#9fb2b0', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: '6px' }}>Weighted Monthly Total</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
        <div style={{ fontFamily: "'Space Grotesk'", fontSize: '54px', fontWeight: 600, lineHeight: 1, color: liveColor }}>{fmt(liveTotal)}</div>
        <div style={{ fontSize: '16px', color: '#9fb2b0' }}>/ 5.0</div>
      </div>
      <div style={liveBadgeStyle}>{liveBadgeLabel}</div>
      <div style={{ marginTop: '20px', paddingTop: '18px', borderTop: '1px solid #3a5556' }}>
        <div style={{ fontSize: '12.5px', color: '#9fb2b0', lineHeight: 1.6 }}>
          Nurses averaging <b style={{ color: '#F4F1EA' }}>3.5 or higher</b> across a quarter earn the quarterly bonus.
        </div>
      </div>
      {existed && (
        <>
          <div style={{ marginTop: '16px', fontSize: '12px', color: '#e0b96b', background: '#3a4f45', padding: '9px 12px', borderRadius: '8px' }}>
            Editing an existing entry for this month.
            {lastEdited && (
              <div style={{ marginTop: '4px', color: '#9fb2b0', fontWeight: 400 }}>
                Last edited by {(managerNames && managerNames[lastEdited.by]) || 'a manager'}
                {lastEdited.at?.toDate ? ` on ${lastEdited.at.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
              </div>
            )}
          </div>
          <button
            onClick={onDelete}
            disabled={deleting}
            style={{ marginTop: '10px', width: '100%', background: 'transparent', color: '#E39A8C', border: '1.5px solid #5a3d38', borderRadius: '8px', padding: '10px 12px', fontSize: '12.5px', fontWeight: 600, cursor: deleting ? 'default' : 'pointer', opacity: deleting ? 0.7 : 1 }}
          >
            {deleting ? 'Deleting…' : 'Delete this scorecard'}
          </button>
        </>
      )}
    </div>
  );

  return (
    <div style={{ maxWidth: showKey ? '1180px' : '940px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', marginBottom: '4px' }}>
        <h2 style={{ fontFamily: "'Space Grotesk'", fontSize: '26px', fontWeight: 600, margin: 0, letterSpacing: '-.02em' }}>Enter Monthly Scores</h2>
        <button
          onClick={() => setShowKey((v) => !v)}
          style={{ display: 'flex', alignItems: 'center', gap: '7px', background: '#fff', color: '#0E5B57', border: '1.5px solid #0E5B57', borderRadius: '10px', padding: '9px 14px', fontSize: '13.5px', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <path d="M12 16v-4M12 8h.01"></path>
          </svg>
          {showKey ? 'Hide Scoring Key' : 'Scoring Key'}
        </button>
      </div>
      <p style={{ margin: '6px 0 20px', color: '#6b7674', fontSize: '14px' }}>
        Score each metric 2–5 (or NA), then set Compliance and Timeliness to 0 or -1. The total is the weighted average of the 5 metrics, plus the deductions, calculated automatically.
        {showKey && ' The scoring key is open on the left for reference.'}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: showKey ? '2fr 1fr' : '1.4fr 1fr', gap: '24px', alignItems: 'start' }}>
        {showKey && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {scoringKeyPanels}
          </div>
        )}

        <div>
          <div style={{ background: '#fff', border: '1px solid #E7E2D8', borderRadius: '14px', padding: '26px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '22px' }}>
              <div>
                <label style={fieldLabel}>Nurse</label>
                <select value={nurseId} onChange={(e) => setNurseId(e.target.value)} style={selectBase}>
                  {nurses.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
                </select>
              </div>
              <div>
                <label style={fieldLabel}>Month · {year}</label>
                <select value={month} onChange={(e) => setMonth(e.target.value)} style={selectBase}>
                  {MONTH_NAMES.map((nm, i) => <option key={i} value={String(i + 1)}>{nm}</option>)}
                </select>
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 14px', background: '#FAF8F2', border: '1px solid #EBE6DB', borderRadius: '10px', marginBottom: '12px', cursor: 'pointer' }}>
              <input type="checkbox" checked={onLeave} onChange={onToggleLeave} style={{ width: '16px', height: '16px', cursor: 'pointer' }} />
              <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#1B2A2C' }}>Nurse was on leave this entire month</span>
              <span style={{ fontSize: '12px', color: '#98a09d' }}>(marks all categories NA — excluded from scoring)</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 14px', background: '#FAF8F2', border: '1px solid #EBE6DB', borderRadius: '10px', marginBottom: '18px', cursor: 'pointer' }}>
              <input type="checkbox" checked={onPip} onChange={onTogglePip} style={{ width: '16px', height: '16px', cursor: 'pointer' }} />
              <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#1B2A2C' }}>Active Performance Improvement Plan this month</span>
              <span style={{ fontSize: '12px', color: '#98a09d' }}>(scores as usual — automatically ineligible for bonus this quarter)</span>
            </label>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', opacity: onLeave ? 0.45 : 1, pointerEvents: onLeave ? 'none' : 'auto' }}>
              {METRICS.map((m) => (
                <div key={m.key} style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '14px', color: '#1B2A2C' }}>{m.label}</div>
                    <div style={{ fontSize: '12px', color: '#98a09d' }}>Weight {m.weight}%</div>
                  </div>
                  <select
                    value={onLeave ? 'NA' : (scores[m.key] || '')}
                    disabled={onLeave}
                    onChange={(e) => { setScores((s) => ({ ...s, [m.key]: e.target.value })); setSavedMsg(''); setErrMsg(''); }}
                    style={{ width: '110px', padding: '11px 12px', border: '1.5px solid #ded7c8', borderRadius: '10px', background: '#fff', fontSize: '15px', fontFamily: "'Space Grotesk'", fontWeight: 500, outline: 'none', cursor: 'pointer', textAlign: 'center' }}
                  >
                    <option value="">—</option>
                    {(m.options || SCORE_OPTIONS).map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
              ))}
            </div>

            <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #F0ECE2', display: 'flex', flexDirection: 'column', gap: '12px', opacity: onLeave ? 0.45 : 1, pointerEvents: onLeave ? 'none' : 'auto' }}>
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#7b847f', textTransform: 'uppercase', letterSpacing: '.05em' }}>Deductions</div>
              {PENALTIES.map((p) => (
                <div key={p.key} style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '14px', color: '#1B2A2C' }}>{p.label}</div>
                    <div style={{ fontSize: '12px', color: '#98a09d' }}>0 = none, -1 = deducted from total</div>
                  </div>
                  <select
                    value={onLeave ? '0' : (scores[p.key] || '')}
                    disabled={onLeave}
                    onChange={(e) => { setScores((s) => ({ ...s, [p.key]: e.target.value })); setSavedMsg(''); setErrMsg(''); }}
                    style={{ width: '110px', padding: '11px 12px', border: '1.5px solid #ded7c8', borderRadius: '10px', background: '#fff', fontSize: '15px', fontFamily: "'Space Grotesk'", fontWeight: 500, outline: 'none', cursor: 'pointer', textAlign: 'center' }}
                  >
                    <option value="">—</option>
                    {PENALTY_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
              ))}
            </div>

            <div style={{ marginTop: '20px' }}>
              <label style={fieldLabel}>Notes (optional)</label>
              <textarea
                value={note}
                onChange={(e) => { setNote(e.target.value); setSavedMsg(''); setErrMsg(''); }}
                placeholder="e.g. context for a deduction, a PIP note, anything worth remembering about this month"
                rows={3}
                style={{ width: '100%', padding: '12px 13px', border: '1.5px solid #ded7c8', borderRadius: '10px', background: '#fff', fontSize: '13.5px', outline: 'none', fontFamily: 'inherit', resize: 'vertical' }}
              />
            </div>

            <div style={{ marginTop: '24px', display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
              <button onClick={onSave} disabled={saving} style={{ background: '#0E5B57', color: '#fff', border: 'none', borderRadius: '10px', padding: '13px 24px', fontSize: '14px', fontWeight: 600, cursor: saving ? 'default' : 'pointer', opacity: saving ? 0.7 : 1 }}>
                {saving ? 'Saving…' : 'Save Scorecard'}
              </button>
              <button onClick={onClear} style={{ background: 'transparent', color: '#6b7674', border: '1.5px solid #ded7c8', borderRadius: '10px', padding: '13px 20px', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}>
                Clear
              </button>
              {savedMsg && (
                <span style={{ color: '#0F6B3E', fontSize: '13.5px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"></path></svg>
                  {savedMsg}
                </span>
              )}
              {errMsg && <span style={{ color: '#A3331F', fontSize: '13.5px', fontWeight: 600 }}>{errMsg}</span>}
            </div>
          </div>

          {showKey && <div style={{ marginTop: '20px' }}>{summaryCard}</div>}
        </div>

        {!showKey && (
          <div style={{ position: 'sticky', top: '20px' }}>
            {summaryCard}
          </div>
        )}
      </div>
    </div>
  );
}
