import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { downloadCsv } from "../lib/csv";
import { formatDuration, formatLocalPrecise } from "../lib/dates";
import { fetchCaseEvents } from "../lib/fetchEvents";
import {
  dash,
  eventLabel,
  metaNumber,
  metaString,
  monitorReach,
  monitorReachLabel,
  outcomeLabel,
  sessionFullReportRows,
  sessionPeople,
  stepLine,
  summarizeSessions,
} from "../lib/reporting";
import type { CaseEventRecord } from "../lib/types";

export function SessionReportPage() {
  const { sessionId: rawId } = useParams();
  const sessionId = rawId ? decodeURIComponent(rawId) : "";
  const [rows, setRows] = useState<CaseEventRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!sessionId) return;
    setError(null);
    const { rows: next, error: err } = await fetchCaseEvents({
      from: new Date(0),
      to: new Date(),
      sessionId,
    });
    if (err) {
      setError(err);
      setRows([]);
    } else {
      setRows(next);
    }
    setLoading(false);
  }, [sessionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const ordered = useMemo(
    () => [...rows].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at)),
    [rows],
  );
  const summary = useMemo(() => summarizeSessions(rows)[0] ?? null, [rows]);
  const facilitator = useMemo(() => sessionPeople(rows)[0] ?? null, [rows]);
  const showVitals = useMemo(
    () => ordered.some((row) => metaString(row, "kind") === "monitor"),
    [ordered],
  );

  function exportReport() {
    downloadCsv(`simbox-session-${sessionId}-report.csv`, sessionFullReportRows(rows));
  }

  if (!sessionId) {
    return (
      <div>
        <h1 className="font-serif text-3xl text-ink">Session report</h1>
        <p className="mt-2 text-sm text-ink-soft">No session ID in the URL.</p>
      </div>
    );
  }

  return (
    <div className="session-report mx-auto max-w-6xl">
      <div className="print:hidden">
        <Link
          to={`/sessions/${encodeURIComponent(sessionId)}`}
          className="text-sm text-teal-deep underline-offset-2 hover:underline"
        >
          ← Back to session
        </Link>
      </div>

      <header className="mt-4 border-b border-ink pb-5">
        <p className="text-[11px] font-medium tracking-[0.18em] text-teal uppercase">Full session report</p>
        <h1 className="font-serif mt-1 text-3xl text-ink">Session {sessionId}</h1>
        {summary ? (
          <p className="mt-3 max-w-3xl text-sm text-ink-soft">
            {summary.case_name}. {outcomeLabel(summary.outcome)}. {summary.event_count} recorded
            action{summary.event_count === 1 ? "" : "s"} from {formatLocalPrecise(summary.started_at)} to{" "}
            {formatLocalPrecise(summary.ended_at)}.
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            className="bg-ink px-3 py-1.5 text-sm text-card"
            onClick={exportReport}
            disabled={rows.length === 0}
          >
            Export full report
          </button>
          <button
            type="button"
            className="border border-line bg-card px-3 py-1.5 text-sm"
            onClick={() => window.print()}
            disabled={rows.length === 0}
          >
            Print or save as PDF
          </button>
        </div>
      </header>

      {error ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {loading ? <p className="mt-6 text-sm text-ink-soft">Loading report…</p> : null}

      {!loading && rows.length === 0 && !error ? (
        <p className="mt-6 text-sm text-ink-soft">No events for this session.</p>
      ) : null}

      {!loading && rows.length > 0 ? (
        <>
          <section className="mt-6 border border-line bg-card p-4">
            <h2 className="text-[11px] font-medium tracking-[0.14em] text-ink-soft uppercase">Facilitator</h2>
            {monitorReach(rows) ? (
              <p className="mt-3 text-sm text-ink">
                How far they got: <span className="font-medium">{monitorReachLabel(monitorReach(rows))}</span>
              </p>
            ) : null}
            {facilitator ? (
              <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {facilitator.name ? <Fact label="Name" value={facilitator.name} /> : null}
                <Fact label="Email" value={facilitator.email || "—"} />
                {facilitator.city ? <Fact label="City" value={facilitator.city} /> : null}
                {facilitator.region ? <Fact label="State" value={facilitator.region} /> : null}
                {facilitator.organization ? <Fact label="Hospital/Agency/Institution" value={facilitator.organization} /> : null}
                <Fact label="Participants" value={participantLabel(facilitator.participants)} />
                <Fact label="Registered" value={formatLocalPrecise(facilitator.at)} />
                <Fact label="Session code" value={sessionId} mono />
                <Fact label="Case" value={summary?.case_name ?? "—"} />
              </dl>
            ) : (
              <p className="mt-3 text-sm text-ink-soft">
                This session has no facilitator record. Interactive Monitor sessions record an email and
                participant count before the monitor opens.
              </p>
            )}
          </section>

          <section className="mt-8">
            <h2 className="font-serif text-2xl text-ink">What happened</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Every recorded action in order. For an interactive monitor session, each button is its own row, followed by the vitals at that moment.
            </p>
            <div className="mt-4 overflow-x-auto border border-line">
              <table className="w-full text-left text-sm">
                <thead className="bg-card text-[11px] tracking-[0.12em] text-ink-soft uppercase">
                  <tr>
                    <th className="px-3 py-2 font-medium">#</th>
                    <th className="px-3 py-2 font-medium">Time</th>
                    <th className="px-3 py-2 font-medium">Elapsed</th>
                    <th className="px-3 py-2 font-medium">Action</th>
                    <th className="px-3 py-2 font-medium">Detail</th>
                    {showVitals ? (
                      <>
                        <th className="px-3 py-2 font-medium">Rhythm</th>
                        <th className="px-3 py-2 font-medium">HR</th>
                        <th className="px-3 py-2 font-medium">SpO2</th>
                        <th className="px-3 py-2 font-medium">BP</th>
                        <th className="px-3 py-2 font-medium">RR</th>
                        <th className="px-3 py-2 font-medium">EtCO2</th>
                        <th className="px-3 py-2 font-medium">Temp</th>
                      </>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {ordered.map((row, index) => {
                    const sys = metaNumber(row, "sys");
                    const dia = metaNumber(row, "dia");
                    const temp = metaNumber(row, "tempF");
                    return (
                      <tr key={row.id} className="border-t border-line align-top">
                        <td className="px-3 py-2 font-mono text-xs">{index + 1}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{formatLocalPrecise(row.occurred_at)}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{formatDuration(row.elapsed_seconds)}</td>
                        <td className="px-3 py-2">{eventLabel(row.event_type, row)}</td>
                        <td className="px-3 py-2">{stepLine(row)}</td>
                        {showVitals ? (
                          <>
                            <td className="px-3 py-2">{dash(metaString(row, "rhythm"))}</td>
                            <td className="px-3 py-2">{num(metaNumber(row, "hr"))}</td>
                            <td className="px-3 py-2">{num(metaNumber(row, "spo2"))}</td>
                            <td className="px-3 py-2">{sys != null && dia != null ? `${sys}/${dia}` : "—"}</td>
                            <td className="px-3 py-2">{num(metaNumber(row, "rr"))}</td>
                            <td className="px-3 py-2">{num(metaNumber(row, "etco2"))}</td>
                            <td className="px-3 py-2">{temp != null ? `${temp}°F` : "—"}</td>
                          </>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function Fact({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] tracking-wide text-ink-soft uppercase">{label}</dt>
      <dd className={["mt-0.5", mono ? "font-mono text-xs break-all" : ""].join(" ")}>{value}</dd>
    </div>
  );
}

function participantLabel(count: number | null): string {
  if (count == null) return "—";
  if (count === 0) return "0 (I am just testing it out)";
  return String(count);
}

function num(value: number | null): string {
  return value == null ? "—" : String(value);
}
