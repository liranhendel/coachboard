import { useState, useCallback, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  "https://ptmoszpwbzyivcaliliv.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB0bW9zenB3Ynp5aXZjYWxpbGl2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc0NTA0ODIsImV4cCI6MjA5MzAyNjQ4Mn0._gMcVJFM6Qq63W71IzuflEn5u5BkDxi_9gUj1Jv79Lw"
);

const HEIGHTS = ["גבוה", "חצי גבוה", "נמוך"];
const normHeight = h => HEIGHTS.includes(h) ? h : "חצי גבוה";
const mapRow = r => ({
  id: r.id, firstName: r.first_name, lastName: r.last_name,
  present: r.present, shooting: r.shooting, speed: r.speed,
  playmaking: r.playmaking, rating: r.rating, position: r.position,
  height: normHeight(r.height),
});

const storage = {
  // returns { ok, data } - ok=false means the server could not be reached (never fall back to defaults silently)
  load: async () => {
    const { data, error } = await supabase.from("players").select("*").order("id");
    if (error) return { ok: false, error: error.message, data: null };
    return { ok: true, data: (data || []).map(mapRow) };
  },
  lastError: "",
  save: async (players) => {
    storage.lastError = "";
    const rows = players.map(p => ({
      id: p.id, first_name: p.firstName, last_name: p.lastName,
      present: p.present, shooting: p.shooting, speed: p.speed,
      playmaking: p.playmaking, rating: p.rating, position: p.position,
      height: normHeight(p.height),
    }));
    // 1) write current players first, so a failure never deletes anything
    if (rows.length) {
      const { error: e1 } = await supabase.from("players").upsert(rows);
      if (e1) { storage.lastError = e1.message; return false; }
    }
    // 2) then delete players that were removed locally
    const { data: existing, error: e2 } = await supabase.from("players").select("id");
    if (e2) { storage.lastError = e2.message; return false; }
    const keep = new Set(players.map(p => p.id));
    const toDelete = existing.map(r => r.id).filter(id => !keep.has(id));
    if (toDelete.length) {
      const { error: e3 } = await supabase.from("players").delete().in("id", toDelete);
      if (e3) { storage.lastError = e3.message; return false; }
    }
    localStorage.setItem("bball_il_ts", new Date().toISOString());
    return true;
  },
  lastSaved: () => localStorage.getItem("bball_il_ts"),
  listSplits: async () => {
    const { data, error } = await supabase.from("saved_splits").select("*").order("created_at", { ascending: false });
    return error ? null : data;
  },
  addSplit: async (name, mode, label, options) => {
    const { error } = await supabase.from("saved_splits").insert({ id: Date.now(), name, mode, label, data: options });
    return !error;
  },
  deleteSplit: async id => {
    const { error } = await supabase.from("saved_splits").delete().eq("id", id);
    return !error;
  },
};

// plain-text version of a split, for sharing
function splitToText(options, mode, label) {
  const nm = p => p.firstName + " " + p.lastName;
  const lines = ["*" + label + "*"];
  if (mode === "levels") {
    options.forEach((g, i) => { lines.push("", "*רמה " + (i + 1) + "*"); g.forEach(p => lines.push("• " + nm(p))); });
  } else if (mode === "full") {
    options.forEach((five, i) => { lines.push("", "*חמישייה " + (i + 1) + "*"); five.players.forEach(p => lines.push("• " + nm(p))); });
  } else {
    options.forEach((teams, oi) => {
      lines.push("", "--- אפשרות " + (oi + 1) + " ---");
      teams.forEach((t, ti) => { lines.push("*קבוצה " + (ti + 1) + "*"); t.players.forEach(p => lines.push("• " + nm(p))); });
    });
  }
  return lines.join("\n");
}

const SEED = [
  { id:1,  position:3.0, firstName:"ליאור",  lastName:"איבניצקי", present:true, height:"חצי גבוה",  speed:7, shooting:6, playmaking:7, rating:7 },
  { id:2,  position:3.0, firstName:"נתן",    lastName:"בוז'נה",   present:true, height:"חצי גבוה",  speed:8, shooting:7, playmaking:6, rating:8 },
  { id:3,  position:1.0, firstName:"נועם",   lastName:"בן חמו",   present:true, height:"נמוך",  speed:6, shooting:6, playmaking:5, rating:6 },
  { id:4,  position:1.0, firstName:"עילי",   lastName:"ירחי",     present:true, height:"נמוך",  speed:7, shooting:8, playmaking:8, rating:8 },
  { id:5,  position:2.0, firstName:"טל",     lastName:"דגן",      present:true, height:"חצי גבוה",  speed:7, shooting:8, playmaking:7, rating:8 },
  { id:6,  position:4.5, firstName:"ישי",    lastName:"טוכפלד",   present:true, height:"גבוה",  speed:7, shooting:6, playmaking:6, rating:7 },
  { id:7,  position:2.0, firstName:"שמעון",  lastName:"חמיאס",    present:true, height:"חצי גבוה",  speed:8, shooting:6, playmaking:7, rating:6 },
  { id:8,  position:3.0, firstName:"רן",     lastName:"ברבי",     present:true, height:"חצי גבוה",  speed:8, shooting:8, playmaking:7, rating:8 },
  { id:9,  position:2.5, firstName:"מתן",    lastName:"ברון",     present:true, height:"חצי גבוה",  speed:6, shooting:6, playmaking:6, rating:7 },
  { id:10, position:1.0, firstName:"ארי",    lastName:"פולנדר",   present:true, height:"נמוך",  speed:5, shooting:5, playmaking:4, rating:4 },
  { id:11, position:4.5, firstName:"מוחמד",  lastName:"ג'באלי",   present:true, height:"גבוה",  speed:5, shooting:5, playmaking:5, rating:5 },
  { id:12, position:4.0, firstName:"יהב",    lastName:"קשת",      present:true, height:"גבוה",  speed:6, shooting:6, playmaking:6, rating:6 },
  { id:13, position:2.0, firstName:"איתמר",  lastName:"תפילין",   present:true, height:"נמוך",  speed:4, shooting:4, playmaking:4, rating:4 },
  { id:14, position:1.0, firstName:"הילל",   lastName:"לנסקי",    present:true, height:"נמוך",  speed:5, shooting:5, playmaking:4, rating:5 },
];

