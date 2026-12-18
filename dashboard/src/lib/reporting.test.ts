import { describe, expect, it } from "vitest";
import type { CaseEventRecord } from "./types";
import {
  cardiacMetricsFromEvents,
  durationBuckets,
  filterSessionsByMinDuration,
  funnelFromSessions,
  hourMix,
  kpisFromSessions,
  eventLabel,
  monitorReach,
  monitorReachCounts,
  monitorReachLabel,
  sessionFullReportRows,
  sessionLocalClock,
  sessionPeople,
  sessionTimeline,
  siteCohorts,
  stepLine,
  studyBrief,
  identifiedHospitals,
  summarizeSessions,
  timeOnStep,
  unionStepLabels,
  weekdayMix,
} from "./reporting";

function event(partial: Partial<CaseEventRecord> & Pick<CaseEventRecord, "id" | "event_type" | "occurred_at">): CaseEventRecord {
  return {
    created_at: partial.occurred_at,
    case_id: "case-1",
    session_id: "sess-1",
    event_key: `${partial.session_id ?? "sess-1"}:${partial.event_type}`,
    elapsed_seconds: 0,
    delivery_context: "github_direct",
    device_type: "desktop",
    app_version: "1.0.0",
    metadata: {},
    cases: { case_key: "SimBox_Asthma", display_name: "Asthma", active: true },
    ...partial,
  };
}

describe("summarizeSessions", () => {
  it("groups actions and prefers resolved locality", () => {
    const rows = [
      event({
        id: "1",
        event_type: "case_started",
        occurred_at: "2026-08-19T12:00:00.000Z",
        metadata: { environment: "production" },
      }),
      event({
        id: "2",
        event_type: "case_checkpoint",
        occurred_at: "2026-08-19T12:01:00.000Z",
        elapsed_seconds: 60,
        metadata: { step: 2, slideTitle: "Step 2", city: "Atlanta", region: "Georgia", postal: "30303", country: "United States" },
      }),
      event({
        id: "3",
        event_type: "case_completed",
        occurred_at: "2026-08-19T12:04:00.000Z",
        elapsed_seconds: 240,
        metadata: {
          step: 5,
          slideTitle: "Step 5",
          siteKey: "EMORY1",
          hospitalName: "Emory University Hospital",
          hospitalSource: "site_key",
          networkOrg: "Emory Healthcare",
        },
      }),
    ];
    const [session] = summarizeSessions(rows);
    expect(session.outcome).toBe("completed");
    expect(session.event_count).toBe(3);
    expect(session.checkpoint_count).toBe(1);
    expect(session.city).toBe("Atlanta");
    expect(session.county).toBe("");
    expect(session.postal).toBe("30303");
    expect(session.site).toBe("EMORY1");
    expect(session.hospital).toBe("Emory University Hospital");
    expect(session.hospitalSource).toBe("site_key");
    const hospitals = identifiedHospitals([session]);
    expect(hospitals).toEqual([
      expect.objectContaining({
        name: "Emory University Hospital",
        place: "Atlanta, Georgia",
        sessions: 1,
        completions: 1,
      }),
    ]);
    expect(session.elapsed_seconds).toBe(240);
    expect(unionStepLabels([session])).toEqual(["Step 2"]);
  });
});

