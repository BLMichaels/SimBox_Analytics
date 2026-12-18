import { formatDuration, formatLocal } from "./dates";
import type { CaseEventRecord, DashboardMetrics } from "./types";

export function metaString(row: CaseEventRecord, key: string): string {
  const v = row.metadata?.[key];
  return typeof v === "string" && v.trim() ? v.trim() : "";
}

export function metaNumber(row: CaseEventRecord, key: string): number | null {
  const v = row.metadata?.[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function controlName(key: string): string {
  const names: Record<string, string> = {
    hr: "HR",
    spo2: "SpO2",
    sys: "systolic pressure",
    dia: "diastolic pressure",
    rr: "respiratory rate",
    etco2: "EtCO2",
    temp: "temperature",
    rhythm: "rhythm",
    alarmMode: "alarm mode",
    alarmLevel: "alarm level",
    alarmText: "alarm text",
    transition: "transition time",
    sweep: "sweep speed",
    "show.pleth": "pleth display",
    "show.co2": "CO2 display",
    "show.nibp": "NIBP display",
    "show.rr": "respiratory rate display",
    "show.temp": "temperature display",
  };
  return names[key] || key.replace(/\./g, " ");
}

export function monitorActionLabel(row: CaseEventRecord): string {
  const action = metaString(row, "action");
  const control = metaString(row, "control");
  if (action === "control") {
    const name = controlName(control);
    const dir = metaString(row, "direction");
    if (dir === "up") return `Raised ${name}`;
    if (dir === "down") return `Lowered ${name}`;
    return name ? `Changed ${name}` : "Changed a control";
  }
  if (action === "step") {
    const act = metaString(row, "stepAct");
    if (act === "go") return "Went to step";
    if (act === "save") return "Saved a step";
    if (act === "update") return "Updated a step";
    if (act === "del") return "Deleted a step";
    if (act === "up") return "Moved a step up";
    if (act === "down") return "Moved a step down";
    return "Case step";
  }
  if ((action === "vitals" || action === "standby") && control) return `Set ${controlName(control)}`;
  if (action === "simulation_started") return "Simulation started";
  if (action === "vitals") return "Monitor updated";
  if (action === "standby") return "Monitor on standby";
  if (action === "preset") return "Preset chosen";
  if (action === "rhythm") return "Rhythm changed";
  if (action === "nibp") return "NIBP cycled";
  if (action === "silence") return "Alarms silenced";
  if (action === "alarm") return "Alarm changed";
  if (action === "apply") return "Applied changes";
  if (action === "live") return metaNumber(row, "liveOn") === 0 ? "Turned live updates off" : "Turned live updates on";
  if (action === "opened") return "Screen opened";
  if (action === "exited") return "Left the monitor";
  return "Monitor action";
}

export function eventLabel(type: string, row?: CaseEventRecord): string {
  if (row && (type === "case_checkpoint" || type === "case_started" || type === "case_exited")) {
    const kind = metaString(row, "kind");
    if (kind === "action") return "Clinical action";
    if (kind === "compression") return "Compressions";
    if (kind === "roster") return "Person registered";
    if (kind === "reach") {
      const action = metaString(row, "action");
      if (action === "facilitator_details") return "Facilitator details";
      if (action === "main_screen") return "Main screen";
      if (action === "used") return "Used the monitor";
      return "Reached a screen";
    }
    if (kind === "monitor") return monitorActionLabel(row);
  }
  switch (type) {
    case "case_started":
      return "Started";
    case "case_checkpoint":
      return "Step reached";
    case "case_completed":
      return "Completed";
    case "case_exited":
      return "Exited";
    default:
      return type.replace("case_", "");
  }
}

export function accessLabel(value: string | null | undefined): string {
  if (value === "wix_embedded") return "Wix embed";
  if (value === "github_direct") return "GitHub Pages";
  return value || "Unknown";
}

export type Locality = {
  city: string;
  region: string;
  county: string;
  postal: string;
  country: string;
  timezone: string;
  siteKey: string;
  hospitalName: string;
  hospitalSource: string;
  hospitalFacilityId: string;
  hospitalConfidence: string;
  networkOrg: string;
  latitude: number | null;
  longitude: number | null;
};

export function localityOf(row: CaseEventRecord): Locality {
  return {
    city: metaString(row, "city"),
    region: metaString(row, "region"),
    county: metaString(row, "county"),
    postal: metaString(row, "postal"),
    country: metaString(row, "country"),
    timezone: metaString(row, "timezone"),
    siteKey: metaString(row, "siteKey"),
    hospitalName: metaString(row, "hospitalName"),
    hospitalSource: metaString(row, "hospitalSource"),
    hospitalFacilityId: metaString(row, "hospitalFacilityId"),
    hospitalConfidence: metaString(row, "hospitalConfidence"),
    networkOrg: metaString(row, "networkOrg"),
    latitude: metaNumber(row, "latitude"),
    longitude: metaNumber(row, "longitude"),
  };
}

export function locationLine(row: CaseEventRecord): string {
  const loc = localityOf(row);
  const parts = [loc.city, loc.region, loc.postal, loc.country].filter(Boolean);
  return parts.length ? parts.join(", ") : "Not resolved";
}

export function dash(value: string): string {
  return value.trim() ? value : "—";
}

export function siteLine(row: CaseEventRecord): string {
  return metaString(row, "siteKey") || "Not provided";
}

export function hospitalLine(row: CaseEventRecord): string {
  return metaString(row, "hospitalName") || "Not identified";
}

export function hospitalSourceLabel(source: string): string {
  if (source === "site_key") return "Site code registry";
  if (source === "network_org") return "Hospital network (IP org)";
  if (source === "zip") return "PECC directory (unique ZIP)";
  if (source === "unique_city") return "PECC directory (only hospital in city)";
  if (source === "network_system") return "Hospital system (several campuses)";
  if (source === "keyword") return "Network name only";
  return source ? source : "—";
}

export function hospitalConfidenceLabel(confidence: string): string {
  if (confidence === "high") return "High";
  if (confidence === "medium") return "Medium";
  if (confidence === "low") return "Low";
  return confidence ? confidence : "—";
}

export function organizationLine(row: CaseEventRecord): string {
  return metaString(row, "personOrganization") || metaString(row, "personHospital");
}

export type SessionPerson = {
  name: string;
  email: string;
  role: string;
  city: string;
  region: string;
  hospital: string;
  organization: string;
  participants: number | null;
  at: string;
};

export function sessionPeople(events: CaseEventRecord[]): SessionPerson[] {
  const seen = new Set<string>();
  const out: SessionPerson[] = [];
  const ordered = [...events].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
  for (const row of ordered) {
    if (metaString(row, "kind") !== "roster") continue;
    const email = metaString(row, "personEmail").toLowerCase();
    const name = metaString(row, "personName");
    const key = `${email}|${metaString(row, "personRole")}` || `${name}|${row.occurred_at}`;
    if (!email && !name) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      name,
      email,
      role: metaString(row, "personRole"),
      city: metaString(row, "personCity"),
      region: metaString(row, "personRegion"),
      hospital: metaString(row, "personOrganization") || metaString(row, "personHospital"),
      organization: organizationLine(row),
      participants: metaNumber(row, "participantCount"),
      at: row.occurred_at,
    });
  }
  return out;
}

