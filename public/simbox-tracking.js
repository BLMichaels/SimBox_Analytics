/* SimBox anonymous usage adapter — dependency-free.
   Load from the case index.html AFTER story_content/user.js.
   Do not wrap Script1–Script6 in the Penetrating Trauma reference case;
   those scripts are countdown timers (see docs/reference-case-audit.md).
*/
(function () {
  "use strict";

  var STORAGE_SESSION = "simbox.anonSession";
  var STORAGE_STARTED = "simbox.started";
  var STORAGE_COMPLETED = "simbox.completed";
  var STORAGE_EXITED = "simbox.exited";
  var STORAGE_STARTED_AT = "simbox.startedAtMs";
  var lastSlide = { id: "", title: "", step: 0, seen: 0 };

  function cfg() {
    var c = window.SIMBOX_TRACKING_CONFIG || {};
    var debugQs = /[?&]simbox_debug=1(?:&|$)/.test(window.location.search || "");
    return {
      caseKey: String(c.caseKey || ""),
      endpointUrl: String(c.endpointUrl || ""),
      appVersion: String(c.appVersion || "1.0.0"),
      debug: c.debug === true || debugQs,
      autoStartOnLoad: c.autoStartOnLoad === true,
      environment: String(c.environment || "production"),
      siteKey: String(c.siteKey || "")
    };
  }

  function log() {
    if (!cfg().debug) return;
    if (typeof console === "undefined" || !console.log) return;
    var args = Array.prototype.slice.call(arguments);
    args.unshift("[SimBoxTracking]");
    console.log.apply(console, args);
  }

  function safeSessionGet(key) {
    try {
      return window.sessionStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function safeSessionSet(key, value) {
    try {
      window.sessionStorage.setItem(key, value);
    } catch (e) {
      /* private mode / blocked storage — still send with in-memory fallback */
    }
  }

  var memory = {};

  function getFlag(key) {
    var v = safeSessionGet(key);
    if (v != null) return v;
    return memory[key] || null;
  }

  function setFlag(key, value) {
    memory[key] = value;
    safeSessionSet(key, value);
  }

  function randomId() {
    try {
      if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
      var bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      var hex = [];
      for (var i = 0; i < bytes.length; i++) {
        hex.push(("0" + bytes[i].toString(16)).slice(-2));
      }
      return (
        hex.slice(0, 4).join("") + "-" +
        hex.slice(4, 6).join("") + "-" +
        hex.slice(6, 8).join("") + "-" +
        hex.slice(8, 10).join("") + "-" +
        hex.slice(10).join("")
      );
    } catch (e) {
      return "s" + String(Date.now()) + "-" + String(Math.random()).slice(2, 10);
    }
  }

  function sessionId() {
    var existing = getFlag(STORAGE_SESSION);
    if (existing) return existing;
    var id = randomId();
    setFlag(STORAGE_SESSION, id);
    return id;
  }

  function deliveryContext() {
    try {
      if (window.self !== window.top) return "wix_embedded";
      return "github_direct";
    } catch (e) {
      return "unknown";
    }
  }

  function deviceType() {
    try {
      var mq = function (q) {
        return window.matchMedia && window.matchMedia(q).matches;
      };
      // A mouse or trackpad is a computer. Window width and a 1080-tall screen must not relabel it.
      var computer = mq("(any-pointer: fine)") || mq("(pointer: fine)") || mq("(any-hover: hover)") || mq("(hover: hover)");
      if (computer) return "desktop";
      var shortSide = Math.min(window.screen.width || 0, window.screen.height || 0);
      if (shortSide > 0 && shortSide < 700) return "mobile";
      if (mq("(pointer: coarse)") || mq("(hover: none)")) return "tablet";
      if (!shortSide) return "unknown";
      return "desktop";
    } catch (e) {
      return "unknown";
    }
  }

  function elapsedSeconds() {
    var started = getFlag(STORAGE_STARTED_AT);
    if (!started) return 0;
    var n = parseInt(started, 10);
    if (!n) return 0;
    var sec = Math.floor((Date.now() - n) / 1000);
    if (sec < 0) return 0;
    if (sec > 43200) return 43200;
    return sec;
  }

  function queryParam(name) {
    try {
      var search = window.location.search || "";
      var re = new RegExp("[?&]" + name + "=([^&]*)");
      var m = re.exec(search);
      return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "";
    } catch (e) {
      return "";
    }
  }

  function siteCode() {
    var raw = queryParam("simbox_site") || cfg().siteKey;
    var s = String(raw || "");
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(s)) return "";
    return s;
  }

  function clip(value, max) {
    var s = String(value || "");
    if (s.length <= max) return s;
    return s.slice(0, max);
  }

  function rememberSlide(info) {
    if (!info) return;
    var id = clip(info.slideId || info.id || "", 40);
    var title = clip(info.slideTitle || info.title || "", 64);
    var step = info.step;
    if (id && id !== lastSlide.id) lastSlide.seen += 1;
    if (id) lastSlide.id = id;
    if (title) lastSlide.title = title;
    if (typeof step === "number" && isFinite(step)) lastSlide.step = step;
  }

  var actionSeq = 0;

  function mergeMetricMeta(meta, extra) {
    if (!extra) return meta;
    var keys = [
      "kind",
      "action",
      "label",
      "clock",
      "stage",
      "pauseCount",
      "pauseTotalSec",
      "pauseAvgSec",
      "compOn",
      "compOff"
    ];
    var i;
    for (i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (extra[key] === undefined || extra[key] === null) continue;
      var val = extra[key];
      if (typeof val === "number") {
        if (!isFinite(val)) continue;
        meta[key] = val;
      } else if (typeof val === "boolean") {
        meta[key] = val;
      } else {
        meta[key] = clip(val, 64);
      }
    }
    return meta;
  }

  function buildPayload(eventType, extra) {
    extra = extra || {};
    rememberSlide(extra);
    var c = cfg();
    var sid = sessionId();
    var env = c.environment;
    if (/[?&]simbox_env=test(?:&|$)/.test(window.location.search || "")) {
      env = "test";
    }
    var meta = { environment: env };
    var site = siteCode();
    if (site) meta.siteKey = site;
    if (typeof extra.step === "number" && isFinite(extra.step)) meta.step = extra.step;
    else if (lastSlide.step) meta.step = lastSlide.step;
    if (extra.slideId || lastSlide.id) meta.slideId = clip(extra.slideId || lastSlide.id, 40);
    if (extra.slideTitle || lastSlide.title) meta.slideTitle = clip(extra.slideTitle || lastSlide.title, 64);
    mergeMetricMeta(meta, extra);
    if (eventType === "case_exited") {
      if (lastSlide.title) meta.lastSlide = lastSlide.title;
      if (lastSlide.step) meta.lastStep = lastSlide.step;
      if (lastSlide.seen) meta.slidesSeen = lastSlide.seen;
    }
    var eventKey = sid + ":" + eventType;
    if (eventType === "case_checkpoint" && extra.kind === "action" && extra.action) {
      eventKey = sid + ":act:" + clip(extra.action, 28) + ":" + String(extra._seq || actionSeq);
    } else if (eventType === "case_checkpoint" && extra.kind === "compression") {
      eventKey = sid + ":cmp:" + String(extra._seq || actionSeq);
    } else if (eventType === "case_checkpoint" && meta.slideId) {
      eventKey = sid + ":cp:" + meta.slideId;
    }
    return {
      event_type: eventType,
      case_key: c.caseKey,
      session_id: sid,
      event_key: clip(eventKey, 180),
      occurred_at: new Date().toISOString(),
      elapsed_seconds: eventType === "case_started" ? 0 : elapsedSeconds(),
      delivery_context: deliveryContext(),
      device_type: deviceType(),
      app_version: c.appVersion,
      metadata: meta
    };
  }

  function send(payload, useBeacon) {
    var url = cfg().endpointUrl;
    if (!url || url.indexOf("YOUR_PROJECT_REF") !== -1) {
      log("endpoint not configured; skipping", payload.event_type);
      return;
    }
    var body = JSON.stringify(payload);
    if (useBeacon && navigator.sendBeacon) {
      try {
            var blob = new Blob([body], { type: "text/plain;charset=UTF-8" });
        var ok = navigator.sendBeacon(url, blob);
        log("beacon", payload.event_type, ok);
        if (ok) return;
      } catch (e) {
        log("beacon failed, falling back to fetch");
      }
    }
    function postOnce() {
      return fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body,
        keepalive: true,
        mode: "cors",
        credentials: "omit"
      });
    }
    function attempt(n) {
      try {
        postOnce()
          .then(function (res) {
            log("fetch", payload.event_type, res.status);
            if (!res.ok && n < 3) {
              window.setTimeout(function () {
                attempt(n + 1);
              }, 400 * n);
            }
          })
          .catch(function (err) {
            log("fetch failed (retrying)", String(err));
            if (n < 3) {
              window.setTimeout(function () {
                attempt(n + 1);
              }, 400 * n);
            }
          });
      } catch (e) {
        log("send failed (ignored)");
      }
    }
    attempt(1);
  }

  function start(info) {
    try {
      rememberSlide(info);
      if (getFlag(STORAGE_STARTED) === "1") {
        log("start ignored (already started)");
        return;
      }
      setFlag(STORAGE_STARTED, "1");
      setFlag(STORAGE_STARTED_AT, String(Date.now()));
      send(buildPayload("case_started", info || {}), false);
    } catch (e) {
      log("start error ignored");
    }
  }

  function complete(info) {
    try {
      rememberSlide(info);
      if (getFlag(STORAGE_COMPLETED) === "1") {
        log("complete ignored (already completed)");
        return;
      }
      if (getFlag(STORAGE_STARTED) !== "1") {
        start(info);
      }
      setFlag(STORAGE_COMPLETED, "1");
      send(buildPayload("case_completed", info || {}), false);
    } catch (e) {
      log("complete error ignored");
    }
  }

  function checkpoint(info) {
    try {
      rememberSlide(info);
      var slideId = clip((info && (info.slideId || info.id)) || lastSlide.id, 40);
      if (!slideId) return;
      var flag = "simbox.cp." + slideId;
      if (getFlag(flag) === "1") return;
      if (getFlag(STORAGE_STARTED) !== "1") {
        start(info);
      }
      setFlag(flag, "1");
      send(buildPayload("case_checkpoint", info || {}), false);
    } catch (e) {
      log("checkpoint error ignored");
    }
  }

  /** Timed clinical / compression metrics (unique event_key per call). */
  function action(info) {
    try {
      info = info || {};
      actionSeq += 1;
      info._seq = actionSeq;
      if (!info.kind) info.kind = "action";
      if (getFlag(STORAGE_STARTED) !== "1") {
        start(info);
      }
      send(buildPayload("case_checkpoint", info), false);
    } catch (e) {
      log("action error ignored");
    }
  }

  function exit() {
    try {
      if (getFlag(STORAGE_EXITED) === "1") {
        log("exit ignored (already exited)");
        return;
      }
      if (getFlag(STORAGE_COMPLETED) === "1") {
        log("exit skipped (session already completed)");
        return;
      }
      if (getFlag(STORAGE_STARTED) !== "1") {
        log("exit skipped (never started)");
        return;
      }
      setFlag(STORAGE_EXITED, "1");
      send(buildPayload("case_exited", {}), true);
    } catch (e) {
      log("exit error ignored");
    }
  }

  function onPageHide() {
    exit();
  }

  function onVisibility() {
    if (document.visibilityState === "hidden") {
      exit();
    }
  }

  window.SimBoxTracking = {
    start: start,
    complete: complete,
    checkpoint: checkpoint,
    action: action,
    exit: exit
  };

  if (window.addEventListener) {
    window.addEventListener("pagehide", onPageHide, { capture: true });
    document.addEventListener("visibilitychange", onVisibility);
  }

  if (cfg().autoStartOnLoad) {
    start();
  }

  log("ready", {
    caseKey: cfg().caseKey,
    delivery: deliveryContext(),
    device: deviceType()
  });
})();
