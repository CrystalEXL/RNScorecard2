'use client';

import {
  METRICS, PENALTIES, MONTH_NAMES, fmt, rawFmt, colorFor, penaltyColor, pillStyle, initials, avatarColors,
  quarterAvg, annualAvg, latestMonth, isBonusEligible, computeTotal, entryId,
} from '@/lib/scoring';

const BREAKDOWN_COLS = [...METRICS, ...PENALTIES];

export default function NurseDashboardView({ nurse, nurses, entries, year, managerName, onBack, onSwitchNurse, onEditMonth }) {
  const [avaBg, avaFg] = avatarColors(nurse.id);

  const monthRows = MONTH_NAMES.map((nm, i) => {
    const mo = i + 1;
    const rec = entries[entryId(year, mo)];
    const total = rec ? (rec.total != null ? rec.total : computeTotal(rec.scores)) : null;
    const cells = BREAKDOWN_COLS.map((m) => {
      const isPenalty = PENALTIES.some((p) => p.key === m.key);
      return {
        txt: rec ? rawFmt(rec.scores[m.key]) : '—',
        color: rec
          ? (rec.scores[m.key] === 'NA' ? '#98a09d' : (isPenalty ? penaltyColor(rec.scores[m.key]) : colorFor(Number(rec.scores[m.key]))))
          : '#c4c8c2',
      };
    });
    return {
      mo,
      label: nm.slice(0, 3),
      cells,
      totalRaw: total,
      total: fmt(total),
      totalStyle: pillStyle(total),
      rowStyle: rec ? {} : { opacity: 0.5 },
      hasData: !!rec,
      note: rec?.note || '',
    };
  });

  const quarters = [1, 2, 3, 4].map((qi) => {
    const qa = quarterAvg(entries, year, qi);
    const elig = isBonusEligible(qa.avg, qa.naCount, qa.pipCount);
    const has = qa.count > 0 || qa.naCount >= 2;
    const monthsLabel = qa.naCount >= 2
      ? `${qa.naCount} months on leave`
      : (qa.pipCount >= 1 ? 'Active PIP this quarter' : (qa.count > 0 ? `${qa.count} of 3 months` : 'Not scored'));
    return {
      label: 'Q' + qi,
      avg: fmt(qa.avg),
      color: colorFor(qa.avg),
      monthsLabel,
      badge: !has ? '—' : (elig ? 'Bonus' : 'No bonus'),
      badgeStyle: !has
        ? { padding: '3px 9px', borderRadius: '20px', background: '#EDEAE1', color: '#98a09d', fontSize: '11px', fontWeight: 600 }
        : (elig
          ? { padding: '3px 9px', borderRadius: '20px', background: '#E1F0E7', color: '#0F6B3E', fontSize: '11px', fontWeight: 600 }
          : { padding: '3px 9px', borderRadius: '20px', background: '#F6E0DA', color: '#A3331F', fontSize: '11px', fontWeight: 600 }),
      cardStyle: {
        background: '#fff',
        border: `1px solid ${elig && has ? '#BADEC9' : '#E7E2D8'}`,
        borderRadius: '13px',
        padding: '16px 18px',
        boxShadow: elig && has ? '0 0 0 1px #BADEC9 inset' : 'none',
      },
    };
  });

  let bonusCount = 0, qtrCount = 0;
  for (let qi = 1; qi <= 4; qi++) {
    const qa = quarterAvg(entries, year, qi);
    if (qa.count > 0 || qa.naCount >= 2) { qtrCount++; if (isBonusEligible(qa.avg, qa.naCount, qa.pipCount)) bonusCount++; }
  }
  const lm = latestMonth(entries, year);
  const ann = annualAvg(entries, year);

  return (
    <div>
      <button onClick={onBack} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'transparent', border: 'none', color: '#0E5B57', fontSize: '13.5px', fontWeight: 600, cursor: 'pointer', padding: 0, marginBottom: '16px' }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"></path></svg>
        Back to roster
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', marginBottom: '24px' }}>
        <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: avaBg, color: avaFg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '20px', fontFamily: "'Space Grotesk'" }}>{initials(nurse.name)}</div>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontFamily: "'Space Grotesk'", fontSize: '26px', fontWeight: 600, margin: 0, letterSpacing: '-.02em' }}>{nurse.name}</h2>
          <p style={{ margin: '3px 0 0', color: '#6b7674', fontSize: '14px' }}>Reports to {managerName(nurse.managerId)}</p>
        </div>
        <select value={nurse.id} onChange={(e) => onSwitchNurse(e.target.value)} style={{ padding: '10px 13px', border: '1.5px solid #ded7c8', borderRadius: '10px', background: '#fff', fontSize: '14px', outline: 'none', cursor: 'pointer' }}>
          {nurses.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '14px' }}>
        <StatCard label="Latest Month" value={lm ? fmt(lm.total) : '—'} valueColor={colorFor(lm ? lm.total : null)} suffix={lm ? MONTH_NAMES[lm.mo - 1] : '—'} />
        <StatCard label="YTD Average" value={fmt(ann)} valueColor={colorFor(ann)} suffix="/ 5.0" />
        <StatCard label="Bonus Quarters" value={String(bonusCount)} valueColor="#1B2A2C" suffix={`of ${qtrCount} scored`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px', marginBottom: '22px' }}>
        {quarters.map((q) => (
          <div key={q.label} style={q.cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: '14px', color: '#1B2A2C' }}>{q.label}</div>
              <span style={q.badgeStyle}>{q.badge}</span>
            </div>
            <div style={{ fontFamily: "'Space Grotesk'", fontSize: '30px', fontWeight: 600, lineHeight: 1, color: q.color }}>{q.avg}</div>
            <div style={{ fontSize: '12px', color: '#98a09d', marginTop: '6px' }}>{q.monthsLabel}</div>
          </div>
        ))}
      </div>

      <div style={{ background: '#fff', border: '1px solid #E7E2D8', borderRadius: '14px', overflow: 'hidden', marginBottom: '22px' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #EBE6DB', fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: '15px' }}>
          Monthly Trend · {year}
        </div>
        <div style={{ padding: '14px 20px 6px' }}>
          <TrendChart monthRows={monthRows} />
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #E7E2D8', borderRadius: '14px', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #EBE6DB', fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: '15px' }}>
          Monthly Breakdown · {year}
          <span style={{ fontWeight: 500, color: '#98a09d', fontSize: '12.5px', marginLeft: '10px' }}>Click a month to edit or add its scores</span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px', minWidth: '760px' }}>
            <thead>
              <tr style={{ background: '#FAF8F2', borderBottom: '1px solid #EBE6DB', color: '#7b847f', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '.04em' }}>
                <th style={{ textAlign: 'left', padding: '11px 20px', fontWeight: 600 }}>Month</th>
                {BREAKDOWN_COLS.map((m) => (
                  <th key={m.key} style={{ textAlign: 'center', padding: '11px 8px', fontWeight: 600 }}>
                    {m.short}
                    <div style={{ fontWeight: 500, color: '#b3b8b2', fontSize: '10px' }}>{m.weight != null ? `${m.weight}%` : '0/-1'}</div>
                  </th>
                ))}
                <th style={{ textAlign: 'center', padding: '11px 20px', fontWeight: 600, color: '#0E5B57' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {monthRows.map((row) => (
                <tr
                  key={row.label}
                  onClick={() => onEditMonth(nurse.id, row.mo)}
                  title={row.hasData ? 'Edit this month’s scores' : 'Add scores for this month'}
                  style={{ borderBottom: '1px solid #F2EEE4', cursor: 'pointer', ...row.rowStyle }}
                >
                  <td style={{ padding: '11px 20px', fontWeight: 600, color: '#4b5654' }}>
                    {row.label}
                    {row.note && (
                      <span title={row.note} style={{ marginLeft: '6px', display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: '#E0B96B', verticalAlign: 'middle' }} />
                    )}
                  </td>
                  {row.cells.map((cell, i) => (
                    <td key={i} style={{ padding: '11px 8px', textAlign: 'center', fontFamily: "'Space Grotesk'", color: cell.color }}>{cell.txt}</td>
                  ))}
                  <td style={{ padding: '11px 20px', textAlign: 'center' }}><span style={row.totalStyle}>{row.total}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function TrendChart({ monthRows }) {
  const points = monthRows.filter((r) => r.totalRaw != null);
  if (points.length < 2) {
    return (
      <div style={{ padding: '26px 0 16px', textAlign: 'center', color: '#98a09d', fontSize: '13px' }}>
        Not enough scored months yet to show a trend.
      </div>
    );
  }
  const W = 760, H = 150, padL = 20, padR = 20, padT = 16, padB = 24;
  const yMax = 5;
  const yMin = Math.min(0, ...points.map((p) => p.totalRaw));
  const xFor = (mo) => padL + ((mo - 1) / 11) * (W - padL - padR);
  const yFor = (v) => padT + (1 - (v - yMin) / (yMax - yMin)) * (H - padT - padB);
  const thresholdY = yFor(3.5);
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(p.mo).toFixed(1)} ${yFor(p.totalRaw).toFixed(1)}`).join(' ');

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', overflow: 'visible' }}>
      <line x1={padL} y1={thresholdY} x2={W - padR} y2={thresholdY} stroke="#E0B96B" strokeDasharray="4 4" strokeWidth="1" />
      <text x={W - padR} y={thresholdY - 6} textAnchor="end" fontSize="10" fill="#b38a3a">3.5 bonus threshold</text>
      <path d={path} fill="none" stroke="#0E5B57" strokeWidth="2.2" />
      {points.map((p) => (
        <circle key={p.mo} cx={xFor(p.mo)} cy={yFor(p.totalRaw)} r="4" fill={colorFor(p.totalRaw)} />
      ))}
      {monthRows.map((r) => (
        <text key={r.mo} x={xFor(r.mo)} y={H - 6} textAnchor="middle" fontSize="10" fill="#98a09d">{r.label}</text>
      ))}
    </svg>
  );
}

function StatCard({ label, value, valueColor, suffix }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #E7E2D8', borderRadius: '13px', padding: '18px 20px' }}>
      <div style={{ fontSize: '12px', fontWeight: 600, color: '#7b847f', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '8px' }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
        <span style={{ fontFamily: "'Space Grotesk'", fontSize: '32px', fontWeight: 600, color: valueColor }}>{value}</span>
        <span style={{ fontSize: '13px', color: '#98a09d' }}>{suffix}</span>
      </div>
    </div>
  );
}