export type MonitorReach = "facilitator_details" | "main_screen" | "used";

const MONITOR_USE_ACTIONS = new Set([
  "opened",
  "simulation_started",
  "vitals",
  "standby",
  "preset",
  "rhythm",
  "step",
  "nibp",
  "silence",
  "control",
  "alarm",
  "apply",
  "live",
  "used",
]);

/** Furthest point a facilitator reached. Later stages replace earlier ones. */
export function monitorReach(events: CaseEventRecord[]): MonitorReach | null {
  let details = false;
  let main = false;
  let used = false;
  for (const row of events) {
    const kind = metaString(row, "kind");
    const action = metaString(row, "action");
    if (kind === "reach" && action === "facilitator_details") details = true;
    if (kind === "reach" && action === "main_screen") main = true;
    if (kind === "roster") main = true;
    if (kind === "reach" && action === "used") used = true;
    if (kind === "monitor" && MONITOR_USE_ACTIONS.has(action)) used = true;
    if (row.event_type === "case_started" && kind === "monitor") used = true;
  }
  if (used) return "used";
  if (main) return "main_screen";
  if (details) return "facilitator_details";
  return null;
}

export function monitorReachLabel(stage: MonitorReach | null): string {
  if (stage === "facilitator_details") return "Facilitator details only";
  if (stage === "main_screen") return "Main screen only";
  if (stage === "used") return "Used the interactive monitor";
  return "—";
}

export function monitorReachCounts(sessions: SessionSummary[]): CountRow[] {
  const order: MonitorReach[] = ["facilitator_details", "main_screen", "used"];
  const counts = order.map((stage) => ({
    label: monitorReachLabel(stage),
    n: sessions.filter((session) => monitorReach(session.events) === stage).length,
  }));
  const total = counts.reduce((sum, row) => sum + row.n, 0) || 1;
  return counts.map((row) => ({ ...row, pct: row.n / total }));
}

export function stepLine(row: CaseEventRecord): string {
  const kind = metaString(row, "kind");
  if (kind === "reach") {
    const action = metaString(row, "action");
    if (action === "facilitator_details") return "Opened the facilitator details and did not continue";
    if (action === "main_screen") return "Reached the main screen";
    if (action === "used") return "Used the interactive monitor";
    return "Reached a screen";
  }
  if (kind === "roster") {
    const who = metaString(row, "personName") || metaString(row, "personEmail") || "Person";
    const organization = organizationLine(row);
    const count = metaNumber(row, "participantCount");
    const bits = [who];
    if (organization) bits.push(organization);
    if (count != null) bits.push(`${count} participant${count === 1 ? "" : "s"}`);
    return bits.join(" · ");
  }
  if (kind === "monitor") {
    const action = metaString(row, "action");
    const bits = [monitorActionLabel(row)];
    const preset = metaString(row, "preset");
    const rhythm = metaString(row, "rhythm");
    const stepName = metaString(row, "stepName");
    const choice = metaString(row, "choice");
    if (preset) bits.push(preset);
    if (rhythm && action !== "control") bits.push(rhythm);
    if (choice) bits.push(choice);
    if (action === "vitals" || action === "simulation_started" || action === "standby" || action === "control" || action === "apply" || action === "rhythm" || action === "preset" || action === "nibp" || action === "alarm") {
      const hr = metaNumber(row, "hr");
      const spo2 = metaNumber(row, "spo2");
      const sys = metaNumber(row, "sys");
      const dia = metaNumber(row, "dia");
      const rr = metaNumber(row, "rr");
      const etco2 = metaNumber(row, "etco2");
      const temp = metaNumber(row, "tempF");
      if (hr != null) bits.push(`HR ${hr}`);
      if (spo2 != null) bits.push(`SpO2 ${spo2}`);
      if (sys != null && dia != null) bits.push(`BP ${sys}/${dia}`);
      if (rr != null) bits.push(`RR ${rr}`);
      if (etco2 != null) bits.push(`EtCO2 ${etco2}`);
      if (temp != null) bits.push(`${temp}°F`);
    }
    if (stepName) bits.push(stepName);
    const who = metaString(row, "personEmail");
    if (who) bits.push(who);
    return bits.join(" · ");
  }
  if (kind === "action") {
    const label = metaString(row, "label") || metaString(row, "action") || "Action";
    const clock = metaString(row, "clock");
    const stage = metaNumber(row, "stage");
    const bits = [label];
    if (stage != null && stage > 0) bits.push(`Stage ${stage}`);
    if (clock) bits.push(clock);
    return bits.join(" · ");
  }
  if (kind === "compression") {
    const count = metaNumber(row, "pauseCount");
    const total = metaNumber(row, "pauseTotalSec");
    const avg = metaNumber(row, "pauseAvgSec");
    const parts = ["Compression interruptions"];
    if (count != null) parts.push(`${count} pause${count === 1 ? "" : "s"}`);
    if (total != null) parts.push(`${formatDuration(total)} off`);
    if (avg != null) parts.push(`avg ${formatDuration(avg)}`);
    return parts.join(" · ");
  }
  const title = metaString(row, "slideTitle") || metaString(row, "lastSlide");
  const step = metaNumber(row, "step") ?? metaNumber(row, "lastStep");
  if (title && step != null) return `${title}`;
  if (title) return title;
  if (step != null) return `Step ${step}`;
  return "—";
}