const CRITERIA_KEY = { "ציון משוקלל": "rating", "קליעה": "shooting", "מהירות": "speed" };

function snakeDraft(sorted, numTeams, startDir, balanceHeight = false) {
  const teams = Array.from({ length: numTeams }, (_, i) => ({ id: i + 1, players: [], tallCount: 0 }));

  if (balanceHeight) {
    // First assign tall players evenly, then fill rest with snake
    const tall = sorted.filter(p => p.height === "גבוה");
    const rest = sorted.filter(p => p.height !== "גבוה");
    tall.forEach((p, i) => {
      const round = Math.floor(i / numTeams);
      const pos = i % numTeams;
      const fwd = (round + startDir) % 2 === 0;
      const idx = fwd ? pos : numTeams - 1 - pos;
      if (idx < numTeams) { teams[idx].players.push(p); teams[idx].tallCount++; }
    });
    rest.forEach((p, i) => {
      const round = Math.floor(i / numTeams);
      const pos = i % numTeams;
      const fwd = (round + (tall.length % (2 * numTeams) >= numTeams ? 1 : 0) + startDir) % 2 === 0;
      const idx = fwd ? pos : numTeams - 1 - pos;
      if (idx < numTeams) teams[idx].players.push(p);
    });
  } else {
    sorted.forEach((p, i) => {
      const round = Math.floor(i / numTeams);
      const pos = i % numTeams;
      const fwd = (round + startDir) % 2 === 0;
      const idx = fwd ? pos : numTeams - 1 - pos;
      if (idx < numTeams) teams[idx].players.push(p);
    });
  }
  return teams;
}

function calcTeam(t, key, teamSize) {
  const top = [...t.players].sort((a, b) => weightedScore(b) - weightedScore(a)).slice(0, teamSize);
  return {
    ...t,
    avg: t.players.length ? (t.players.reduce((s, p) => s + p[key], 0) / t.players.length).toFixed(1) : 0,
    ratingTotal: key === "rating" ? +top.reduce((s, p) => s + weightedScore(p), 0).toFixed(1) : top.reduce((s, p) => s + p[key], 0),
    posTotal: top.reduce((s, p) => s + p.position, 0),
  };
}

function generateTwoOptions(present, teamSize, criteria) {
  const key = CRITERIA_KEY[criteria];
  const sorted = [...present].sort((a, b) => (key === "rating" ? weightedScore(b) - weightedScore(a) : b[key] - a[key]));
  const numTeams = Math.floor(sorted.length / teamSize);
  if (numTeams < 2) return null;
  const balanceH = teamSize >= 4;
  const opt1 = snakeDraft(sorted, numTeams, 0, balanceH).map(t => calcTeam(t, key, teamSize));
  const shuffled = [...sorted];
  for (let i = 0; i < shuffled.length - 1; i++) {
    if (shuffled[i][key] === shuffled[i + 1][key]) {
      [shuffled[i], shuffled[i + 1]] = [shuffled[i + 1], shuffled[i]];
    }
  }
  const opt2 = snakeDraft(shuffled, numTeams, 1, balanceH).map(t => calcTeam(t, key, teamSize));
  return [opt1, opt2];
}

function generateFullSquadOptions(present) {
  const players = [...present];
  const n = players.length;
  if (n < 5) return null;
  const keyOf = (ids) => ids.slice().sort((a, b) => a - b).join(",");
  const candidates = [];
  const seen = new Set();
  for (let a = 0; a < n - 4; a++)
  for (let b = a + 1; b < n - 3; b++)
  for (let c = b + 1; c < n - 2; c++)
  for (let d = c + 1; d < n - 1; d++)
  for (let e = d + 1; e < n; e++) {
    const five = [players[a], players[b], players[c], players[d], players[e]];
    const posTotal = five.reduce((s, p) => s + p.position, 0);
    if (posTotal < 12 || posTotal > 14) continue;
    const tallCount = five.filter(p => p.height === "גבוה").length;
    if (tallCount < 1) continue;
    const k = keyOf(five.map(p => p.id));
    if (!seen.has(k)) { seen.add(k); candidates.push(five); }
  }
  if (candidates.length === 0) return null;
  // Filter to fives with at least 1 tall player
  const withTall = candidates.filter(f => f.some(p => p.height === "גבוה"));
  const pool = withTall.length >= 4 ? withTall : candidates;

  pool.sort((a, b) => {
    const tallDiff = b.filter(p => p.height === "גבוה").length - a.filter(p => p.height === "גבוה").length;
    if (tallDiff !== 0) return tallDiff;
    const scoreDiff = b.reduce((s, p) => s + weightedScore(p), 0) - a.reduce((s, p) => s + weightedScore(p), 0);
    if (scoreDiff !== 0) return scoreDiff;
    return b.reduce((s, p) => s + p.position, 0) - a.reduce((s, p) => s + p.position, 0);
  });
  const chosen = pool.slice(0, 6);
  return chosen.map((five, i) => ({
    id: i + 1,
    players: [...five].sort((a, b) => b.position - a.position),
    ratingTotal: +five.reduce((s, p) => s + weightedScore(p), 0).toFixed(1),
    posTotal: five.reduce((s, p) => s + p.position, 0),
  }));
}