describe("study insights", () => {
  it("builds a funnel, duration bins, and local time-of-day mix", () => {
    const rows = [
      event({
        id: "1",
        event_type: "case_started",
        occurred_at: "2026-08-17T14:00:00.000Z",
        metadata: { environment: "production" },
      }),
      event({
        id: "2",
        event_type: "case_checkpoint",
        occurred_at: "2026-08-17T14:01:00.000Z",
        elapsed_seconds: 60,
        metadata: { step: 2, slideTitle: "Step 2" },
      }),
      event({
        id: "3",
        event_type: "case_completed",
        occurred_at: "2026-08-17T14:08:00.000Z",
        elapsed_seconds: 480,
        session_id: "sess-1",
      }),
      event({
        id: "4",
        event_type: "case_started",
        occurred_at: "2026-08-18T02:00:00.000Z",
        session_id: "sess-2",
        metadata: { environment: "production" },
      }),
      event({
        id: "5",
        event_type: "case_exited",
        occurred_at: "2026-08-18T02:03:00.000Z",
        elapsed_seconds: 90,
        session_id: "sess-2",
      }),
    ];
    const sessions = summarizeSessions(rows);
    const funnel = funnelFromSessions(sessions);
    expect(funnel[0]?.n).toBe(2);
    expect(funnel.some((r) => r.label === "Completed" && r.n === 1)).toBe(true);
    expect(durationBuckets(sessions).find((r) => r.label === "5–10 min")?.n).toBe(1);
    expect(durationBuckets(sessions, "completed").find((r) => r.label === "5–10 min")?.n).toBe(1);
    expect(durationBuckets(sessions, "exited").find((r) => r.label === "Under 2 min")?.n).toBe(1);
    expect(weekdayMix(sessions).reduce((n, r) => n + r.n, 0)).toBe(2);
    expect(hourMix(sessions).reduce((n, r) => n + r.n, 0)).toBe(2);
    const dwell = timeOnStep(sessions);
    expect(dwell.some((r) => r.reached >= 1)).toBe(true);
    expect(siteCohorts(sessions)[0]?.starts).toBeGreaterThan(0);
    expect(studyBrief({
      rangeLabel: "19 Aug 2026 – 19 Aug 2026",
      sessions,
      rawCount: sessions.length,
      minSessionSeconds: 0,
      truncated: false,
      fetched: 5,
      total: 5,
    })).toMatch(/session/);
  });
});

describe("session duration filter", () => {
  it("filters sessions below a minimum wall-clock length", () => {
    const rows = [
      event({
        id: "1",
        event_type: "case_started",
        occurred_at: "2026-08-19T12:00:00.000Z",
        session_id: "short",
        metadata: { environment: "production" },
      }),
      event({
        id: "2",
        event_type: "case_exited",
        occurred_at: "2026-08-19T12:01:00.000Z",
        elapsed_seconds: 60,
        session_id: "short",
      }),
      event({
        id: "3",
        event_type: "case_started",
        occurred_at: "2026-08-19T13:00:00.000Z",
        session_id: "long",
        metadata: { environment: "production" },
      }),
      event({
        id: "4",
        event_type: "case_completed",
        occurred_at: "2026-08-19T13:10:00.000Z",
        elapsed_seconds: 600,
        session_id: "long",
      }),
    ];
    const sessions = summarizeSessions(rows);
    const filtered = filterSessionsByMinDuration(sessions, 300);
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.session_id).toBe("long");
    expect(kpisFromSessions(filtered).completions).toBe(1);
  });
});