export type CardiacAction = {
  action: string;
  label: string;
  stage: number | null;
  clock: string;
  occurred_at: string;
};

export type CardiacCompressionSummary = {
  pauseCount: number;
  pauseTotalSec: number;
  pauseAvgSec: number;
  occurred_at: string;
};

export function cardiacMetricsFromEvents(events: CaseEventRecord[]): {
  actions: CardiacAction[];
  compression: CardiacCompressionSummary | null;
} {
  const actions: CardiacAction[] = [];
  let compression: CardiacCompressionSummary | null = null;
  const ordered = [...events].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
  for (const e of ordered) {
    if (e.event_type !== "case_checkpoint") continue;
    const kind = metaString(e, "kind");
    if (kind === "action") {
      actions.push({
        action: metaString(e, "action"),
        label: metaString(e, "label") || metaString(e, "action") || "Action",
        stage: metaNumber(e, "stage"),
        clock: metaString(e, "clock"),
        occurred_at: e.occurred_at,
      });
    } else if (kind === "compression") {
      compression = {
        pauseCount: metaNumber(e, "pauseCount") ?? 0,
        pauseTotalSec: metaNumber(e, "pauseTotalSec") ?? 0,
        pauseAvgSec: metaNumber(e, "pauseAvgSec") ?? 0,
        occurred_at: e.occurred_at,
      };
    }
  }
  return { actions, compression };
}

export type SessionSummary = {
  session_id: string;
  case_name: string;
  case_key: string;
  started_at: string;
  ended_at: string;
  outcome: "completed" | "exited" | "in_progress";
  event_count: number;
  checkpoint_count: number;
  elapsed_seconds: number | null;
  last_step: string;
  location: string;
  city: string;
  region: string;
  county: string;
  postal: string;
  country: string;
  timezone: string;
  site: string;
  hospital: string;
  hospitalSource: string;
  hospitalFacilityId: string;
  hospitalConfidence: string;
  networkOrg: string;
  access: string;
  device: string;
  environment: string;
  app_version: string;
  latitude: number | null;
  longitude: number | null;
  events: CaseEventRecord[];
};

export type CountRow = { label: string; n: number; pct: number };