function weightedScore(p) {
  return +(p.shooting * 0.2 + p.speed * 0.2 + p.playmaking * 0.2 + p.rating * 0.4).toFixed(2);
}

function generateLevels(present, numLevels) {
  const sorted = [...present].sort((a, b) => weightedScore(b) - weightedScore(a));
  const n = sorted.length;
  if (n < numLevels) return null;
  const baseSize = Math.floor(n / numLevels);
  const remainder = n % numLevels;
  const groups = [];
  let idx = 0;
  for (let i = 0; i < numLevels; i++) {
    const size = baseSize + (i < remainder ? 1 : 0);
    groups.push(sorted.slice(idx, idx + size));
    idx += size;
  }
  return groups;
}


const Svg = ({ children, size = 18, sw = 2, ...rest }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>{children}</svg>
);
const IcoBall = () => <Svg size={22} sw={1.8}><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.2 3.2 3.2 9.6 0 12.8M18.4 5.6c-3.2 3.2-3.2 9.6 0 12.8"/></Svg>;
const IcoEdit = () => <Svg size={17}><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></Svg>;
const IcoTrash = () => <Svg size={16}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></Svg>;
const IcoClose = () => <Svg size={18} sw={2.5}><path d="M18 6L6 18M6 6l12 12"/></Svg>;
const IcoCheck = () => <Svg size={15} sw={3}><path d="M5 12.5l4.5 4.5L19 7.5"/></Svg>;
const IcoPlayers = () => <Svg size={24}><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.2a3.2 3.2 0 010 5.6M18 14.3c1.8.8 3 2.7 3 4.7"/></Svg>;
const IcoSplit = () => <Svg size={24}><rect x="3" y="4" width="8" height="16" rx="2"/><rect x="13" y="4" width="8" height="16" rx="2"/></Svg>;
const IcoBookmark = ({ size = 24 }) => <Svg size={size}><path d="M6 3h12v18l-6-4-6 4z"/></Svg>;
const IcoShare = () => <Svg><path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13"/></Svg>;

// Team / level / squad card styles (blue + white palette)
const TEAM_STYLES = [
  { name: "כחולים",  head: "bg-[#1D4ED8] text-white", muted: "text-[#DCE8FF]", strong: "text-white", border: "border-[#CFE0FF]" },
  { name: "לבנים",   head: "bg-white text-[#0B2A6F] border-b-2 border-[#1D4ED8]", muted: "text-[#556686]", strong: "text-[#0F1B3D]", border: "border-[#D5DEEF]" },
  { name: "קבוצה ג", head: "bg-[#0B2A6F] text-white", muted: "text-[#C9D8F5]", strong: "text-white", border: "border-[#B6C6E8]" },
  { name: "קבוצה ד", head: "bg-[#DCE8FF] text-[#0B2A6F]", muted: "text-[#33466E]", strong: "text-[#0F1B3D]", border: "border-[#CFE0FF]" },
];
const LEVEL_NAMES = ["חזקים", "בינוניים", "חלשים"];

const chipOn  = "border border-[#1D4ED8] bg-[#EAF1FF] text-[#1D4ED8] font-bold";
const chipOff = "border border-[#D5DEEF] bg-white text-[#33466E] font-semibold";
const heightTag = h => h === "גבוה" ? "bg-[#1D4ED8] text-white" : h === "חצי גבוה" ? "bg-[#DCE8FF] text-[#1743B0]" : "bg-[#E8EDF6] text-[#4A5B7D]";

const BLANK = { firstName: "", lastName: "", shooting: 5, speed: 5, playmaking: 5, rating: 6, position: 3.0, height: "חצי גבוה" };