describe("sessionLocalClock and funnel depth", () => {
  it("uses the session timezone, not the browser, for weekday and hour", () => {
    // 2026-08-19 04:00 UTC → evening previous day in US Pacific, morning in US Eastern
    const pacific = sessionLocalClock("2026-08-19T04:00:00.000Z", "America/Los_Angeles");
    const eastern = sessionLocalClock("2026-08-19T04:00:00.000Z", "America/New_York");
    expect(pacific.source).toBe("session");
    expect(eastern.source).toBe("session");
    expect(pacific.hour).toBe(21);
    expect(eastern.hour).toBe(0);
    expect(pacific.weekday).toBe(2); // Tuesday
    expect(eastern.weekday).toBe(3); // Wednesday
  });

  it("limits the progression funnel to cases at or below a step depth", () => {
    const rows = [
      event({
        id: "a1",
        event_type: "case_started",
        occurred_at: "2026-08-19T12:00:00.000Z",
        session_id: "short",
        case_id: "case-short",
        cases: { case_key: "SimBox_Short", display_name: "Short", active: true },
        metadata: { environment: "production" },
      }),
      event({
        id: "a2",
        event_type: "case_checkpoint",
        occurred_at: "2026-08-19T12:01:00.000Z",
        session_id: "short",
        case_id: "case-short",
        cases: { case_key: "SimBox_Short", display_name: "Short", active: true },
        elapsed_seconds: 60,
        metadata: { step: 2, slideTitle: "Step 2" },
      }),
      event({
        id: "a3",
        event_type: "case_checkpoint",
        occurred_at: "2026-08-19T12:02:00.000Z",
        session_id: "short",
        case_id: "case-short",
        cases: { case_key: "SimBox_Short", display_name: "Short", active: true },
        elapsed_seconds: 120,
        metadata: { step: 3, slideTitle: "Step 3" },
      }),
      event({
        id: "a4",
        event_type: "case_completed",
        occurred_at: "2026-08-19T12:03:00.000Z",
        session_id: "short",
        case_id: "case-short",
        cases: { case_key: "SimBox_Short", display_name: "Short", active: true },
        elapsed_seconds: 180,
        metadata: { step: 3 },
      }),
      event({
        id: "b1",
        event_type: "case_started",
        occurred_at: "2026-08-19T13:00:00.000Z",
        session_id: "long",
        case_id: "case-long",
        cases: { case_key: "SimBox_Long", display_name: "Long", active: true },
        metadata: { environment: "production" },
      }),
      event({
        id: "b2",
        event_type: "case_checkpoint",
        occurred_at: "2026-08-19T13:01:00.000Z",
        session_id: "long",
        case_id: "case-long",
        cases: { case_key: "SimBox_Long", display_name: "Long", active: true },
        elapsed_seconds: 60,
        metadata: { step: 6, slideTitle: "Step 6" },
      }),
    ];
    const sessions = summarizeSessions(rows);
    const all = funnelFromSessions(sessions);
    expect(all.some((r) => r.label === "Step 6")).toBe(true);
    const shortOnly = funnelFromSessions(sessions, 3);
    expect(shortOnly[0]?.n).toBe(1);
    expect(shortOnly.some((r) => r.label === "Step 6")).toBe(false);
    expect(shortOnly.some((r) => r.label === "Completed" && r.n === 1)).toBe(true);
  });
});

describe("sessionTimeline", () => {
  it("orders actions and records deltas in seconds", () => {
    const steps = sessionTimeline([
      event({ id: "b", event_type: "case_completed", occurred_at: "2026-08-19T12:00:10.000Z" }),
      event({ id: "a", event_type: "case_started", occurred_at: "2026-08-19T12:00:00.000Z" }),
    ]);
    expect(steps.map((s) => s.event.event_type)).toEqual(["case_started", "case_completed"]);
    expect(steps[1].deltaSec).toBe(10);
  });
});

describe("cardiacMetricsFromEvents", () => {
  it("extracts timed actions and compression summary", () => {
    const rows = [
      event({
        id: "1",
        event_type: "case_checkpoint",
        occurred_at: "2026-08-21T18:31:50.000Z",
        metadata: { kind: "action", action: "epinephrine", label: "Epinephrine administered", stage: 2, clock: "0:53" },
      }),
      event({
        id: "2",
        event_type: "case_checkpoint",
        occurred_at: "2026-08-21T18:32:00.000Z",
        metadata: { kind: "compression", action: "compression_summary", pauseCount: 4, pauseTotalSec: 19, pauseAvgSec: 5 },
      }),
    ];
    const metrics = cardiacMetricsFromEvents(rows);
    expect(metrics.actions).toHaveLength(1);
    expect(metrics.actions[0]?.label).toBe("Epinephrine administered");
    expect(metrics.compression?.pauseCount).toBe(4);
    expect(stepLine(rows[0]!)).toContain("Epinephrine");
    expect(stepLine(rows[1]!)).toContain("4 pauses");
  });
});