export function tally(
  items: SessionSummary[],
  keyFn: (s: SessionSummary) => string,
  emptyLabel = "Not resolved",
): CountRow[] {
  const map = new Map<string, number>();
  for (const item of items) {
    const raw = keyFn(item).trim();
    const key = raw || emptyLabel;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  const total = items.length || 1;
  return [...map.entries()]
    .map(([label, n]) => ({ label, n, pct: n / total }))
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
}

export type TimelineStep = {
  index: number;
  event: CaseEventRecord;
  deltaSec: number;
};

export function sessionTimeline(events: CaseEventRecord[]): TimelineStep[] {
  const ordered = [...events].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
  return ordered.map((event, index) => {
    const prev = ordered[index - 1];
    const deltaMs = prev ? Date.parse(event.occurred_at) - Date.parse(prev.occurred_at) : 0;
    return {
      index,
      event,
      deltaSec: Number.isFinite(deltaMs) ? Math.max(0, Math.round(deltaMs / 1000)) : 0,
    };
  });
}

export function summarizeSessions(rows: CaseEventRecord[]): SessionSummary[] {
  const groups = new Map<string, CaseEventRecord[]>();
  for (const row of rows) {
    const list = groups.get(row.session_id) ?? [];
    list.push(row);
    groups.set(row.session_id, list);
  }
  const out: SessionSummary[] = [];
  for (const [session_id, events] of groups) {
    const ordered = [...events].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
    const first = ordered[0];
    const last = ordered[ordered.length - 1];
    if (!first || !last) continue;
    const completed = ordered.some((e) => e.event_type === "case_completed");
    const exited = ordered.some((e) => e.event_type === "case_exited");
    const locSource = [...ordered].reverse().find((e) => locationLine(e) !== "Not resolved") ?? last;
    const siteSource = [...ordered].reverse().find((e) => metaString(e, "siteKey")) ?? last;
    const hospitalSource =
      [...ordered].reverse().find((e) => metaString(e, "hospitalName")) ?? last;
    const coordSource =
      [...ordered].reverse().find((e) => localityOf(e).latitude != null && localityOf(e).longitude != null) ??
      locSource;
    const loc = localityOf(locSource);
    const hospitalLoc = localityOf(hospitalSource);
    const coords = localityOf(coordSource);
    const completedEvent = [...ordered].reverse().find((e) => e.event_type === "case_completed");
    const elapsed =
      completedEvent?.elapsed_seconds ??
      last.elapsed_seconds ??
      null;
    out.push({
      session_id,
      case_name: first.cases?.display_name ?? last.cases?.display_name ?? "—",
      case_key: first.cases?.case_key ?? last.cases?.case_key ?? "",
      started_at: first.occurred_at,
      ended_at: last.occurred_at,
      outcome: completed ? "completed" : exited ? "exited" : "in_progress",
      event_count: ordered.length,
      checkpoint_count: ordered.filter((e) => e.event_type === "case_checkpoint").length,
      elapsed_seconds: elapsed,
      last_step: stepLine(last),
      location: locationLine(locSource),
      city: loc.city,
      region: loc.region,
      county: loc.county,
      postal: loc.postal,
      country: loc.country,
      timezone: loc.timezone,
      site: siteLine(siteSource),
      hospital: hospitalLine(hospitalSource),
      hospitalSource: hospitalLoc.hospitalSource,
      hospitalFacilityId: hospitalLoc.hospitalFacilityId,
      hospitalConfidence: hospitalLoc.hospitalConfidence,
      networkOrg: hospitalLoc.networkOrg || loc.networkOrg,
      access: accessLabel(first.delivery_context),
      device: first.device_type ?? "unknown",
      environment: metaString(first, "environment") || "production",
      app_version: first.app_version || last.app_version || "",
      latitude: coords.latitude,
      longitude: coords.longitude,
      events: ordered,
    });
  }
  return out.sort((a, b) => b.started_at.localeCompare(a.started_at));
}

export function outcomeLabel(outcome: SessionSummary["outcome"]): string {
  if (outcome === "completed") return "Completed";
  if (outcome === "exited") return "Exited before complete";
  return "In progress";
}

export function firstEvent(
  events: CaseEventRecord[],
  type: CaseEventRecord["event_type"],
): CaseEventRecord | undefined {
  return events.find((e) => e.event_type === type);
}

export function eventStamp(events: CaseEventRecord[], type: CaseEventRecord["event_type"]): string {
  const hit = firstEvent(events, type);
  return hit ? formatLocal(hit.occurred_at) : "";
}

export function stepStamp(events: CaseEventRecord[], label: string): string {
  const hit = events.find((e) => stepLine(e) === label);
  return hit ? formatLocal(hit.occurred_at) : "";
}

export function progressionLine(session: SessionSummary): string {
  return session.events
    .map((e) => (e.event_type === "case_checkpoint" ? stepLine(e) : eventLabel(e.event_type)))
    .filter((label) => label && label !== "—")
    .join(" → ");
}

function stepSortKey(label: string): [number, string] {
  const match = /(\d+)/.exec(label);
  const n = match ? Number(match[1]) : Number.POSITIVE_INFINITY;
  return [Number.isFinite(n) ? n : Number.POSITIVE_INFINITY, label];
}

export function unionStepLabels(sessions: SessionSummary[]): string[] {
  const seen = new Set<string>();
  for (const session of sessions) {
    for (const event of session.events) {
      if (event.event_type !== "case_checkpoint" && event.event_type !== "case_started") continue;
      const label = stepLine(event);
      if (label && label !== "—") seen.add(label);
    }
  }
  return [...seen].sort((a, b) => {
    const [an, as] = stepSortKey(a);
    const [bn, bs] = stepSortKey(b);
    if (an !== bn) return an - bn;
    return as.localeCompare(bs);
  });
}

export function sessionWideCsvRow(
  s: SessionSummary,
  stepLabels: string[],
): Record<string, string | number | null> {
  const row: Record<string, string | number | null> = {
    ...sessionCsvRow(s),
    progression: progressionLine(s),
    started_event: eventStamp(s.events, "case_started"),
    completed_event: eventStamp(s.events, "case_completed"),
    exited_event: eventStamp(s.events, "case_exited"),
  };
  for (const label of stepLabels) {
    row[label] = stepStamp(s.events, label);
  }
  return row;
}

export function sessionCsvRow(s: SessionSummary): Record<string, string | number | null> {
  const facilitator = sessionPeople(s.events)[0];
  return {
    session_id: s.session_id,
    facilitator_name: facilitator?.name ?? "",
    facilitator_email: facilitator?.email ?? "",
    facilitator_city: facilitator?.city ?? "",
    facilitator_state: facilitator?.region ?? "",
    organization: facilitator?.organization ?? "",
    participant_count: facilitator?.participants ?? "",
    how_far: monitorReach(s.events) ? monitorReachLabel(monitorReach(s.events)) : "",
    case_name: s.case_name,
    case_key: s.case_key,
    started_local: formatLocal(s.started_at),
    started_utc: s.started_at,
    ended_utc: s.ended_at,
    outcome: s.outcome,
    event_count: s.event_count,
    checkpoint_count: s.checkpoint_count,
    elapsed_seconds: s.elapsed_seconds,
    last_step: s.last_step,
    location: s.location,
    city: s.city,
    region: s.region,
    postal: s.postal,
    country: s.country,
    timezone: s.timezone,
    latitude: s.latitude,
    longitude: s.longitude,
    site_code: s.site === "Not provided" ? "" : s.site,
    hospital: s.hospital === "Not identified" ? "" : s.hospital,
    hospital_source: s.hospitalSource || "",
    hospital_facility_id: s.hospitalFacilityId || "",
    hospital_confidence: s.hospitalConfidence || "",
    network_org: s.networkOrg || "",
    access: s.access,
    device: s.device,
    environment: s.environment,
    app_version: s.app_version,
  };
}

export function eventCsvRow(
  r: CaseEventRecord,
  extra?: { sequence?: number; seconds_since_previous?: number },
): Record<string, string | number | null> {
  return {
    sequence: extra?.sequence ?? "",
    local_timestamp: formatLocal(r.occurred_at),
    utc_timestamp: r.occurred_at,
    case_name: r.cases?.display_name ?? "",
    case_key: r.cases?.case_key ?? "",
    event: r.event_type,
    session_id: r.session_id,
    elapsed_seconds: r.elapsed_seconds,
    seconds_since_previous: extra?.seconds_since_previous ?? "",
    step: stepLine(r),
    slide_id: metaString(r, "slideId"),
    access: accessLabel(r.delivery_context),
    device: r.device_type,
    city: metaString(r, "city"),
    region: metaString(r, "region"),
    country: metaString(r, "country"),
    postal: metaString(r, "postal"),
    timezone: metaString(r, "timezone"),
    site_code: metaString(r, "siteKey"),
    hospital: metaString(r, "hospitalName"),
    hospital_source: metaString(r, "hospitalSource"),
    hospital_facility_id: metaString(r, "hospitalFacilityId"),
    hospital_confidence: metaString(r, "hospitalConfidence"),
    network_org: metaString(r, "networkOrg"),
    environment: metaString(r, "environment") || "production",
    facilitator_name: metaString(r, "personName"),
    facilitator_email: metaString(r, "personEmail"),
    facilitator_city: metaString(r, "personCity"),
    facilitator_state: metaString(r, "personRegion"),
    organization: organizationLine(r),
    participant_count: metaNumber(r, "participantCount"),
    rhythm: metaString(r, "rhythm"),
    hr: metaNumber(r, "hr"),
    spo2: metaNumber(r, "spo2"),
    systolic: metaNumber(r, "sys"),
    diastolic: metaNumber(r, "dia"),
    rr: metaNumber(r, "rr"),
    etco2: metaNumber(r, "etco2"),
    temp_f: metaNumber(r, "tempF"),
    preset: metaString(r, "preset"),
    step_name: metaString(r, "stepName"),
    alarm: metaString(r, "alarm"),
    device_role: metaString(r, "deviceRole"),
  };
}

/** One row per recorded action, with the facilitator repeated so the file stands alone. */
export function sessionFullReportRows(events: CaseEventRecord[]): Record<string, string | number | null>[] {
  const ordered = [...events].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
  const facilitator = sessionPeople(ordered)[0];
  return ordered.map((row, index) => ({
    session_id: row.session_id,
    case_name: row.cases?.display_name ?? "",
    case_key: row.cases?.case_key ?? "",
    facilitator_name: facilitator?.name ?? "",
    facilitator_email: facilitator?.email ?? "",
    facilitator_city: facilitator?.city ?? "",
    facilitator_state: facilitator?.region ?? "",
    organization: facilitator?.organization ?? "",
    participant_count: facilitator?.participants ?? "",
    how_far: monitorReach(ordered) ? monitorReachLabel(monitorReach(ordered)) : "",
    sequence: index + 1,
    local_time: formatLocal(row.occurred_at),
    utc_time: row.occurred_at,
    elapsed_seconds: row.elapsed_seconds,
    action: eventLabel(row.event_type, row),
    detail: stepLine(row),
    rhythm: metaString(row, "rhythm"),
    hr: metaNumber(row, "hr"),
    spo2: metaNumber(row, "spo2"),
    systolic: metaNumber(row, "sys"),
    diastolic: metaNumber(row, "dia"),
    rr: metaNumber(row, "rr"),
    etco2: metaNumber(row, "etco2"),
    temp_f: metaNumber(row, "tempF"),
    preset: metaString(row, "preset"),
    step_name: metaString(row, "stepName"),
    alarm: metaString(row, "alarm"),
    device_role: metaString(row, "deviceRole") || row.device_type || "",
    access: accessLabel(row.delivery_context),
  }));
}

export type DurationMode = "all" | "completed" | "exited";

export function durationBuckets(
  sessions: SessionSummary[],
  mode: DurationMode = "all",
): CountRow[] {
  const scoped =
    mode === "completed"
      ? sessions.filter((s) => s.outcome === "completed")
      : mode === "exited"
        ? sessions.filter((s) => s.outcome === "exited")
        : sessions;
  const timed = scoped.map((s) => sessionWallSeconds(s)).filter((s) => s > 0);
  const bins = [
    { label: "Under 2 min", test: (s: number) => s < 120 },
    { label: "2–5 min", test: (s: number) => s >= 120 && s < 300 },
    { label: "5–10 min", test: (s: number) => s >= 300 && s < 600 },
    { label: "10–20 min", test: (s: number) => s >= 600 && s < 1200 },
    { label: "20 min or more", test: (s: number) => s >= 1200 },
  ];
  const total = timed.length || 1;
  return bins.map((bin) => {
    const n = timed.filter((s) => bin.test(s)).length;
    return { label: bin.label, n, pct: n / total };
  });
}

/** Local weekday (0=Sun) and hour in the session's IP-resolved timezone. */
export function sessionLocalClock(
  startedAt: string,
  timeZone: string | null | undefined,
): { weekday: number; hour: number; source: "session" | "utc" } {
  const d = new Date(startedAt);
  const tz = timeZone?.trim();
  if (tz) {
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        weekday: "short",
        hour: "numeric",
        hourCycle: "h23",
      }).formatToParts(d);
      const wd = parts.find((p) => p.type === "weekday")?.value ?? "";
      const hourRaw = parts.find((p) => p.type === "hour")?.value;
      const weekdayMap: Record<string, number> = {
        Sun: 0,
        Mon: 1,
        Tue: 2,
        Wed: 3,
        Thu: 4,
        Fri: 5,
        Sat: 6,
      };
      const weekday = weekdayMap[wd];
      const hour = hourRaw != null ? Number(hourRaw) : Number.NaN;
      if (weekday != null && Number.isFinite(hour)) {
        return { weekday, hour, source: "session" };
      }
    } catch {
      /* invalid IANA zone */
    }
  }
  return { weekday: d.getUTCDay(), hour: d.getUTCHours(), source: "utc" };
}