function PlayerModal({ player, onClose, onSave, onDelete }) {
  const [f, setF] = useState(player || BLANK);
  const s = (k, v) => setF(p => ({ ...p, [k]: v }));
  const isEdit = !!player?.id;
  const valid = f.firstName.trim();
  const field = "w-full bg-white border border-[#D5DEEF] rounded-xl px-3 py-2.5 text-[#0F1B3D] text-sm focus:outline-none focus:border-[#1D4ED8]";
  const lbl = "text-xs font-semibold text-[#556686] block mb-1";
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ background: "rgba(11,42,111,0.45)" }}>
      <div dir="rtl" className="w-full max-w-sm max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E1E8F5]">
          <h2 className="font-extrabold text-base text-[#0B2A6F]">{isEdit ? "עריכת שחקן" : "הוספת שחקן"}</h2>
          <button onClick={onClose} aria-label="סגירה" className="w-9 h-9 flex items-center justify-center rounded-xl text-[#556686] hover:bg-[#F1F5FD]"><IcoClose /></button>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {[["שם פרטי","firstName"],["שם משפחה","lastName"]].map(([label,key]) => (
              <div key={key}>
                <label className={lbl}>{label}</label>
                <input className={field} value={f[key]} onChange={e => s(key, e.target.value)} placeholder={label} />
              </div>
            ))}
          </div>
          <div className="space-y-3">
            {[["קליעה","shooting",10],["מהירות","speed",10],["הובלת כדור","playmaking",10],["הערכה כללית","rating",10]].map(([label,key,max]) => (
              <div key={key}>
                <div className="flex justify-between mb-1">
                  <label className="text-xs font-semibold text-[#556686]">{label}</label>
                  <span className="text-xs font-extrabold text-[#1D4ED8]">{f[key]}/{max}</span>
                </div>
                <input type="range" min={1} max={max} value={f[key]} onChange={e => s(key, +e.target.value)} className="w-full accent-[#1D4ED8] cursor-pointer" />
              </div>
            ))}
          </div>
          <div>
            <label className={lbl}>גובה</label>
            <div className="flex gap-2">
              {HEIGHTS.map(h => (
                <button key={h} type="button" onClick={() => s("height", h)}
                  className={"flex-1 h-10 rounded-xl text-sm " + (f.height === h ? chipOn : chipOff)}>{h}</button>
              ))}
            </div>
          </div>
          <div>
            <label className={lbl}>ניקוד עמדה</label>
            <select className={field} value={f.position} onChange={e => s("position", +e.target.value)}>
              {[1,1.5,2,2.5,3,3.5,4,4.5,5].map(v => <option key={v} value={v}>{v.toFixed(1)}</option>)}
            </select>
          </div>
        </div>
        <div className="px-5 pb-5 flex gap-2">
          {isEdit && (
            <button onClick={() => onDelete(f.id)} aria-label="מחיקת שחקן" className="h-11 w-11 flex items-center justify-center rounded-xl border border-[#F3C9C9] text-[#B42318] hover:bg-[#FEF2F2]"><IcoTrash /></button>
          )}
          <button onClick={onClose} className="flex-1 h-11 rounded-xl border border-[#D5DEEF] text-[#556686] text-sm font-semibold hover:bg-[#F1F5FD]">ביטול</button>
          <button onClick={() => valid && onSave(f)} disabled={!valid}
            className={"flex-1 h-11 rounded-xl text-sm font-bold transition-all " + (valid ? "bg-[#1D4ED8] text-white hover:bg-[#1A44BC] active:scale-95" : "bg-[#E8EDF6] text-[#9AA8C2] cursor-not-allowed")}>
            {isEdit ? "שמור שינויים" : "הוסף שחקן"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Main() {
  const [players, setPlayers] = useState(SEED);
  const [loading, setLoading] = useState(true);

  const loadedOk = useRef(false);   // never save before a successful load
  const dirty = useRef(false);      // local edits not yet saved
  const saving = useRef(false);
  const [errorMsg, setErrorMsg] = useState("");

  const refresh = useCallback(async (initial = false) => {
    if (!initial && (dirty.current || saving.current)) return;
    const res = await storage.load();
    if (!res.ok) {
      if (initial) setErrorMsg("לא ניתן להתחבר לשרת. השינויים לא יישמרו עד שהחיבור יחזור (" + res.error + ")");
      setLoading(false);
      return;
    }
    if (res.data.length === 0 && initial) {
      loadedOk.current = true; // empty DB: first save will seed it
      setPlayers([...SEED]);
    } else if (res.data.length > 0) {
      loadedOk.current = true;
      skipNext.current = true;
      setPlayers(res.data);
    }
    setErrorMsg(e => e.startsWith("לא ניתן") ? "" : e);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh(true);
    const onVis = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVis);
    const iv = setInterval(() => refresh(), 30000);
    return () => { document.removeEventListener("visibilitychange", onVis); clearInterval(iv); };
  }, [refresh]);
  const [tab, setTab] = useState("roster");
  const [teamSize, setTeamSize] = useState(5);
  const [criteria, setCriteria] = useState("ציון משוקלל");
  const [options, setOptions] = useState(null);
  const [optionMode, setOptionMode] = useState("");
  const [numLevels, setNumLevels] = useState(2);
  const [modal, setModal] = useState(null);
  const [lastSaved, setLastSaved] = useState(storage.lastSaved());
  const [syncMsg, setSyncMsg] = useState("");
  const skipNext = useRef(false);
  const [status, setStatus] = useState("");            // "", pending, saving, ok, error
  const [undo, setUndo] = useState(null);              // { player, timer }
  const [splits, setSplits] = useState([]);
  const [splitMsg, setSplitMsg] = useState("");
  const fileRef = useRef(null);

  const loadSplits = useCallback(async () => { const d = await storage.listSplits(); if (d) setSplits(d); }, []);
  useEffect(() => { loadSplits(); }, [loadSplits]);

  useEffect(() => {
    if (skipNext.current) { skipNext.current = false; return; }
    if (!loadedOk.current) return;
    dirty.current = true; setStatus("pending");
    const timer = setTimeout(async () => {
      saving.current = true; setStatus("saving");
      const ok = await storage.save(players);
      saving.current = false;
      setStatus(ok ? "ok" : "error");
      if (ok) { dirty.current = false; setLastSaved(new Date().toISOString()); setErrorMsg(e => e.startsWith("השמירה") ? "" : e); }
      else setErrorMsg("השמירה נכשלה (" + storage.lastError + ") - בדוק חיבור ולחץ סנכרן");
    }, 1000);
    return () => clearTimeout(timer);
  }, [players]);

  const handleSync = useCallback(async () => {
    if (!loadedOk.current) { setSyncMsg("אין חיבור"); setTimeout(() => setSyncMsg(""), 2500); return; }
    setSyncMsg("שומר...");
    saving.current = true; setStatus("saving");
    const ok = await storage.save(players);
    saving.current = false;
    setStatus(ok ? "ok" : "error");
    if (ok) {
      dirty.current = false;
      setLastSaved(new Date().toISOString());
      setSyncMsg("סונכרן");
    } else {
      setSyncMsg("שגיאה!");
    }
    setTimeout(() => setSyncMsg(""), 2500);
  }, [players]);

  const presentCount = players.filter(p => p.present).length;

  const togglePresent = id => setPlayers(ps => ps.map(p => p.id === id ? { ...p, present: !p.present } : p));

  const handleAdd = form => { setPlayers(ps => [...ps, { ...form, id: Date.now(), present: true }]); setModal(null); };
  const handleEdit = form => { setPlayers(ps => ps.map(p => p.id === form.id ? form : p)); setModal(null); };
  const handleDelete = id => {
    const player = players.find(p => p.id === id);
    if (!player) return;
    setPlayers(ps => ps.filter(p => p.id !== id));
    if (undo?.timer) clearTimeout(undo.timer);
    const timer = setTimeout(() => setUndo(null), 8000);
    setUndo({ player, timer });
  };
  const handleUndo = () => {
    if (!undo) return;
    clearTimeout(undo.timer);
    setPlayers(ps => ps.some(p => p.id === undo.player.id) ? ps : [...ps, undo.player]);
    setUndo(null);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ app: "coachboard", exportedAt: new Date().toISOString(), players }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "coachboard-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const handleImport = async e => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const obj = JSON.parse(await file.text());
      const list = Array.isArray(obj) ? obj : obj.players;
      if (!Array.isArray(list) || !list.length || !list.every(p => p && p.id != null && typeof p.firstName === "string")) throw new Error("bad");
      if (!confirm("לשחזר " + list.length + " שחקנים מהגיבוי? הרשימה הנוכחית תוחלף.")) return;
      setPlayers(list.map(p => ({ ...p, height: normHeight(p.height) })));
    } catch { setErrorMsg("קובץ הגיבוי אינו תקין."); }
  };

  const splitLabel = () => optionMode === "full" ? "כל הנבחרת - חמישיות"
    : optionMode === "levels" ? (numLevels + " רמות") : (teamSize + "x" + teamSize + " - " + criteria);
  const handleShare = () => {
    window.open("https://wa.me/?text=" + encodeURIComponent(splitToText(options, optionMode, splitLabel())), "_blank");
  };
  const handleSaveSplit = async () => {
    const name = prompt("שם לחלוקה (למשל: אימון יום ג'):", splitLabel() + " " + new Date().toLocaleDateString("he-IL"));
    if (!name) return;
    const ok = await storage.addSplit(name, optionMode, splitLabel(), options);
    setSplitMsg(ok ? "החלוקה נשמרה" : "השמירה נכשלה (האם נוצרה הטבלה saved_splits?)");
    setTimeout(() => setSplitMsg(""), 3000);
    if (ok) loadSplits();
  };
  const handleLoadSplit = sp => { setOptions(sp.data); setOptionMode(sp.mode); setTab("teams"); };
  const handleDeleteSplit = async sp => {
    if (!confirm("למחוק את החלוקה השמורה \"" + sp.name + "\"?")) return;
    if (await storage.deleteSplit(sp.id)) loadSplits();
  };


  const handleGenerateLevels = () => {
    const present = players.filter(p => p.present);
    const result = generateLevels(present, numLevels);
    if (!result) { setErrorMsg("אין מספיק שחקנים נוכחים."); return; }
    setErrorMsg("");
    setOptions(result);
    setOptionMode("levels");
    setTab("teams");
  };

  const handleGenerate = () => {
    const present = players.filter(p => p.present);
    const result = generateTwoOptions(present, teamSize, criteria);
    if (!result) { setErrorMsg("אין מספיק שחקנים נוכחים. נדרשים לפחות " + (teamSize * 2) + "."); return; }
    setErrorMsg("");
    setOptions(result);
    setOptionMode("present");
    setTab("teams");
  };

  const handleGenerateFull = () => {
    const present = players.filter(p => p.present);
    const result = generateFullSquadOptions(present);
    if (!result) { setErrorMsg("לא נמצאו חמישיות עם ניקוד 12-14 מהשחקנים הנוכחים."); return; }
    setErrorMsg("");
    setOptions(result);
    setOptionMode("full");
    setTab("teams");
  };

  const fmtTime = iso => iso ? new Date(iso).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" }) : "-";

  const card = "bg-white border border-[#E1E8F5] rounded-2xl";
  const statusText = status === "saving" ? "שומר..." : status === "pending" ? "ממתין לשמירה" : status === "error" ? "לא מסונכרן!" : !loadedOk.current ? "אין חיבור" : "מסונכרן" + (lastSaved ? " " + fmtTime(lastSaved) : "");
  const statusBad = status === "error" || (!loadedOk.current && status !== "saving");

  const savedList = splits.length > 0 ? (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <span className="text-sm font-bold text-[#556686]">חלוקות שמורות</span>
        <div className="flex-1 h-px bg-[#DCE5F5]" />
      </div>
      {splits.map(sp => (
        <div key={sp.id} className={card + " flex items-center gap-3 px-3.5 py-3"}>
          <button onClick={() => handleLoadSplit(sp)} className="flex items-center gap-3 flex-1 min-w-0 text-right">
            <span className="w-9 h-9 rounded-xl bg-[#EAF1FF] text-[#1D4ED8] flex items-center justify-center flex-shrink-0"><IcoBookmark size={18} /></span>
            <span className="min-w-0">
              <span className="block text-[14.5px] font-bold truncate">{sp.name}</span>
              <span className="block text-xs text-[#556686] mt-0.5">{sp.label}</span>
            </span>
          </button>
          <button onClick={() => handleDeleteSplit(sp)} aria-label="מחיקת חלוקה" className="w-9 h-9 rounded-xl text-[#556686] hover:bg-[#FEF2F2] hover:text-[#B42318] flex items-center justify-center"><IcoTrash /></button>
        </div>
      ))}
    </div>
  ) : (
    <div className="text-center text-sm text-[#556686] py-10">אין עדיין חלוקות שמורות.<br />חלק לקבוצות ולחץ "שמור חלוקה".</div>
  );

  const teamCard = (team, ti) => {
    const col = TEAM_STYLES[ti % TEAM_STYLES.length];
    return (
      <div key={team.id} className={"bg-white border rounded-2xl overflow-hidden shadow-sm " + col.border}>
        <div className={"px-3.5 py-3 " + col.head}>
          <div className="font-extrabold text-[15px]">{col.name}</div>
          <div className={"flex items-center justify-between text-xs mt-1 " + col.muted}>
            <span>ציון כולל <b className={col.strong}>{team.ratingTotal}</b></span>
            <span>גבוהים <b className={col.strong}>{team.players.filter(p => p.height === "גבוה").length}</b></span>
          </div>
        </div>
        <div className="divide-y divide-[#EDF1F9]">
          {team.players.map(p => (
            <div key={p.id} className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-[13.5px] font-semibold truncate">{p.firstName} {p.lastName}</span>
              {p.height === "גבוה" && <span className="text-[10.5px] font-extrabold px-1.5 rounded bg-[#1D4ED8] text-white">ג</span>}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div dir="rtl" className="min-h-screen text-[#0F1B3D] bg-[#F3F6FC]" style={{ fontFamily: "'Heebo', system-ui, sans-serif" }}>
      {loading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#F3F6FC]">
          <div className="text-[#556686] text-sm animate-pulse">טוען נתונים...</div>
        </div>
      )}

      {/* Header */}
      <div className="sticky top-0 z-40 bg-white border-b border-[#E1E8F5]">
        <div className="max-w-2xl mx-auto px-4 py-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center flex-shrink-0"><IcoBall /></div>
          <div className="flex-1 min-w-0">
            <div className="text-lg font-extrabold text-[#0B2A6F] leading-tight">מנהל קבוצות</div>
            <div className="text-[12.5px] text-[#556686] mt-0.5">{presentCount} נוכחים מתוך {players.length}</div>
          </div>
          <button onClick={handleSync} className={"flex items-center gap-2 h-9 px-3 rounded-full text-[12.5px] font-bold border active:scale-95 transition-all " + (statusBad ? "border-[#F3C9C9] bg-[#FEF2F2] text-[#B42318]" : "border-[#CFE0FF] bg-[#EAF1FF] text-[#1D4ED8]")}>
            <span className={"w-2 h-2 rounded-full " + (statusBad ? "bg-[#B42318]" : "bg-[#1D4ED8]")} />
            {syncMsg || statusText}
          </button>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 pt-4 pb-28 space-y-3">

        {errorMsg && (
          <div className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#B42318] border border-[#F3C9C9] bg-[#FEF2F2] flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg("")} aria-label="סגירה" className="text-[#B42318]/70 hover:text-[#B42318]"><IcoClose /></button>
          </div>
        )}

        {tab === "roster" && (
          <>
            <div className={card + " p-4 space-y-3 shadow-[0_8px_24px_rgba(29,78,216,0.06)]"}>
              <div className="text-[13px] font-bold text-[#556686]">חלוקה חדשה</div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex gap-1.5">
                  {[3,4,5].map(n => (
                    <button key={n} onClick={() => setTeamSize(n)}
                      className={"h-9 min-w-[48px] rounded-[10px] text-[13px] " + (teamSize === n ? "border border-[#1D4ED8] bg-[#1D4ED8] text-white font-bold" : chipOff)}>
                      {n}x{n}
                    </button>
                  ))}
                </div>
                <div className="w-px h-5 bg-[#E1E8F5]" />
                <div className="flex gap-1.5 flex-wrap">
                  {Object.keys(CRITERIA_KEY).map(c => (
                    <button key={c} onClick={() => setCriteria(c)}
                      className={"h-9 px-3 rounded-[10px] text-[13px] " + (criteria === c ? chipOn : chipOff)}>{c}</button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={handleGenerate} className="flex-1 h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1A44BC] text-white text-[15px] font-extrabold shadow-[0_6px_16px_rgba(29,78,216,0.28)] active:scale-95 transition-all">חלק לקבוצות</button>
                <button onClick={handleGenerateFull} className="flex-1 h-[46px] rounded-xl border border-[#1D4ED8] bg-white text-[#1D4ED8] text-sm font-bold hover:bg-[#F3F7FF] active:scale-95 transition-all">כל הנבחרת</button>
              </div>
              <div className="flex items-center gap-2 border-t border-[#EDF1F9] pt-3">
                <span className="flex-1 text-[13px] font-semibold text-[#33466E]">חלוקה לפי רמות</span>
                <div className="flex gap-1.5">
                  {[2, 3].map(n => (
                    <button key={n} onClick={() => setNumLevels(n)}
                      className={"w-10 h-9 rounded-[10px] text-[13px] " + (numLevels === n ? chipOn : chipOff)}>{n}</button>
                  ))}
                </div>
                <button onClick={handleGenerateLevels} className="h-9 px-4 rounded-[10px] bg-[#0B2A6F] text-white text-[13px] font-bold active:scale-95 transition-all">חלק</button>
              </div>
            </div>

            <div className="flex gap-2">
              <button onClick={() => setPlayers(ps => ps.map(p => ({ ...p, present: true })))}
                className="flex-1 h-10 rounded-xl border border-[#D5DEEF] bg-white text-[#1D4ED8] text-[13px] font-bold active:scale-95 transition-all">סמן הכל נוכח</button>
              <button onClick={() => setPlayers(ps => ps.map(p => ({ ...p, present: false })))}
                className="flex-1 h-10 rounded-xl border border-[#D5DEEF] bg-white text-[#556686] text-[13px] font-semibold active:scale-95 transition-all">נקה הכל</button>
              <button onClick={() => setModal("add")}
                className="flex-1 h-10 rounded-xl border border-dashed border-[#9DB6EA] bg-[#F8FAFF] text-[#1D4ED8] text-[13px] font-bold active:scale-95 transition-all">+ שחקן</button>
            </div>

            <div className="flex justify-between text-[12.5px] text-[#556686] px-0.5">
              <span>סה"כ שחקנים: <b className="text-[#0F1B3D]">{players.length}</b></span>
              <span>נוכחים: <b className="text-[#1D4ED8]">{presentCount}</b></span>
            </div>

            <div className={card + " overflow-hidden divide-y divide-[#EDF1F9]"}>
              {[...players].sort((a, b) => a.position - b.position).map(p => (
                <div key={p.id} onClick={() => togglePresent(p.id)}
                  className={"flex items-center gap-2.5 px-3 py-2 cursor-pointer select-none transition-opacity " + (p.present ? "" : "opacity-60")}>
                  {p.present
                    ? <div className="w-[26px] h-[26px] rounded-full bg-[#1D4ED8] text-white flex items-center justify-center flex-shrink-0"><IcoCheck /></div>
                    : <div className="w-[26px] h-[26px] rounded-full border-2 border-[#C9D5EC] flex-shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[14.5px] font-bold leading-snug truncate">{p.firstName} {p.lastName}</span>
                      <span className={"text-[10.5px] font-bold px-1.5 py-px rounded-md flex-shrink-0 " + heightTag(p.height)}>{p.height}</span>
                    </div>
                    <div className="text-[11.5px] text-[#556686] leading-snug">
                      קליעה <b className="text-[#0F1B3D]">{p.shooting}</b> · מהירות <b className="text-[#0F1B3D]">{p.speed}</b> · הובלה <b className="text-[#0F1B3D]">{p.playmaking}</b>
                    </div>
                  </div>
                  <div className={"text-xl font-extrabold min-w-[34px] text-center " + (p.present ? "text-[#1D4ED8]" : "text-[#556686]")}>{weightedScore(p)}</div>
                  <button onClick={e => { e.stopPropagation(); setModal(p); }} aria-label="עריכה"
                    className="w-9 h-9 rounded-[10px] text-[#556686] hover:bg-[#F1F5FD] flex items-center justify-center"><IcoEdit /></button>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button onClick={handleExport} className="flex-1 h-10 rounded-xl border border-[#D5DEEF] bg-white text-[#556686] text-xs font-bold active:scale-95 transition-all">גיבוי לקובץ</button>
              <button onClick={() => fileRef.current?.click()} className="flex-1 h-10 rounded-xl border border-[#D5DEEF] bg-white text-[#556686] text-xs font-bold active:scale-95 transition-all">שחזור מגיבוי</button>
              <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={handleImport} />
            </div>
          </>
        )}

        {tab === "teams" && (
          <div className="space-y-4">
            {!options ? (
              <div className="text-center py-16 space-y-4">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-[#EAF1FF] text-[#1D4ED8] flex items-center justify-center"><IcoSplit /></div>
                <div className="text-[#556686] text-sm leading-relaxed">טרם חולקו קבוצות.<br />עבור לרשימת השחקנים ולחץ "חלק לקבוצות".</div>
                <button onClick={() => setTab("roster")} className="px-6 h-11 rounded-xl bg-[#1D4ED8] text-white text-sm font-bold active:scale-95 transition-all">לרשימת השחקנים</button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <button onClick={handleShare} className="flex-1 h-[42px] rounded-xl bg-[#1D4ED8] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-[0_6px_16px_rgba(29,78,216,0.25)] active:scale-95 transition-all"><IcoShare />שתף בוואטסאפ</button>
                  <button onClick={handleSaveSplit} className="flex-1 h-[42px] rounded-xl border border-[#1D4ED8] bg-white text-[#1D4ED8] text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition-all"><IcoBookmark size={18} />שמור חלוקה</button>
                </div>
                {splitMsg && <div className="text-center text-xs text-[#556686]">{splitMsg}</div>}
                <div className="flex items-center justify-between">
                  <div className="text-[13px] font-semibold text-[#556686]">
                    {optionMode === "full" ? "כל הנבחרת - חמישיות (ניקוד 12-14)" : optionMode === "levels" ? (numLevels + " רמות לפי ציון כללי") : (teamSize + " שחקנים - " + criteria)}
                  </div>
                  <button onClick={() => setOptions(null)} className="text-xs font-semibold text-[#556686] hover:text-[#1D4ED8]">נקה</button>
                </div>

                {optionMode === "levels" ? (
                  <div className="space-y-3">
                    {options.map((group, i) => {
                      const col = TEAM_STYLES[i % TEAM_STYLES.length];
                      return (
                        <div key={i} className={"bg-white border rounded-2xl overflow-hidden shadow-sm " + col.border}>
                          <div className={"px-4 py-3 flex items-center justify-between " + col.head}>
                            <div className="flex items-center gap-2"><span className="font-extrabold text-[15px]">{LEVEL_NAMES[i] || ("רמה " + (i + 1))}</span><span className={"text-xs " + col.muted}>{group.length} שחקנים</span></div>
                            <span className={"text-xs " + col.muted}>ציון ממוצע <b className={col.strong}>{(group.reduce((a, p) => a + weightedScore(p), 0) / group.length).toFixed(2)}</b></span>
                          </div>
                          <div className="divide-y divide-[#EDF1F9]">
                            {group.map(p => (
                              <div key={p.id} className="flex items-center justify-between px-4 py-2.5">
                                <span className="text-sm font-semibold">{p.firstName} {p.lastName}</span>
                                <span className="text-lg font-extrabold text-[#1D4ED8]">{p.rating}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : optionMode === "full" ? (
                  <div className="grid grid-cols-2 gap-3">
                    {options.map((five, i) => {
                      const col = TEAM_STYLES[i % TEAM_STYLES.length];
                      return (
                        <div key={five.id} className={"bg-white border rounded-2xl overflow-hidden shadow-sm " + col.border}>
                          <div className={"px-3.5 py-3 " + col.head}>
                            <div className="font-extrabold text-[15px]">חמישייה {i + 1}</div>
                            <div className={"flex items-center justify-between text-xs mt-1 " + col.muted}>
                              <span>ציון כולל <b className={col.strong}>{five.ratingTotal}</b></span>
                              <span>ניקוד <b className={col.strong}>{five.posTotal}</b></span>
                            </div>
                          </div>
                          <div className="divide-y divide-[#EDF1F9]">
                            {five.players.map(p => (
                              <div key={p.id} className="flex items-center justify-between px-3.5 py-2.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-[13px] font-semibold truncate">{p.firstName} {p.lastName}</span>
                                  {p.height === "גבוה" && <span className="text-[10.5px] font-extrabold px-1.5 rounded bg-[#1D4ED8] text-white">ג</span>}
                                </div>
                                <span className="text-xs font-extrabold text-[#1D4ED8]">{p.position}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  options.map((teams, optIdx) => (
                    <div key={optIdx} className="space-y-2.5">
                      <div className="flex items-center gap-3">
                        <span className="text-[13px] font-extrabold text-[#0B2A6F]">אפשרות {optIdx + 1}</span>
                        <div className="flex-1 h-px bg-[#DCE5F5]" />
                      </div>
                      <div className="grid gap-2.5" style={{ gridTemplateColumns: "repeat(" + teams.length + ", minmax(0, 1fr))" }}>
                        {teams.map((team, ti) => teamCard(team, ti))}
                      </div>
                    </div>
                  ))
                )}
              </>
            )}
          </div>
        )}

        {tab === "saved" && savedList}
      </div>

      {/* Bottom navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E1E8F5]">
        <div className="max-w-2xl mx-auto h-[72px] px-6 flex items-center justify-around">
          {[["roster", "שחקנים", <IcoPlayers />], ["teams", "חלוקה", <IcoSplit />], ["saved", "שמורות", <IcoBookmark />]].map(([key, label, icon]) => (
            <button key={key} onClick={() => setTab(key)}
              className={"flex flex-col items-center gap-0.5 min-w-[64px] text-[11.5px] " + (tab === key ? "text-[#1D4ED8] font-bold" : "text-[#556686] font-semibold")}>
              {icon}{label}
            </button>
          ))}
        </div>
      </nav>

      {undo && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 px-4 py-2.5 rounded-xl bg-[#0B2A6F] text-white text-sm shadow-xl">
          <span>{undo.player.firstName} {undo.player.lastName} נמחק</span>
          <button onClick={handleUndo} className="font-extrabold text-[#9DC0FF]">בטל</button>
        </div>
      )}

      {modal === "add" && <PlayerModal onClose={() => setModal(null)} onSave={handleAdd} />}
      {modal && modal !== "add" && <PlayerModal player={modal} onClose={() => setModal(null)} onSave={handleEdit} onDelete={id => { handleDelete(id); setModal(null); }} />}
    </div>
  );
}

export default function App() {
  useEffect(() => {
    if (!document.getElementById("heebo-font")) {
      const l = document.createElement("link");
      l.id = "heebo-font"; l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;600;700;800&display=swap";
      document.head.appendChild(l);
    }
  }, []);
  return <Main />;
}