describe("sessionPeople", () => {
  it("ties a monitor room code to the people who registered", () => {
    const rows = [
      event({
        id: "r1",
        session_id: "L58SLS",
        event_type: "case_checkpoint",
        occurred_at: "2026-12-15T15:00:00.000Z",
        metadata: {
          kind: "roster",
          personName: "Ada Facilitator",
          personEmail: "ada@hospital.org",
          personRole: "facilitator",
          personCity: "Boston",
          personRegion: "MA",
          personOrganization: "Boston Children's",
          participantCount: 6,
        },
      }),
      event({
        id: "r2",
        session_id: "L58SLS",
        event_type: "case_checkpoint",
        occurred_at: "2026-12-15T15:01:00.000Z",
        metadata: {
          kind: "monitor",
          action: "simulation_started",
          rhythm: "sinus",
          hr: 135,
        },
      }),
    ];
    const people = sessionPeople(rows);
    expect(people).toHaveLength(1);
    expect(people[0]?.organization).toBe("Boston Children's");
    expect(people[0]?.participants).toBe(6);
    expect(eventLabel("case_checkpoint", rows[0]!)).toBe("Person registered");
    expect(eventLabel("case_checkpoint", rows[1]!)).toBe("Simulation started");
    const pressed = event({
      id: "r3",
      session_id: "L58SLS",
      event_type: "case_checkpoint",
      occurred_at: "2026-12-15T15:02:00.000Z",
      metadata: { kind: "monitor", action: "control", control: "hr", direction: "up", hr: 136, rhythm: "sinus" },
    });
    expect(eventLabel("case_checkpoint", pressed)).toBe("Raised HR");
    expect(stepLine(pressed)).toContain("HR 136");
    expect(stepLine(rows[1]!)).toContain("HR 135");
    const report = sessionFullReportRows(rows);
    expect(report).toHaveLength(2);
    expect(report[1]?.facilitator_email).toBe("ada@hospital.org");
    expect(report[1]?.organization).toBe("Boston Children's");
    expect(report[1]?.participant_count).toBe(6);
    expect(report[1]?.hr).toBe(135);
    expect(report[1]?.session_id).toBe("L58SLS");
    expect(report[1]?.how_far).toBe("Used the interactive monitor");
    expect(monitorReach(rows)).toBe("used");
  });
});

describe("monitorReach", () => {
  function reach(id: string, action: string, session = "ROOM01") {
    return event({
      id,
      session_id: session,
      event_type: "case_checkpoint",
      occurred_at: `2026-12-15T16:0${id.length}:00.000Z`,
      metadata: { kind: "reach", action },
    });
  }

  it("keeps the furthest point and counts each session once", () => {
    const details = [reach("1", "facilitator_details", "ONLYFORM")];
    const main = [
      reach("2", "facilitator_details", "MAINONLY"),
      reach("3", "main_screen", "MAINONLY"),
    ];
    const used = [
      reach("4", "main_screen", "USEDONE"),
      event({
        id: "5",
        session_id: "USEDONE",
        event_type: "case_checkpoint",
        occurred_at: "2026-12-15T16:05:00.000Z",
        metadata: { kind: "monitor", action: "opened", deviceRole: "controller" },
      }),
    ];
    expect(monitorReach(details)).toBe("facilitator_details");
    expect(monitorReach(main)).toBe("main_screen");
    expect(monitorReach(used)).toBe("used");
    expect(monitorReachLabel(monitorReach(details))).toBe("Facilitator details only");
    const counts = monitorReachCounts([
      ...summarizeSessions(details),
      ...summarizeSessions(main),
      ...summarizeSessions(used),
    ]);
    expect(counts.map((row) => [row.label, row.n])).toEqual([
      ["Facilitator details only", 1],
      ["Main screen only", 1],
      ["Used the interactive monitor", 1],
    ]);
  });
});