export function weekdayMix(sessions: SessionSummary[]): CountRow[] {
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const counts = names.map((label) => ({ label, n: 0, pct: 0 }));
  for (const session of sessions) {
    const { weekday } = sessionLocalClock(session.started_at, session.timezone);
    const row = counts[weekday];
    if (row) row.n += 1;
  }
  const total = sessions.length || 1;
  return counts.map((row) => ({ ...row, pct: row.n / total }));
}

export function hourMix(sessions: SessionSummary[]): CountRow[] {
  const bins = [
    { label: "Night (12–5)", test: (h: number) => h < 6 },
    { label: "Morning (6–11)", test: (h: number) => h >= 6 && h < 12 },
    { label: "Afternoon (12–17)", test: (h: number) => h >= 12 && h < 18 },
    { label: "Evening (18–23)", test: (h: number) => h >= 18 },
  ];
  const total = sessions.length || 1;
  return bins.map((bin) => {
    const n = sessions.filter((s) => {
      const { hour } = sessionLocalClock(s.started_at, s.timezone);
      return bin.test(hour);
    }).length;
    return { label: bin.label, n, pct: n / total };
  });
}

export function sessionsWithTimezone(sessions: SessionSummary[]): number {
  return sessions.filter((s) => {
    const tz = s.timezone?.trim();
    if (!tz) return false;
    try {
      Intl.DateTimeFormat(undefined, { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }).length;
}

/** Highest numbered step seen for each case in this extract (from checkpoints/complete). */
export function caseMaxSteps(sessions: SessionSummary[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const session of sessions) {
    let max = map.get(session.case_key) ?? 0;
    for (const event of session.events) {
      if (
        event.event_type !== "case_checkpoint" &&
        event.event_type !== "case_completed" &&
        event.event_type !== "case_started"
      ) {
        continue;
      }
      const numbered = metaNumber(event, "step") ?? metaNumber(event, "lastStep");
      if (numbered != null && Number.isFinite(numbered)) max = Math.max(max, numbered);
      const [fromLabel] = stepSortKey(stepLine(event));
      if (Number.isFinite(fromLabel) && fromLabel < Number.POSITIVE_INFINITY) {
        max = Math.max(max, fromLabel);
      }
    }
    map.set(session.case_key, max);
  }
  return map;
}

export function filterSessionsByCaseMaxSteps(
  sessions: SessionSummary[],
  maxSteps: number | null,
): SessionSummary[] {
  if (maxSteps == null || maxSteps <= 0) return sessions;
  const depths = caseMaxSteps(sessions);
  return sessions.filter((s) => {
    const depth = depths.get(s.case_key) ?? 0;
    // Unknown depth (no numbered steps yet) stays in "All" only.
    return depth > 0 && depth <= maxSteps;
  });
}

export function funnelStepOptions(sessions: SessionSummary[]): number[] {
  const depths = [...caseMaxSteps(sessions).values()].filter((n) => n > 0);
  if (!depths.length) return [];
  const max = Math.max(...depths);
  const opts: number[] = [];
  for (let n = 3; n <= Math.max(3, max); n++) {
    if (depths.some((d) => d <= n)) opts.push(n);
  }
  return opts;
}

/**
 * Progression funnel. When maxCaseSteps is set, only sessions from cases whose
 * observed step count is ≤ that value are included — so a 3-step case is not
 * judged against Step 6 from a longer case.
 */
export function funnelFromSessions(
  sessions: SessionSummary[],
  maxCaseSteps: number | null = null,
): CountRow[] {
  const scoped = filterSessionsByCaseMaxSteps(sessions, maxCaseSteps);
  const started = scoped.length;
  const denom = started || 1;
  const labels = unionStepLabels(scoped).filter((label) => !/^started$/i.test(label));
  const rows: CountRow[] = [{ label: "Started", n: started, pct: started / denom }];
  const seen = new Set<string>(["started"]);
  for (const label of labels) {
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const n = scoped.filter((s) => s.events.some((e) => stepLine(e) === label)).length;
    rows.push({ label, n, pct: n / denom });
  }
  const completed = scoped.filter((s) => s.outcome === "completed").length;
  if (!seen.has("completed")) {
    rows.push({ label: "Completed", n: completed, pct: completed / denom });
  }
  return rows;
}

export function outcomeMix(sessions: SessionSummary[]): CountRow[] {
  return tally(sessions, (s) => outcomeLabel(s.outcome));
}

/** Wall-clock or reported elapsed seconds for a session (start → last action). */
export function sessionWallSeconds(s: SessionSummary): number {
  if (s.elapsed_seconds != null && Number.isFinite(s.elapsed_seconds)) {
    return Math.max(0, s.elapsed_seconds);
  }
  const ms = Date.parse(s.ended_at) - Date.parse(s.started_at);
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms / 1000)) : 0;
}

export function filterSessionsByMinDuration(
  sessions: SessionSummary[],
  minSeconds: number,
): SessionSummary[] {
  if (!minSeconds || minSeconds <= 0) return sessions;
  return sessions.filter((s) => sessionWallSeconds(s) >= minSeconds);
}

export function filterEventsBySessions(
  events: CaseEventRecord[],
  sessions: SessionSummary[],
): CaseEventRecord[] {
  const ids = new Set(sessions.map((s) => s.session_id));
  return events.filter((e) => ids.has(e.session_id));
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export function kpisFromSessions(sessions: SessionSummary[]): {
  starts: number;
  completions: number;
  exits: number;
  unique_sessions: number;
  active_cases: number;
  avg_completion_seconds: number | null;
  median_completion_seconds: number | null;
} {
  const starts = sessions.length;
  const completions = sessions.filter((s) => s.outcome === "completed").length;
  const exits = sessions.filter((s) => s.outcome === "exited").length;
  const caseKeys = new Set(sessions.map((s) => s.case_key));
  const completedDurations = sessions
    .filter((s) => s.outcome === "completed")
    .map((s) => sessionWallSeconds(s));
  const sum = completedDurations.reduce((a, b) => a + b, 0);
  return {
    starts,
    completions,
    exits,
    unique_sessions: starts,
    active_cases: caseKeys.size,
    avg_completion_seconds: completedDurations.length ? sum / completedDurations.length : null,
    median_completion_seconds: median(completedDurations),
  };
}

export function dailyFromSessions(sessions: SessionSummary[]): Array<{
  day_utc: string;
  starts: number;
  completions: number;
}> {
  const map = new Map<string, { starts: number; completions: number }>();
  for (const s of sessions) {
    const day = `${s.started_at.slice(0, 10)}T00:00:00.000Z`;
    const cur = map.get(day) ?? { starts: 0, completions: 0 };
    cur.starts += 1;
    if (s.outcome === "completed") cur.completions += 1;
    map.set(day, cur);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day_utc, v]) => ({ day_utc, starts: v.starts, completions: v.completions }));
}

export function byCaseFromSessions(sessions: SessionSummary[]): Array<{
  id: string;
  case_key: string;
  display_name: string;
  starts: number;
  completions: number;
  completion_rate: number;
}> {
  const map = new Map<
    string,
    { case_key: string; display_name: string; starts: number; completions: number }
  >();
  for (const s of sessions) {
    const cur = map.get(s.case_key) ?? {
      case_key: s.case_key,
      display_name: s.case_name,
      starts: 0,
      completions: 0,
    };
    cur.starts += 1;
    if (s.outcome === "completed") cur.completions += 1;
    map.set(s.case_key, cur);
  }
  return [...map.values()]
    .sort((a, b) => b.starts - a.starts)
    .map((c) => ({
      id: c.case_key,
      case_key: c.case_key,
      display_name: c.display_name,
      starts: c.starts,
      completions: c.completions,
      completion_rate: c.starts ? c.completions / c.starts : 0,
    }));
}

export function metricsFromSessions(sessions: SessionSummary[]): DashboardMetrics {
  const funnel = funnelFromSessions(sessions);
  return {
    kpis: kpisFromSessions(sessions),
    daily: dailyFromSessions(sessions),
    by_case: byCaseFromSessions(sessions),
    by_delivery: tally(sessions, (s) => s.access, "Unknown").map((r) => ({ key: r.label, n: r.n })),
    by_device: tally(sessions, (s) => s.device, "unknown").map((r) => ({ key: r.label, n: r.n })),
    by_step: funnel
      .filter((r) => r.label !== "Started")
      .map((r, i) => ({ step: i + 1, label: r.label, sessions: r.n })),
  };
}

export type StepDwell = {
  label: string;
  reached: number;
  avgSeconds: number | null;
  medianSeconds: number | null;
  dropoff: number;
  pct: number;
};

export function timeOnStep(sessions: SessionSummary[]): StepDwell[] {
  const labels = unionStepLabels(sessions).filter((label) => !/^started$/i.test(label));
  const denom = sessions.length || 1;
  return labels.map((label) => {
    const dwells: number[] = [];
    let reached = 0;
    let dropoff = 0;
    for (const session of sessions) {
      const timeline = sessionTimeline(session.events);
      const hit = timeline.find((step) => stepLine(step.event) === label);
      if (!hit) continue;
      reached += 1;
      const next = timeline[hit.index + 1];
      if (next) dwells.push(next.deltaSec);
      const isLastMeaningful =
        session.last_step === label && session.outcome !== "completed";
      if (isLastMeaningful) dropoff += 1;
    }
    return {
      label,
      reached,
      avgSeconds: dwells.length ? dwells.reduce((a, b) => a + b, 0) / dwells.length : null,
      medianSeconds: median(dwells),
      dropoff,
      pct: reached / denom,
    };
  });
}

export type TrackingHealth = {
  case_key: string;
  display_name: string;
  sessions: number;
  withCheckpoints: number;
  checkpointRate: number;
  locatable: number;
  locatableRate: number;
  lastStarted: string | null;
  status: "ok" | "sparse" | "silent";
};

export function trackingHealth(sessions: SessionSummary[], caseKey?: string): TrackingHealth[] {
  const grouped = new Map<string, SessionSummary[]>();
  for (const s of sessions) {
    if (caseKey && s.case_key !== caseKey) continue;
    const list = grouped.get(s.case_key) ?? [];
    list.push(s);
    grouped.set(s.case_key, list);
  }
  return [...grouped.entries()]
    .map(([key, list]) => {
      const withCheckpoints = list.filter((s) => s.checkpoint_count > 0).length;
      const locatable = list.filter((s) => s.location !== "Not resolved").length;
      const checkpointRate = list.length ? withCheckpoints / list.length : 0;
      const locatableRate = list.length ? locatable / list.length : 0;
      let status: TrackingHealth["status"] = "ok";
      if (list.length === 0) status = "silent";
      else if (checkpointRate < 0.25 || locatableRate < 0.3) status = "sparse";
      return {
        case_key: key,
        display_name: list[0]?.case_name ?? key,
        sessions: list.length,
        withCheckpoints,
        checkpointRate,
        locatable,
        locatableRate,
        lastStarted: list[0]?.started_at ?? null,
        status,
      };
    })
    .sort((a, b) => b.sessions - a.sessions);
}

export type SiteCohort = {
  label: string;
  starts: number;
  completions: number;
  completion_rate: number;
  median_seconds: number | null;
  with_checkpoints: number;
  pct: number;
};

export function siteCohorts(sessions: SessionSummary[]): SiteCohort[] {
  const map = new Map<string, SessionSummary[]>();
  for (const s of sessions) {
    const key = s.site === "Not provided" || !s.site.trim() ? "No site code" : s.site;
    const list = map.get(key) ?? [];
    list.push(s);
    map.set(key, list);
  }
  const total = sessions.length || 1;
  return [...map.entries()]
    .map(([label, list]) => {
      const completions = list.filter((s) => s.outcome === "completed").length;
      return {
        label,
        starts: list.length,
        completions,
        completion_rate: list.length ? completions / list.length : 0,
        median_seconds: median(list.filter((s) => s.outcome === "completed").map(sessionWallSeconds)),
        with_checkpoints: list.filter((s) => s.checkpoint_count > 0).length,
        pct: list.length / total,
      };
    })
    .sort((a, b) => b.starts - a.starts);
}

export function hospitalCohorts(sessions: SessionSummary[]): SiteCohort[] {
  const map = new Map<string, SessionSummary[]>();
  for (const s of sessions) {
    const key =
      s.hospital === "Not identified" || !s.hospital.trim() ? "Hospital not identified" : s.hospital;
    const list = map.get(key) ?? [];
    list.push(s);
    map.set(key, list);
  }
  const total = sessions.length || 1;
  return [...map.entries()]
    .map(([label, list]) => {
      const completions = list.filter((x) => x.outcome === "completed").length;
      return {
        label,
        starts: list.length,
        completions,
        completion_rate: list.length ? completions / list.length : 0,
        median_seconds: median(list.filter((x) => x.outcome === "completed").map(sessionWallSeconds)),
        with_checkpoints: list.filter((x) => x.checkpoint_count > 0).length,
        pct: list.length / total,
      };
    })
    .sort((a, b) => {
      const aUnknown = a.label === "Hospital not identified" ? 1 : 0;
      const bUnknown = b.label === "Hospital not identified" ? 1 : 0;
      if (aUnknown !== bUnknown) return aUnknown - bUnknown;
      return b.starts - a.starts || a.label.localeCompare(b.label);
    });
}

export type IdentifiedHospital = {
  name: string;
  place: string;
  confidence: string;
  source: string;
  sessions: number;
  completions: number;
};

function confidenceRank(value: string): number {
  if (value === "high") return 3;
  if (value === "medium") return 2;
  if (value === "low") return 1;
  return 0;
}

/** Named hospitals only. Unidentified sessions are omitted so the list is the facilities that ran a sim. */
export function identifiedHospitals(sessions: SessionSummary[]): IdentifiedHospital[] {
  const grouped = new Map<
    string,
    IdentifiedHospital & { places: Map<string, number> }
  >();
  for (const session of sessions) {
    const name = session.hospital.trim();
    if (!name || name === "Not identified") continue;
    const place = [session.city, session.region].filter(Boolean).join(", ");
    let row = grouped.get(name);
    if (!row) {
      row = {
        name,
        place,
        confidence: session.hospitalConfidence,
        source: session.hospitalSource,
        sessions: 0,
        completions: 0,
        places: new Map(),
      };
      grouped.set(name, row);
    }
    row.sessions += 1;
    if (session.outcome === "completed") row.completions += 1;
    if (place) row.places.set(place, (row.places.get(place) ?? 0) + 1);
    if (confidenceRank(session.hospitalConfidence) > confidenceRank(row.confidence)) {
      row.confidence = session.hospitalConfidence;
      row.source = session.hospitalSource;
    }
  }
  return [...grouped.values()]
    .map((row) => {
      const place =
        [...row.places.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ??
        row.place;
      return {
        name: row.name,
        place,
        confidence: row.confidence,
        source: row.source,
        sessions: row.sessions,
        completions: row.completions,
      };
    })
    .sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name));
}

export function versionMix(sessions: SessionSummary[]): CountRow[] {
  return tally(sessions, (s) => s.app_version || "Unspecified", "Unspecified");
}

export type KpiDelta = {
  starts: number;
  completions: number;
  rate: number;
  priorStarts: number;
  priorCompletions: number;
  priorRate: number;
  startsDelta: number;
  rateDelta: number;
};

export function compareKpis(current: SessionSummary[], prior: SessionSummary[]): KpiDelta {
  const a = kpisFromSessions(current);
  const b = kpisFromSessions(prior);
  const rate = a.starts ? a.completions / a.starts : 0;
  const priorRate = b.starts ? b.completions / b.starts : 0;
  return {
    starts: a.starts,
    completions: a.completions,
    rate,
    priorStarts: b.starts,
    priorCompletions: b.completions,
    priorRate,
    startsDelta: a.starts - b.starts,
    rateDelta: rate - priorRate,
  };
}

export function studyBrief(opts: {
  rangeLabel: string;
  sessions: SessionSummary[];
  rawCount: number;
  minSessionSeconds: number;
  truncated: boolean;
  fetched: number;
  total: number | null;
}): string {
  const { sessions, rawCount, minSessionSeconds, rangeLabel, truncated, fetched, total } = opts;
  if (!sessions.length) {
    if (rawCount > 0 && minSessionSeconds > 0) {
      return `In ${rangeLabel}, all ${rawCount} session${rawCount === 1 ? "" : "s"} were shorter than ${Math.round(minSessionSeconds / 60)} minutes. Lower the minimum length to include quick previews.`;
    }
    return `No anonymous sessions match the current study filters for ${rangeLabel}.`;
  }
  const kpis = kpisFromSessions(sessions);
  const rate = kpis.starts ? kpis.completions / kpis.starts : 0;
  const topPlace = tally(sessions, (s) => s.location).find((r) => r.label !== "Not resolved");
  const unresolved = sessions.filter((s) => s.location === "Not resolved").length;
  const sites = siteCohorts(sessions).filter((s) => s.label !== "No site code");
  const health = trackingHealth(sessions);
  const sparse = health.filter((h) => h.status === "sparse").length;
  const parts = [
    `In ${rangeLabel}, ${kpis.starts} session${kpis.starts === 1 ? "" : "s"}`,
    minSessionSeconds > 0
      ? ` lasting at least ${Math.round(minSessionSeconds / 60)} minutes (${rawCount - kpis.starts} shorter run${rawCount - kpis.starts === 1 ? "" : "s"} hidden)`
      : "",
    `. Completion rate ${Math.round(rate * 1000) / 10}% (${kpis.completions} completed)`,
    kpis.median_completion_seconds != null
      ? `, median completed duration ${formatDuration(kpis.median_completion_seconds)}`
      : "",
    `.`,
  ];
  if (topPlace) parts.push(` Most activity: ${topPlace.label} (${topPlace.n}).`);
  if (unresolved) parts.push(` ${unresolved} session${unresolved === 1 ? "" : "s"} without locatable city/region.`);
  if (sites.length) parts.push(` ${sites.length} site code${sites.length === 1 ? "" : "s"} in this extract.`);
  if (sparse) parts.push(` ${sparse} case${sparse === 1 ? "" : "s"} have sparse checkpoint or locality coverage.`);
  if (truncated) {
    parts.push(
      ` Extract is truncated (${fetched.toLocaleString()} of ${total?.toLocaleString() ?? "many"} events). Narrow the study period.`,
    );
  }
  return parts.join("");
}

export function studyPacketText(opts: {
  exportedAt: string;
  exporter: string;
  rangeLabel: string;
  filters: string[];
  brief: string;
  kpis: ReturnType<typeof kpisFromSessions>;
  truncated: boolean;
  fetched: number;
  total: number | null;
}): string {
  return [
    "SimBox study extract",
    `Exported: ${opts.exportedAt}`,
    `By: ${opts.exporter}`,
    `Period: ${opts.rangeLabel}`,
    `Filters: ${opts.filters.length ? opts.filters.join("; ") : "none beyond period"}`,
    "",
    opts.brief,
    "",
    "Session-level counts (not raw event rows)",
    `Starts: ${opts.kpis.starts}`,
    `Completions: ${opts.kpis.completions}`,
    `Exits: ${opts.kpis.exits}`,
    `Active cases: ${opts.kpis.active_cases}`,
    `Median completed duration (seconds): ${opts.kpis.median_completion_seconds ?? ""}`,
    `Mean completed duration (seconds): ${opts.kpis.avg_completion_seconds ?? ""}`,
    "",
    "Data notes",
    "- One row per anonymous browser-tab session.",
    "- Duration uses reported elapsed_seconds when present, otherwise wall-clock from first to last action. Elapsed is capped at 12 hours at ingest.",
    "- Location is approximate city-level IP geolocation. IP is not stored. Hospital is filled from a site code, a unique ZIP in the PECC directory, or the only hospital in that city.",
    `- Events loaded: ${opts.fetched}${opts.total != null ? ` of ${opts.total}` : ""}${opts.truncated ? " (TRUNCATED)" : ""}.`,
    "",
  ].join("\n");
}
