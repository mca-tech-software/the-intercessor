/* ==========================================================================
   The Intercessor (v18) - Offline-First Prayer Journal PWA
   ========================================================================== */

const APP_VERSION = 18;
const STORAGE_KEY = 'the_intercessor_data_v1';

const THEMES = [
  { id: 'christmas', name: 'Christmas', swatch: 'linear-gradient(135deg, #0b261c, #143f2d, #d4a33b)', themeColor: '#0b261c' },
  { id: 'autumn-leaves', name: 'Autumn Leaves', swatch: 'linear-gradient(135deg, #7c2d12, #d97706, #fef3c7)', themeColor: '#7c2d12' },
  { id: 'winter-snow', name: 'Winter Snow', swatch: 'linear-gradient(135deg, #1e3a5f, #3b6998, #93b5d4)', themeColor: '#1e3a5f' },
  { id: 'spring-meadow', name: 'Spring Meadow', swatch: 'linear-gradient(135deg, #bae6fd, #d9f99d, #86efac)', themeColor: '#1d6f42' },
  { id: 'summer-sky', name: 'Summer Sky', swatch: 'linear-gradient(135deg, #0284c7, #38bdf8, #e0f2fe)', themeColor: '#0284c7' },
  { id: 'morning-sunrise', name: 'Morning Sunrise', swatch: 'linear-gradient(135deg, #fce3c8, #f5b992, #84a5c7)', themeColor: '#2c4c8a' },
  { id: 'starry-night', name: 'Starry Night', swatch: 'linear-gradient(135deg, #070d1f, #101d3b, #6ea1ff)', themeColor: '#070d1f' },
  { id: 'classic-parchment', name: 'Classic Parchment', swatch: 'linear-gradient(135deg, #f4ece0, #e9dcc7)', themeColor: '#6e4f28' }
];

const DEFAULT_STATE = {
  version: APP_VERSION,
  groups: [],
  prayers: [],
  thanks: [],
  settings: {
    theme: 'morning-sunrise',
    motionEnabled: true,
    showElapsedCounter: true,
    prayFontSize: 19,
    thanksFontSize: 18,
    neglectedDays: 14
  }
};

// Runtime flags MUST be declared before loadState() runs
let needsMigrationSave = false;
let stateLoadFailed = false;
let userApprovedUpdate = false;
let activeTab = 'groups';
let activeGroupId = null;
let groupFilter = 'active';
const expandedAdditional = new Set();
const expandedAnswered = new Set();
const expandedParentInfo = new Set();
const expandedChildren = new Set();
const expandedChildInfo = new Set();
const expandedGrandchildren = new Set();
const expandedChildAdditional = new Set();
const expandedGrandchildAdditional = new Set();
const showAnsweredAdditional = new Set();
const showAnsweredChildAdditional = new Set();
const showAnsweredGrandchildAdditional = new Set();
let currentPrayNowChildId = null;
let currentPrayNowGrandchildId = null;
let savedScrollY = 0;
let pendingImportData = null;
let pendingThanksImport = null;
let swRegistration = null;
let answeredArchiveGroupId = null;
let groupReorderMode = false;
let groupJumpOpen = false;
let groupDetailShelfOpen = false;
let groupsDirReorderMode = false;
let groupsDirJumpOpen = false;
let groupsDirShelfOpen = false;
let priorityReorderMode = false;
let priorityJumpOpen = false;
let priorityShelfOpen = false;
let neglectedReorderMode = false;
let neglectedJumpOpen = false;
let neglectedShelfOpen = false;
let answeredGroupsReorderMode = false;
let answeredItemsReorderMode = false;
let answeredJumpOpen = false;
let answeredShelfOpen = false;
let thanksReorderMode = false;
let currentPrayNowPrayerId = null;
let prayNowShowAnsweredLines = false;

let state = loadState();

// Voice Dictation State
let activeRecognition = null;
let activeMicTargetId = null;
let activeMicModalId = null;
let isApplyingSpeech = false;
let dictationBaseBefore = '';
let dictationBaseAfter = '';
let dictationCommittedSegment = '';
const lastCursorPositions = new Map();
const activeDictationTargets = new Map();

// ==========================================================================
// Persistence & Helpers
// ==========================================================================

function normalizeThanksItem(item) {
  if (typeof item === 'string') {
    return { id: uid(), text: item.trim() };
  }
  return {
    id: (item && item.id) || uid(),
    text: String((item && item.text) || '').trim()
  };
}

function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    const rawPrayers = Array.isArray(parsed.prayers) ? parsed.prayers : [];
    const rawThanks = Array.isArray(parsed.thanks) ? parsed.thanks : [];
    // If upgrading from an earlier version (prayers lack lastPrayedDate), start neglected clock from today and persist once
    if (rawPrayers.some((p) => !isValidDateStr(p.lastPrayedDate))) {
      needsMigrationSave = true;
    }
    return {
      version: APP_VERSION,
      groups: Array.isArray(parsed.groups) ? parsed.groups.map(normalizeGroup) : [],
      prayers: rawPrayers.map((p, idx) => normalizePrayer(p, idx)),
      thanks: rawThanks.map(normalizeThanksItem).filter((t) => t.text.length > 0),
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {})
      }
    };
  } catch (err) {
    console.error('Failed to load state:', err);
    if (raw) {
      stateLoadFailed = true;
    }
    return structuredClone(DEFAULT_STATE);
  }
}

function normalizeGroup(g) {
  return {
    id: g.id || uid(),
    title: String(g.title || 'General'),
    createdAt: isValidDateStr(g.createdAt) ? g.createdAt : todayStr(),
    sortMode: ['custom', 'newest', 'alpha'].includes(g.sortMode) ? g.sortMode : 'newest'
  };
}

function normalizeAdditionalRequest(a) {
  return {
    id: (a && a.id) || uid(),
    date: isValidDateStr(a && a.date) ? a.date : todayStr(),
    text: String((a && a.text) || ''),
    isAnswered: Boolean(a && a.isAnswered),
    answeredDate: isValidDateStr(a && a.answeredDate) ? a.answeredDate : ''
  };
}

function normalizeGrandchild(gc) {
  return {
    id: (gc && gc.id) || uid(),
    name: String((gc && gc.name) || 'Child').trim() || 'Child',
    birthday: String((gc && gc.birthday) || '').trim(),
    note: String((gc && gc.note) || '').trim(),
    isAnswered: Boolean(gc && gc.isAnswered),
    answeredDate: isValidDateStr(gc && gc.answeredDate) ? gc.answeredDate : '',
    additionalRequests: Array.isArray(gc && gc.additionalRequests)
      ? gc.additionalRequests.map(normalizeAdditionalRequest)
      : []
  };
}

function normalizeChild(c) {
  let grandchildren = [];
  if (c && Array.isArray(c.grandchildren)) {
    grandchildren = c.grandchildren.map(normalizeGrandchild);
  } else if (c && typeof c.theirChildren === 'string' && c.theirChildren.trim()) {
    // Carry over any plain-text "Their Children" entries from v6 into structured grandchild items
    const lines = c.theirChildren
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    grandchildren = lines.map((line) => ({
      id: uid(),
      name: line,
      birthday: '',
      note: '',
      isAnswered: false,
      answeredDate: '',
      additionalRequests: []
    }));
    needsMigrationSave = true;
  }

  return {
    id: (c && c.id) || uid(),
    name: String((c && c.name) || 'Child').trim() || 'Child',
    birthday: String((c && c.birthday) || '').trim(),
    spouseName: String((c && c.spouseName) || '').trim(),
    spouseBirthday: String((c && c.spouseBirthday) || '').trim(),
    prayerText: String((c && c.prayerText) || ''),
    isAnswered: Boolean(c && c.isAnswered),
    answeredDate: isValidDateStr(c && c.answeredDate) ? c.answeredDate : '',
    additionalRequests: Array.isArray(c && c.additionalRequests)
      ? c.additionalRequests.map(normalizeAdditionalRequest)
      : [],
    grandchildren
  };
}

function normalizePrayer(p, idx = 0) {
  return {
    id: p.id || uid(),
    groupId: p.groupId || '',
    title: String(p.title || 'Untitled Prayer'),
    personName: String(p.personName || '').trim(),
    birthday: String(p.birthday || '').trim(),
    spouseName: String(p.spouseName || '').trim(),
    spouseBirthday: String(p.spouseBirthday || '').trim(),
    dateCreated: isValidDateStr(p.dateCreated) ? p.dateCreated : todayStr(),
    elapsedStartDate: isValidDateStr(p.elapsedStartDate) ? p.elapsedStartDate : '',
    lastPrayedDate: isValidDateStr(p.lastPrayedDate) ? p.lastPrayedDate : todayStr(),
    groupOrder: Number.isFinite(Number(p.groupOrder)) ? Number(p.groupOrder) : idx,
    priorityOrder: Number.isFinite(Number(p.priorityOrder)) ? Number(p.priorityOrder) : idx,
    neglectedOrder: p.neglectedOrder !== null && p.neglectedOrder !== undefined && Number.isFinite(Number(p.neglectedOrder)) ? Number(p.neglectedOrder) : null,
    text: String(p.text || ''),
    isPriority: Boolean(p.isPriority),
    hideElapsed: Boolean(p.hideElapsed),
    isAnswered: Boolean(p.isAnswered),
    answeredDate: isValidDateStr(p.answeredDate) ? p.answeredDate : '',
    children: Array.isArray(p.children) ? p.children.map(normalizeChild) : [],
    additionalRequests: Array.isArray(p.additionalRequests)
      ? p.additionalRequests.map(normalizeAdditionalRequest)
      : [],
    answeredPrayers: Array.isArray(p.answeredPrayers)
      ? p.answeredPrayers.map((ans) => ({
          id: ans.id || uid(),
          title: String(ans.title || p.title || 'Answered Prayer'),
          dateAnswered: isValidDateStr(ans.dateAnswered) ? ans.dateAnswered : todayStr(),
          explanation: String(ans.explanation || ''),
          linkedLineIndex: Number.isInteger(ans.linkedLineIndex) ? ans.linkedLineIndex : null,
          linkedLineBody: typeof ans.linkedLineBody === 'string' ? ans.linkedLineBody : '',
          linkedChildId: typeof ans.linkedChildId === 'string' ? ans.linkedChildId : '',
          linkedChildWhole: Boolean(ans.linkedChildWhole),
          linkedGrandchildId: typeof ans.linkedGrandchildId === 'string' ? ans.linkedGrandchildId : '',
          linkedGrandchildWhole: Boolean(ans.linkedGrandchildWhole),
          linkedAdditionalId: typeof ans.linkedAdditionalId === 'string' ? ans.linkedAdditionalId : '',
          answeredOrder: ans.answeredOrder !== null && ans.answeredOrder !== undefined && Number.isFinite(Number(ans.answeredOrder)) ? Number(ans.answeredOrder) : null
        }))
      : []
  };
}

function saveState() {
  if (stateLoadFailed) {
    showToast('Safety lock: existing saved data could not be read and was NOT overwritten.');
    return;
  }
  try {
    state.version = APP_VERSION;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Save failed:', err);
    showToast('Could not save data (storage may be full).');
  }
}

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
}

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isValidDateStr(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function parseLocalDate(dateStr) {
  if (!isValidDateStr(dateStr)) return new Date();
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatDisplayDate(dateStr) {
  if (!isValidDateStr(dateStr)) return dateStr || '';
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function calcElapsedDays(startStr, endStr) {
  const start = parseLocalDate(startStr);
  const end = endStr && isValidDateStr(endStr) ? parseLocalDate(endStr) : parseLocalDate(todayStr());
  const diffMs = end.getTime() - start.getTime();
  return Math.max(0, Math.round(diffMs / 86400000));
}

function formatElapsedLabel(prayer) {
  const startDate = isValidDateStr(prayer.elapsedStartDate) ? prayer.elapsedStartDate : prayer.dateCreated;
  if (prayer.isAnswered) {
    const endDate = prayer.answeredDate || (prayer.answeredPrayers[0] && prayer.answeredPrayers[0].dateAnswered) || todayStr();
    const days = calcElapsedDays(startDate, endDate);
    if (days === 0) return 'Answered same day';
    if (days === 1) return 'Answered in 1 day';
    return `Answered in ${days} days`;
  }
  const days = calcElapsedDays(startDate);
  if (days === 0) return 'Today (0 days)';
  if (days === 1) return '1 day elapsed';
  return `${days} days elapsed`;
}

function getNeglectedThreshold() {
  const n = parseInt(state.settings.neglectedDays, 10);
  if (!Number.isFinite(n) || n < 1) return 14;
  return Math.min(365, n);
}

function getDaysSincePrayed(prayer) {
  const refDate = isValidDateStr(prayer.lastPrayedDate) ? prayer.lastPrayedDate : todayStr();
  return calcElapsedDays(refDate);
}

function isPrayerNeglected(prayer) {
  if (prayer.isAnswered) return false;
  return getDaysSincePrayed(prayer) >= getNeglectedThreshold();
}

function getNextTopOrder(list, field) {
  if (!list.length) return 0;
  let minVal = Infinity;
  list.forEach((item) => {
    const v = Number(item[field]);
    if (Number.isFinite(v) && v < minVal) minVal = v;
  });
  return Number.isFinite(minVal) ? minVal - 1 : 0;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    el.classList.add('hidden');
  }, 2600);
}

function getGroupById(id) {
  return state.groups.find((g) => g.id === id) || null;
}

function getPrayerById(id) {
  return state.prayers.find((p) => p.id === id) || null;
}

// ==========================================================================
// Numbered List Parsing & Partial-Answer Formatting (v3)
// ==========================================================================

const ANSWERED_LINE_PREFIX_RE = /^(\s*)(\d+\.\s*)(?:✓\s*|\[✓\]\s*|\[Answered\]\s*)(.*)$/i;
const NUMBERED_LINE_RE = /^(\s*)(\d+)\.\s*(.*)$/;

function parseNumberedLines(text) {
  const lines = String(text || '').split(/\r?\n/);
  const items = [];
  lines.forEach((raw, idx) => {
    const ansMatch = ANSWERED_LINE_PREFIX_RE.exec(raw);
    if (ansMatch) {
      items.push({
        lineIndex: idx,
        indent: ansMatch[1],
        num: parseInt(ansMatch[2], 10),
        isAnswered: true,
        body: ansMatch[3].trim(),
        raw
      });
      return;
    }
    const numMatch = NUMBERED_LINE_RE.exec(raw);
    if (numMatch && numMatch[3].trim() !== '') {
      items.push({
        lineIndex: idx,
        indent: numMatch[1],
        num: parseInt(numMatch[2], 10),
        isAnswered: false,
        body: numMatch[3].trim(),
        raw
      });
    }
  });
  return items;
}

function markNumberedLineAnswered(text, lineIndex) {
  const lines = String(text || '').split(/\r?\n/);
  if (lineIndex < 0 || lineIndex >= lines.length) return text;
  const raw = lines[lineIndex];
  if (ANSWERED_LINE_PREFIX_RE.test(raw)) return text;
  const numMatch = NUMBERED_LINE_RE.exec(raw);
  if (!numMatch) return text;
  lines[lineIndex] = `${numMatch[1]}${numMatch[2]}. ✓ ${numMatch[3].trim()}`;
  return lines.join('\n');
}

function unmarkNumberedLineAnswered(text, ansRecord) {
  const lines = String(text || '').split(/\r?\n/);
  if (!ansRecord) return text;

  const stripLine = (idx) => {
    const m = ANSWERED_LINE_PREFIX_RE.exec(lines[idx]);
    if (!m) return false;
    lines[idx] = `${m[1]}${m[2]}${m[3]}`;
    return true;
  };

  // 1. Exact index match (v4 partial answers)
  if (Number.isInteger(ansRecord.linkedLineIndex) && ansRecord.linkedLineIndex >= 0 && ansRecord.linkedLineIndex < lines.length) {
    if (stripLine(ansRecord.linkedLineIndex)) {
      return lines.join('\n');
    }
  }

  // 2. Fallback match by stored body or answered title (handles edits & existing v3 partial answers)
  const targets = [ansRecord.linkedLineBody, ansRecord.title]
    .map((s) => String(s || '').trim().toLowerCase())
    .filter(Boolean);

  if (targets.length > 0) {
    for (let i = 0; i < lines.length; i++) {
      const m = ANSWERED_LINE_PREFIX_RE.exec(lines[i]);
      if (!m) continue;
      const bodyLower = m[3].trim().toLowerCase();
      const matched = targets.some(
        (t) => bodyLower === t || bodyLower.startsWith(t) || t.startsWith(bodyLower)
      );
      if (matched) {
        lines[i] = `${m[1]}${m[2]}${m[3]}`;
        return lines.join('\n');
      }
    }
  }

  return text;
}

function formatPrayerTextHtml(text, hideAnsweredLines) {
  const rawText = String(text || '');
  if (!rawText.trim()) return { html: '', answeredCount: 0, openCount: 0 };

  const lines = rawText.split(/\r?\n/);
  let answeredCount = 0;
  let openCount = 0;

  // Count answered vs open non-empty lines first
  lines.forEach((line) => {
    if (ANSWERED_LINE_PREFIX_RE.test(line)) answeredCount++;
    else if (line.trim() !== '') openCount++;
  });

  // Never hide everything if there are no open lines left
  const shouldHide = Boolean(hideAnsweredLines && openCount > 0);
  const rendered = [];

  lines.forEach((line) => {
    const ansMatch = ANSWERED_LINE_PREFIX_RE.exec(line);
    if (ansMatch) {
      if (shouldHide) return;
      const numLabel = ansMatch[1] + ansMatch[2];
      const body = ansMatch[3];
      rendered.push(
        `<span class="prayer-line answered-list-line"><span class="answered-check-mark" aria-hidden="true">&#10003;</span>${escapeHtml(numLabel)}${escapeHtml(body)}</span>`
      );
    } else if (line.trim() === '') {
      rendered.push(`<span class="prayer-line">&nbsp;</span>`);
    } else {
      rendered.push(`<span class="prayer-line">${escapeHtml(line)}</span>`);
    }
  });

  return { html: rendered.join(''), answeredCount, openCount };
}

// ==========================================================================
// Navigation, Collapsible Shelves, Jump Pills, Reorder & Rendering (v18)
// ==========================================================================

function closeAllViewShelves() {
  priorityShelfOpen = false;
  priorityJumpOpen = false;
  groupsDirShelfOpen = false;
  groupsDirJumpOpen = false;
  groupDetailShelfOpen = false;
  groupJumpOpen = false;
  neglectedShelfOpen = false;
  neglectedJumpOpen = false;
  answeredShelfOpen = false;
  answeredJumpOpen = false;
}

function syncShelfUI(btnId, shelfId, isOpen) {
  const btn = document.getElementById(btnId);
  const shelf = document.getElementById(shelfId);
  if (btn) btn.setAttribute('aria-expanded', String(Boolean(isOpen)));
  if (shelf) shelf.classList.toggle('hidden', !isOpen);
}

function scrollToAndHighlightElement(selector) {
  const el = document.querySelector(selector);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.classList.remove('highlight-jump');
  void el.offsetWidth;
  el.classList.add('highlight-jump');
}

function setActiveTab(tab) {
  activeTab = tab;
  closeAllViewShelves();
  if (tab !== 'priority') priorityReorderMode = false;
  if (tab !== 'groups') {
    groupReorderMode = false;
    groupsDirReorderMode = false;
  }
  if (tab !== 'neglected') neglectedReorderMode = false;
  if (tab !== 'answered') {
    answeredGroupsReorderMode = false;
    answeredItemsReorderMode = false;
  }

  const tabs = {
    priority: document.getElementById('tab-priority'),
    groups: document.getElementById('tab-groups'),
    neglected: document.getElementById('tab-neglected'),
    answered: document.getElementById('tab-answered')
  };
  const views = {
    priority: document.getElementById('view-priority'),
    groups: document.getElementById('view-groups'),
    neglected: document.getElementById('view-neglected'),
    answered: document.getElementById('view-answered')
  };

  Object.keys(tabs).forEach((k) => {
    if (tabs[k]) tabs[k].setAttribute('aria-selected', String(tab === k));
    if (views[k]) views[k].classList.toggle('hidden', tab !== k);
  });

  render();
}

function render() {
  updateTabBadges();
  if (activeTab === 'priority') {
    renderPriorityView();
  } else if (activeTab === 'neglected') {
    renderNeglectedView();
  } else if (activeTab === 'answered') {
    renderAnsweredArchive();
  } else {
    renderGroupsView();
  }
}

function updateTabBadges() {
  const priorityCount = state.prayers.filter((p) => p.isPriority && !p.isAnswered).length;
  const neglectedCount = state.prayers.filter((p) => isPrayerNeglected(p)).length;
  const thanksCount = Array.isArray(state.thanks) ? state.thanks.length : 0;
  let totalAnswers = 0;
  state.prayers.forEach((p) => {
    totalAnswers += (p.answeredPrayers || []).length;
  });
  document.getElementById('badge-priority').textContent = String(priorityCount);
  document.getElementById('badge-groups').textContent = String(state.groups.length);
  document.getElementById('badge-neglected').textContent = String(neglectedCount);
  document.getElementById('badge-answered').textContent = String(totalAnswers);
  document.getElementById('badge-thanks').textContent = String(thanksCount);
}

function sortPriorityPrayers(items) {
  return [...items].sort((a, b) => {
    const oa = Number.isFinite(Number(a.priorityOrder)) ? Number(a.priorityOrder) : 0;
    const ob = Number.isFinite(Number(b.priorityOrder)) ? Number(b.priorityOrder) : 0;
    if (oa !== ob) return oa - ob;
    return a.dateCreated > b.dateCreated ? -1 : a.dateCreated < b.dateCreated ? 1 : 0;
  });
}

function sortNeglectedPrayers(items) {
  return [...items].sort((a, b) => {
    const aHas = a.neglectedOrder !== null && a.neglectedOrder !== undefined && Number.isFinite(Number(a.neglectedOrder));
    const bHas = b.neglectedOrder !== null && b.neglectedOrder !== undefined && Number.isFinite(Number(b.neglectedOrder));
    if (aHas && bHas && Number(a.neglectedOrder) !== Number(b.neglectedOrder)) {
      return Number(a.neglectedOrder) - Number(b.neglectedOrder);
    }
    if (aHas !== bHas) return aHas ? -1 : 1;
    return getDaysSincePrayed(b) - getDaysSincePrayed(a);
  });
}

function sortAnsweredItems(items) {
  return [...items].sort((a, b) => {
    const aHas = a.answeredOrder !== null && a.answeredOrder !== undefined && Number.isFinite(Number(a.answeredOrder));
    const bHas = b.answeredOrder !== null && b.answeredOrder !== undefined && Number.isFinite(Number(b.answeredOrder));
    if (aHas && bHas && Number(a.answeredOrder) !== Number(b.answeredOrder)) {
      return Number(a.answeredOrder) - Number(b.answeredOrder);
    }
    if (aHas !== bHas) return aHas ? -1 : 1;
    return a.dateAnswered > b.dateAnswered ? -1 : a.dateAnswered < b.dateAnswered ? 1 : 0;
  });
}

function sortGroupPrayers(items, sortMode) {
  const list = [...items];
  if (sortMode === 'custom') {
    return list.sort((a, b) => {
      const oa = Number.isFinite(Number(a.groupOrder)) ? Number(a.groupOrder) : 0;
      const ob = Number.isFinite(Number(b.groupOrder)) ? Number(b.groupOrder) : 0;
      if (oa !== ob) return oa - ob;
      return a.dateCreated > b.dateCreated ? -1 : a.dateCreated < b.dateCreated ? 1 : 0;
    });
  }
  if (sortMode === 'alpha') {
    return list.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
  }
  // Default: 'newest' (active first, priority first, newest dateCreated)
  return list.sort((a, b) => {
    if (a.isAnswered !== b.isAnswered) return a.isAnswered ? 1 : -1;
    if (a.isPriority !== b.isPriority) return a.isPriority ? -1 : 1;
    return a.dateCreated > b.dateCreated ? -1 : a.dateCreated < b.dateCreated ? 1 : 0;
  });
}

function applyNewOrder(orderedIds, mode, groupId = null) {
  if (mode === 'priority') {
    orderedIds.forEach((id, idx) => {
      const p = getPrayerById(id);
      if (p) p.priorityOrder = idx;
    });
  } else if (mode === 'neglected') {
    orderedIds.forEach((id, idx) => {
      const p = getPrayerById(id);
      if (p) p.neglectedOrder = idx;
    });
  } else if (mode === 'groups-dir' || mode === 'answered-groups') {
    const byId = new Map(state.groups.map((g) => [g.id, g]));
    const placed = new Set();
    const reordered = [];
    orderedIds.forEach((id) => {
      const g = byId.get(id);
      if (g && !placed.has(id)) {
        reordered.push(g);
        placed.add(id);
      }
    });
    state.groups.forEach((g) => {
      if (!placed.has(g.id)) reordered.push(g);
    });
    state.groups = reordered;
  } else if (mode === 'answered-items') {
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    state.prayers.forEach((p) => {
      (p.answeredPrayers || []).forEach((ans) => {
        if (orderMap.has(ans.id)) {
          ans.answeredOrder = orderMap.get(ans.id);
        }
      });
    });
  } else {
    const group = getGroupById(groupId);
    if (group) group.sortMode = 'custom';
    // Keep any hidden (filtered-out) prayers in this group after the visible ordered items
    const visibleSet = new Set(orderedIds);
    const others = state.prayers
      .filter((p) => p.groupId === groupId && !visibleSet.has(p.id))
      .sort((a, b) => (a.groupOrder || 0) - (b.groupOrder || 0))
      .map((p) => p.id);
    const fullIds = [...orderedIds, ...others];
    fullIds.forEach((id, idx) => {
      const p = getPrayerById(id);
      if (p) p.groupOrder = idx;
    });
  }
  saveState();
  render();
}

function renderGenericReorderList(container, entries, options) {
  const {
    noun = 'items',
    onReorder,
    onDone,
    fullSpan = false
  } = options;

  container.innerHTML = '';
  const host = fullSpan ? document.createElement('div') : container;
  if (fullSpan) {
    host.className = 'reorder-list-fullspan';
    container.appendChild(host);
  }

  const banner = document.createElement('div');
  banner.className = 'reorder-banner';
  banner.innerHTML = `
    <span>Tap <strong>&#10514; Top</strong>, <strong>&uarr;</strong> / <strong>&darr;</strong>, or drag <strong>&#8942;&#8942;</strong> to arrange your ${escapeHtml(noun)}.</span>
    <button type="button" class="btn btn-primary btn-sm" data-done-reorder="true">Done Reordering</button>
  `;
  banner.querySelector('[data-done-reorder]').addEventListener('click', () => {
    if (typeof onDone === 'function') onDone();
  });
  host.appendChild(banner);

  let draggedId = null;
  const ids = entries.map((e) => e.id);

  entries.forEach((entry, idx) => {
    const row = document.createElement('div');
    row.className = 'reorder-row';
    row.draggable = true;
    row.dataset.reorderId = entry.id;

    row.innerHTML = `
      <div class="reorder-left">
        <span class="drag-handle" title="Drag to reorder" aria-hidden="true">&#8942;&#8942;</span>
        <span class="reorder-num">${idx + 1}.</span>
        <div class="reorder-info">
          <div class="reorder-title">${escapeHtml(entry.title)}</div>
          ${entry.subtitle ? `<div class="reorder-sub">${escapeHtml(entry.subtitle)}</div>` : ''}
        </div>
      </div>
      <div class="reorder-controls">
        <button type="button" class="btn btn-secondary reorder-btn" data-move="top" title="Move to Top" aria-label="Move to Top" ${idx === 0 ? 'disabled' : ''}>&#10514;</button>
        <button type="button" class="btn btn-secondary reorder-btn" data-move="up" title="Move Up" aria-label="Move Up" ${idx === 0 ? 'disabled' : ''}>&uarr;</button>
        <button type="button" class="btn btn-secondary reorder-btn" data-move="down" title="Move Down" aria-label="Move Down" ${idx === entries.length - 1 ? 'disabled' : ''}>&darr;</button>
      </div>
    `;

    row.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-move]');
      if (!btn || btn.disabled) return;
      const move = btn.dataset.move;
      const next = [...ids];
      if (move === 'top' && idx > 0) {
        const [moved] = next.splice(idx, 1);
        next.unshift(moved);
      } else if (move === 'up' && idx > 0) {
        [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      } else if (move === 'down' && idx < next.length - 1) {
        [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      } else {
        return;
      }
      onReorder(next);
    });

    row.addEventListener('dragstart', (e) => {
      draggedId = entry.id;
      row.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', entry.id);
      }
    });

    row.addEventListener('dragend', () => {
      draggedId = null;
      row.classList.remove('dragging');
      host.querySelectorAll('.reorder-row.drag-over').forEach((el) => el.classList.remove('drag-over'));
    });

    row.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (!draggedId || draggedId === entry.id) return;
      row.classList.add('drag-over');
    });

    row.addEventListener('dragleave', () => {
      row.classList.remove('drag-over');
    });

    row.addEventListener('drop', (e) => {
      e.preventDefault();
      row.classList.remove('drag-over');
      if (!draggedId || draggedId === entry.id) return;
      const fromIdx = ids.indexOf(draggedId);
      const toIdx = ids.indexOf(entry.id);
      if (fromIdx === -1 || toIdx === -1) return;
      const next = [...ids];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      onReorder(next);
    });

    host.appendChild(row);
  });
}

function renderReorderList(container, items, mode, groupId = null) {
  const entries = items.map((prayer) => {
    const group = getGroupById(prayer.groupId);
    const subParts = [];
    if ((mode === 'priority' || mode === 'neglected') && group) subParts.push(group.title);
    if (mode === 'neglected') {
      const d = getDaysSincePrayed(prayer);
      subParts.push(`${d} day${d === 1 ? '' : 's'} ago`);
    }
    if (prayer.isPriority && !prayer.isAnswered) subParts.push('★ Priority');
    if (prayer.isAnswered) subParts.push('Answered');
    subParts.push(formatDisplayDate(prayer.dateCreated));
    return {
      id: prayer.id,
      title: prayer.title,
      subtitle: subParts.join(' • ')
    };
  });

  renderGenericReorderList(container, entries, {
    noun: 'prayers',
    fullSpan: false,
    onReorder: (next) => applyNewOrder(next, mode, groupId),
    onDone: () => {
      if (mode === 'priority') priorityReorderMode = false;
      else if (mode === 'neglected') neglectedReorderMode = false;
      else groupReorderMode = false;
      render();
    }
  });
}

function renderPriorityView() {
  const container = document.getElementById('priority-list');
  const addBtn = document.getElementById('btn-priority-add-prayer');
  const reorderBtn = document.getElementById('btn-priority-reorder');
  const shelfBtn = document.getElementById('btn-toggle-priority-shelf');
  addBtn.classList.toggle('hidden', state.groups.length === 0);

  const items = sortPriorityPrayers(state.prayers.filter((p) => p.isPriority && !p.isAnswered));

  if (items.length < 2) {
    priorityReorderMode = false;
  }
  reorderBtn.classList.toggle('hidden', items.length < 2);
  reorderBtn.classList.toggle('btn-reorder-active', priorityReorderMode);
  reorderBtn.textContent = priorityReorderMode ? 'Done Reordering' : '↕ Reorder';

  const jumpRow = document.getElementById('priority-jump-row');
  const jumpToggle = document.getElementById('btn-toggle-priority-jump');
  const jumpLabel = document.getElementById('priority-jump-label');
  const jumpPills = document.getElementById('priority-jump-pills');
  const showJump = items.length > 0 && !priorityReorderMode;
  if (jumpRow && jumpToggle && jumpLabel && jumpPills) {
    jumpRow.classList.toggle('hidden', !showJump);
    if (!showJump) {
      priorityJumpOpen = false;
      jumpToggle.setAttribute('aria-expanded', 'false');
      jumpPills.classList.add('hidden');
      jumpPills.innerHTML = '';
    } else {
      jumpLabel.textContent = `Jump to Prayer (${items.length})`;
      jumpToggle.setAttribute('aria-expanded', String(priorityJumpOpen));
      jumpPills.classList.toggle('hidden', !priorityJumpOpen);
      jumpPills.innerHTML = items
        .map((p) => `<button type="button" class="prayer-jump-pill is-priority-pill" data-jump-priority-id="${escapeHtml(p.id)}" role="listitem"><span class="prayer-jump-pill-text">&#9733; ${escapeHtml(p.title)}</span></button>`)
        .join('');
    }
  }

  const hasShelfContent = state.groups.length > 0 || items.length > 0;
  if (shelfBtn) shelfBtn.classList.toggle('hidden', !hasShelfContent);
  if (!hasShelfContent) priorityShelfOpen = false;
  syncShelfUI('btn-toggle-priority-shelf', 'priority-shelf', priorityShelfOpen);

  if (items.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No Priority Prayers Right Now</h3>
        <p>Tap the star (&#9734;) on any prayer inside a Group to place it here for focused prayer. It will stay in its original Group and stay completely in sync.</p>
        <button class="btn btn-primary" id="btn-empty-go-groups">Open Prayer Groups</button>
      </div>
    `;
    const btn = document.getElementById('btn-empty-go-groups');
    if (btn) btn.addEventListener('click', () => setActiveTab('groups'));
    return;
  }

  if (priorityReorderMode) {
    renderReorderList(container, items, 'priority', null);
    return;
  }

  container.innerHTML = '';
  items.forEach((prayer) => {
    container.appendChild(createPrayerCardElement(prayer, true, false));
  });
}

function renderNeglectedView() {
  const container = document.getElementById('neglected-list');
  const threshold = getNeglectedThreshold();
  document.getElementById('neglected-subtitle').textContent =
    `Active prayers not prayed for in ${threshold}+ day${threshold === 1 ? '' : 's'} (synced live with their home group)`;

  const items = sortNeglectedPrayers(state.prayers.filter((p) => isPrayerNeglected(p)));

  if (items.length < 2) {
    neglectedReorderMode = false;
  }

  const reorderBtn = document.getElementById('btn-neglected-reorder');
  if (reorderBtn) {
    reorderBtn.classList.toggle('hidden', items.length < 2);
    reorderBtn.classList.toggle('btn-reorder-active', neglectedReorderMode);
    reorderBtn.textContent = neglectedReorderMode ? 'Done Reordering' : '↕ Reorder';
  }

  const jumpRow = document.getElementById('neglected-jump-row');
  const jumpToggle = document.getElementById('btn-toggle-neglected-jump');
  const jumpLabel = document.getElementById('neglected-jump-label');
  const jumpPills = document.getElementById('neglected-jump-pills');
  const showJump = items.length > 0 && !neglectedReorderMode;
  if (jumpRow && jumpToggle && jumpLabel && jumpPills) {
    jumpRow.classList.toggle('hidden', !showJump);
    if (!showJump) {
      neglectedJumpOpen = false;
      jumpToggle.setAttribute('aria-expanded', 'false');
      jumpPills.classList.add('hidden');
      jumpPills.innerHTML = '';
    } else {
      jumpLabel.textContent = `Jump to Prayer (${items.length})`;
      jumpToggle.setAttribute('aria-expanded', String(neglectedJumpOpen));
      jumpPills.classList.toggle('hidden', !neglectedJumpOpen);
      jumpPills.innerHTML = items
        .map((p) => `<button type="button" class="prayer-jump-pill" data-jump-neglected-id="${escapeHtml(p.id)}" role="listitem"><span class="prayer-jump-pill-text">${escapeHtml(p.title)}</span></button>`)
        .join('');
    }
  }

  const shelfBtn = document.getElementById('btn-toggle-neglected-shelf');
  const hasShelfContent = items.length > 0;
  if (shelfBtn) shelfBtn.classList.toggle('hidden', !hasShelfContent);
  if (!hasShelfContent) neglectedShelfOpen = false;
  syncShelfUI('btn-toggle-neglected-shelf', 'neglected-shelf', neglectedShelfOpen);

  if (items.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No Neglected Prayers!</h3>
        <p>Every active prayer has been prayed for within the last ${threshold} day${threshold === 1 ? '' : 's'}. You can adjust this clock anytime in Settings.</p>
        <button class="btn btn-primary" id="btn-empty-neglected-groups">Open Prayer Groups</button>
      </div>
    `;
    const btn = document.getElementById('btn-empty-neglected-groups');
    if (btn) btn.addEventListener('click', () => setActiveTab('groups'));
    return;
  }

  if (neglectedReorderMode) {
    renderReorderList(container, items, 'neglected', null);
    return;
  }

  container.innerHTML = '';
  items.forEach((prayer) => {
    container.appendChild(createPrayerCardElement(prayer, true, true));
  });
}

function renderGroupsView() {
  const listView = document.getElementById('groups-list-view');
  const detailView = document.getElementById('group-detail-view');

  if (activeGroupId && !getGroupById(activeGroupId)) {
    activeGroupId = null;
    groupReorderMode = false;
    groupDetailShelfOpen = false;
  }

  if (!activeGroupId) {
    groupReorderMode = false;
    groupDetailShelfOpen = false;
    groupJumpOpen = false;
    listView.classList.remove('hidden');
    detailView.classList.add('hidden');
    renderGroupsGrid();
  } else {
    groupsDirReorderMode = false;
    groupsDirShelfOpen = false;
    groupsDirJumpOpen = false;
    listView.classList.add('hidden');
    detailView.classList.remove('hidden');
    renderGroupDetail(getGroupById(activeGroupId));
  }
}

function renderAnsweredArchive() {
  // Collect answered prayers grouped by groupId
  const byGroup = new Map();
  let totalAnswers = 0;

  state.prayers.forEach((prayer) => {
    if (!prayer.answeredPrayers.length) return;
    const group = getGroupById(prayer.groupId);
    const gid = group ? group.id : '__general__';
    const gTitle = group ? group.title : 'General';
    if (!byGroup.has(gid)) {
      byGroup.set(gid, { groupId: gid, groupTitle: gTitle, items: [] });
    }
    const bucket = byGroup.get(gid);
    prayer.answeredPrayers.forEach((ans) => {
      totalAnswers++;
      bucket.items.push({
        id: ans.id,
        title: ans.title,
        dateAnswered: ans.dateAnswered,
        explanation: ans.explanation,
        answeredOrder: ans.answeredOrder,
        prayerId: prayer.id,
        groupId: prayer.groupId,
        groupTitle: gTitle
      });
    });
  });

  const gridEl = document.getElementById('answered-archive-grid');
  const backBtn = document.getElementById('btn-answered-back-groups');
  const titleWrap = document.getElementById('answered-title-wrap');
  const headingEl = document.getElementById('answered-heading');
  const subtitleEl = document.getElementById('answered-subtitle');
  const shelfBtn = document.getElementById('btn-toggle-answered-shelf');
  const reorderBtn = document.getElementById('btn-answered-reorder');
  const jumpRow = document.getElementById('answered-jump-row');
  const jumpToggle = document.getElementById('btn-toggle-answered-jump');
  const jumpLabel = document.getElementById('answered-jump-label');
  const jumpPills = document.getElementById('answered-jump-pills');

  if (totalAnswers === 0) {
    answeredArchiveGroupId = null;
    answeredGroupsReorderMode = false;
    answeredItemsReorderMode = false;
    answeredShelfOpen = false;
    answeredJumpOpen = false;
    if (backBtn) backBtn.classList.add('hidden');
    if (titleWrap) titleWrap.classList.remove('is-centered');
    if (headingEl) headingEl.textContent = 'Answered Prayers';
    if (subtitleEl) subtitleEl.textContent = 'Browse answered prayers by group and jump back to any original request';
    if (shelfBtn) shelfBtn.classList.add('hidden');
    syncShelfUI('btn-toggle-answered-shelf', 'answered-shelf', false);
    gridEl.innerHTML = `<p class="small-muted" style="grid-column: 1 / -1;">No answered prayers logged yet. When you log an answered prayer inside any group, it will appear here organized by group.</p>`;
    return;
  }

  // Order groups following state.groups order
  const orderedGroupBuckets = [];
  state.groups.forEach((g) => {
    if (byGroup.has(g.id)) orderedGroupBuckets.push(byGroup.get(g.id));
  });
  byGroup.forEach((bucket, gid) => {
    if (!orderedGroupBuckets.some((b) => b.groupId === gid)) {
      orderedGroupBuckets.push(bucket);
    }
  });

  if (answeredArchiveGroupId && !byGroup.has(answeredArchiveGroupId)) {
    answeredArchiveGroupId = null;
  }

  gridEl.innerHTML = '';

  // Level 1: Answered Groups
  if (!answeredArchiveGroupId) {
    answeredItemsReorderMode = false;
    if (orderedGroupBuckets.length < 2) answeredGroupsReorderMode = false;

    if (backBtn) backBtn.classList.add('hidden');
    if (titleWrap) titleWrap.classList.remove('is-centered');
    if (headingEl) headingEl.textContent = 'Answered Prayers';
    if (subtitleEl) subtitleEl.textContent = 'Browse answered prayers by group and jump back to any original request';

    if (shelfBtn) shelfBtn.classList.remove('hidden');
    if (reorderBtn) {
      reorderBtn.classList.toggle('hidden', orderedGroupBuckets.length < 2);
      reorderBtn.classList.toggle('btn-reorder-active', answeredGroupsReorderMode);
      reorderBtn.textContent = answeredGroupsReorderMode ? 'Done Reordering' : '↕ Reorder';
    }

    const showJump = orderedGroupBuckets.length > 0 && !answeredGroupsReorderMode;
    if (jumpRow && jumpToggle && jumpLabel && jumpPills) {
      jumpRow.classList.toggle('hidden', !showJump);
      if (!showJump) {
        answeredJumpOpen = false;
        jumpToggle.setAttribute('aria-expanded', 'false');
        jumpPills.classList.add('hidden');
        jumpPills.innerHTML = '';
      } else {
        jumpLabel.textContent = `Jump to Group (${orderedGroupBuckets.length})`;
        jumpToggle.setAttribute('aria-expanded', String(answeredJumpOpen));
        jumpPills.classList.toggle('hidden', !answeredJumpOpen);
        jumpPills.innerHTML = orderedGroupBuckets
          .map((b) => `<button type="button" class="prayer-jump-pill is-answered-pill" data-jump-answered-group-id="${escapeHtml(b.groupId)}" role="listitem"><span class="prayer-jump-pill-text">${escapeHtml(b.groupTitle)} (${b.items.length})</span></button>`)
          .join('');
      }
    }
    syncShelfUI('btn-toggle-answered-shelf', 'answered-shelf', answeredShelfOpen);

    if (answeredGroupsReorderMode) {
      const entries = orderedGroupBuckets.map((b) => ({
        id: b.groupId,
        title: b.groupTitle,
        subtitle: `${b.items.length} Answered`
      }));
      renderGenericReorderList(gridEl, entries, {
        noun: 'groups',
        fullSpan: true,
        onReorder: (next) => applyNewOrder(next, 'answered-groups'),
        onDone: () => {
          answeredGroupsReorderMode = false;
          renderAnsweredArchive();
        }
      });
      return;
    }

    orderedGroupBuckets.forEach((bucket) => {
      const card = document.createElement('div');
      card.className = 'answered-group-card';
      card.innerHTML = `
        <h4 class="answered-group-card-title">${escapeHtml(bucket.groupTitle)}</h4>
        <div class="group-stats">
          <span class="stat-pill answered">${bucket.items.length} Answered</span>
        </div>
      `;
      card.addEventListener('click', () => {
        answeredArchiveGroupId = bucket.groupId;
        answeredShelfOpen = false;
        answeredJumpOpen = false;
        answeredGroupsReorderMode = false;
        answeredItemsReorderMode = false;
        renderAnsweredArchive();
      });
      gridEl.appendChild(card);
    });
    return;
  }

  // Level 2: Individual dated answered prayer tiles for the selected group
  answeredGroupsReorderMode = false;
  const activeBucket = byGroup.get(answeredArchiveGroupId);
  const items = sortAnsweredItems(activeBucket.items);
  if (items.length < 2) answeredItemsReorderMode = false;

  if (backBtn) backBtn.classList.remove('hidden');
  if (titleWrap) titleWrap.classList.add('is-centered');
  if (headingEl) headingEl.textContent = activeBucket.groupTitle;
  if (subtitleEl) subtitleEl.textContent = `${items.length} Answered Prayer${items.length === 1 ? '' : 's'}`;

  if (shelfBtn) shelfBtn.classList.remove('hidden');
  if (reorderBtn) {
    reorderBtn.classList.toggle('hidden', items.length < 2);
    reorderBtn.classList.toggle('btn-reorder-active', answeredItemsReorderMode);
    reorderBtn.textContent = answeredItemsReorderMode ? 'Done Reordering' : '↕ Reorder';
  }

  const showJump = items.length > 0 && !answeredItemsReorderMode;
  if (jumpRow && jumpToggle && jumpLabel && jumpPills) {
    jumpRow.classList.toggle('hidden', !showJump);
    if (!showJump) {
      answeredJumpOpen = false;
      jumpToggle.setAttribute('aria-expanded', 'false');
      jumpPills.classList.add('hidden');
      jumpPills.innerHTML = '';
    } else {
      jumpLabel.textContent = `Jump to Answered Prayer (${items.length})`;
      jumpToggle.setAttribute('aria-expanded', String(answeredJumpOpen));
      jumpPills.classList.toggle('hidden', !answeredJumpOpen);
      jumpPills.innerHTML = items
        .map((it) => `<button type="button" class="prayer-jump-pill is-answered-pill" data-jump-answered-tile-id="${escapeHtml(it.id)}" role="listitem"><span class="prayer-jump-pill-text">&#10003; ${escapeHtml(it.title)}</span></button>`)
        .join('');
    }
  }
  syncShelfUI('btn-toggle-answered-shelf', 'answered-shelf', answeredShelfOpen);

  if (answeredItemsReorderMode) {
    const entries = items.map((it) => ({
      id: it.id,
      title: it.title,
      subtitle: `Answered: ${formatDisplayDate(it.dateAnswered)}`
    }));
    renderGenericReorderList(gridEl, entries, {
      noun: 'answered prayers',
      fullSpan: true,
      onReorder: (next) => applyNewOrder(next, 'answered-items'),
      onDone: () => {
        answeredItemsReorderMode = false;
        renderAnsweredArchive();
      }
    });
    return;
  }

  items.forEach((item) => {
    const tile = document.createElement('div');
    tile.className = 'answered-tile-card';
    tile.dataset.answeredTileId = item.id;
    tile.innerHTML = `
      <div class="answered-tile-top">
        <h4 class="answered-tile-title">${escapeHtml(item.title)}</h4>
        <div class="answered-tile-meta">
          <span>Answered: ${escapeHtml(formatDisplayDate(item.dateAnswered))}</span>
        </div>
        ${item.explanation ? `<p class="answered-tile-explanation">${escapeHtml(item.explanation)}</p>` : ''}
      </div>
      <div class="answered-tile-footer">
        <button type="button" class="btn btn-ghost btn-sm" data-jump-prayer="${escapeHtml(item.prayerId)}">View Original Prayer &rarr;</button>
      </div>
    `;
    tile.querySelector('[data-jump-prayer]').addEventListener('click', () => {
      jumpToOriginalPrayer(item.prayerId);
    });
    gridEl.appendChild(tile);
  });
}

function jumpToOriginalPrayer(prayerId) {
  const prayer = getPrayerById(prayerId);
  if (!prayer) {
    showToast('Original prayer could not be found.');
    return;
  }
  activeGroupId = prayer.groupId;
  groupFilter = prayer.isAnswered ? 'answered' : 'active';
  groupReorderMode = false;
  expandedAnswered.add(prayer.id);
  setActiveTab('groups');

  setTimeout(() => {
    const card = document.querySelector(`.prayer-card[data-prayer-id="${CSS.escape(prayer.id)}"]`);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.remove('highlight-jump');
      void card.offsetWidth;
      card.classList.add('highlight-jump');
    }
  }, 60);
}

function renderGroupsGrid() {
  const grid = document.getElementById('groups-grid');
  const reorderBtn = document.getElementById('btn-groups-dir-reorder');
  const jumpRow = document.getElementById('groups-dir-jump-row');
  const jumpToggle = document.getElementById('btn-toggle-groups-dir-jump');
  const jumpLabel = document.getElementById('groups-dir-jump-label');
  const jumpPills = document.getElementById('groups-dir-jump-pills');

  if (state.groups.length < 2) {
    groupsDirReorderMode = false;
  }
  if (reorderBtn) {
    reorderBtn.classList.toggle('hidden', state.groups.length < 2);
    reorderBtn.classList.toggle('btn-reorder-active', groupsDirReorderMode);
    reorderBtn.textContent = groupsDirReorderMode ? 'Done Reordering' : '↕ Reorder';
  }

  const showJump = state.groups.length > 0 && !groupsDirReorderMode;
  if (jumpRow && jumpToggle && jumpLabel && jumpPills) {
    jumpRow.classList.toggle('hidden', !showJump);
    if (!showJump) {
      groupsDirJumpOpen = false;
      jumpToggle.setAttribute('aria-expanded', 'false');
      jumpPills.classList.add('hidden');
      jumpPills.innerHTML = '';
    } else {
      jumpLabel.textContent = `Jump to Group (${state.groups.length})`;
      jumpToggle.setAttribute('aria-expanded', String(groupsDirJumpOpen));
      jumpPills.classList.toggle('hidden', !groupsDirJumpOpen);
      jumpPills.innerHTML = state.groups
        .map((g) => {
          const activeCnt = state.prayers.filter((p) => p.groupId === g.id && !p.isAnswered).length;
          return `<button type="button" class="prayer-jump-pill" data-jump-group-id="${escapeHtml(g.id)}" role="listitem"><span class="prayer-jump-pill-text">${escapeHtml(g.title)} (${activeCnt})</span></button>`;
        })
        .join('');
    }
  }

  syncShelfUI('btn-toggle-groups-dir-shelf', 'groups-dir-shelf', groupsDirShelfOpen);

  if (state.groups.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <h3>Welcome to The Intercessor</h3>
        <p>Create your first Prayer Group (such as Family, Church, or Health), or open Settings to import prayers from an Excel (.xlsx) or CSV file.</p>
        <button class="btn btn-primary" id="btn-empty-new-group">+ Create First Group</button>
      </div>
    `;
    const btn = document.getElementById('btn-empty-new-group');
    if (btn) btn.addEventListener('click', () => openGroupModal(null));
    return;
  }

  if (groupsDirReorderMode) {
    const entries = state.groups.map((g) => {
      const groupPrayers = state.prayers.filter((p) => p.groupId === g.id);
      const activeCount = groupPrayers.filter((p) => !p.isAnswered).length;
      const answeredCount = groupPrayers.filter((p) => p.isAnswered).length;
      return {
        id: g.id,
        title: g.title,
        subtitle: `${activeCount} Active • ${answeredCount} Answered`
      };
    });
    renderGenericReorderList(grid, entries, {
      noun: 'groups',
      fullSpan: true,
      onReorder: (next) => applyNewOrder(next, 'groups-dir'),
      onDone: () => {
        groupsDirReorderMode = false;
        renderGroupsGrid();
      }
    });
    return;
  }

  grid.innerHTML = '';
  state.groups.forEach((group) => {
    const groupPrayers = state.prayers.filter((p) => p.groupId === group.id);
    const activeCount = groupPrayers.filter((p) => !p.isAnswered).length;
    const answeredCount = groupPrayers.filter((p) => p.isAnswered).length;
    const priorityCount = groupPrayers.filter((p) => !p.isAnswered && p.isPriority).length;

    const card = document.createElement('div');
    card.className = 'group-card';
    card.innerHTML = `
      <div class="group-card-top">
        <h3 class="group-card-title">${escapeHtml(group.title)}</h3>
        <div class="group-card-actions">
          <button class="icon-btn icon-btn-sm" data-action="rename-group" title="Rename Group" aria-label="Rename Group">&#9998;</button>
          <button class="icon-btn icon-btn-sm" data-action="delete-group" title="Delete Group" aria-label="Delete Group">&#128465;</button>
        </div>
      </div>
      <div class="group-stats">
        <span class="stat-pill">${activeCount} Active</span>
        ${priorityCount > 0 ? `<span class="stat-pill priority">&#9733; ${priorityCount} Priority</span>` : ''}
        <span class="stat-pill answered">${answeredCount} Answered</span>
      </div>
    `;

    card.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        e.stopPropagation();
        const act = actionBtn.dataset.action;
        if (act === 'rename-group') openGroupModal(group);
        if (act === 'delete-group') confirmDeleteGroup(group);
        return;
      }
      activeGroupId = group.id;
      groupFilter = 'active';
      groupReorderMode = false;
      groupDetailShelfOpen = false;
      groupJumpOpen = false;
      renderGroupsView();
    });

    grid.appendChild(card);
  });
}

function renderGroupDetail(group) {
  document.getElementById('active-group-title').textContent = group.title;

  const allInGroup = state.prayers.filter((p) => p.groupId === group.id);
  const activeList = allInGroup.filter((p) => !p.isAnswered);
  const answeredList = allInGroup.filter((p) => p.isAnswered);

  document.getElementById('count-filter-active').textContent = String(activeList.length);
  document.getElementById('count-filter-answered').textContent = String(answeredList.length);
  document.getElementById('count-filter-all').textContent = String(allInGroup.length);

  document.querySelectorAll('.filter-pill').forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.filter === groupFilter);
  });

  const sortSelect = document.getElementById('group-sort-select');
  sortSelect.value = group.sortMode || 'newest';

  let shown = allInGroup;
  if (groupFilter === 'active') shown = activeList;
  if (groupFilter === 'answered') shown = answeredList;

  shown = sortGroupPrayers(shown, group.sortMode || 'newest');

  const reorderBtn = document.getElementById('btn-group-reorder');
  if (shown.length < 2) {
    groupReorderMode = false;
  }
  reorderBtn.classList.toggle('hidden', shown.length < 2);
  reorderBtn.classList.toggle('btn-reorder-active', groupReorderMode);
  reorderBtn.textContent = groupReorderMode ? 'Done Reordering' : '↕ Reorder';

  const jumpRow = document.getElementById('group-jump-row');
  const jumpToggle = document.getElementById('btn-toggle-group-jump');
  const jumpLabel = document.getElementById('group-jump-label');
  const jumpPills = document.getElementById('group-jump-pills');
  if (jumpRow && jumpToggle && jumpLabel && jumpPills) {
    const showJump = shown.length > 0 && !groupReorderMode;
    jumpRow.classList.toggle('hidden', !showJump);
    if (!showJump) {
      groupJumpOpen = false;
      jumpToggle.setAttribute('aria-expanded', 'false');
      jumpPills.classList.add('hidden');
      jumpPills.innerHTML = '';
    } else {
      jumpLabel.textContent = `Jump to Prayer (${shown.length})`;
      jumpToggle.setAttribute('aria-expanded', String(groupJumpOpen));
      jumpPills.classList.toggle('hidden', !groupJumpOpen);
      jumpPills.innerHTML = shown
        .map((p) => {
          const badge = p.isAnswered ? '&#10003; ' : p.isPriority ? '&#9733; ' : '';
          const extraClass = p.isAnswered
            ? 'is-answered-pill'
            : p.isPriority
            ? 'is-priority-pill'
            : '';
          return `<button type="button" class="prayer-jump-pill ${extraClass}" data-jump-card-id="${escapeHtml(p.id)}" role="listitem"><span class="prayer-jump-pill-text">${badge}${escapeHtml(p.title)}</span></button>`;
        })
        .join('');
    }
  }

  syncShelfUI('btn-toggle-group-detail-shelf', 'group-detail-shelf', groupDetailShelfOpen);

  const listEl = document.getElementById('group-prayer-list');
  if (shown.length === 0) {
    const label =
      groupFilter === 'answered'
        ? 'No answered prayers in this group yet.'
        : groupFilter === 'active'
        ? 'No active prayers in this group yet.'
        : 'No prayers in this group yet.';
    listEl.innerHTML = `
      <div class="empty-state">
        <h3>${escapeHtml(label)}</h3>
        <p>Open <strong>Tools</strong> above and tap "+ Add Prayer" to write or dictate a prayer request.</p>
      </div>
    `;
    return;
  }

  if (groupReorderMode) {
    renderReorderList(listEl, shown, 'group', group.id);
    return;
  }

  listEl.innerHTML = '';
  shown.forEach((prayer) => {
    listEl.appendChild(createPrayerCardElement(prayer, false, false));
  });
}
function birthdayLabelFor(name, fallback) {
  const n = String(name || '').trim();
  if (!n) return fallback;
  return `${n}'s Birthday`;
}

function updateQuickInfoBirthdayLabels() {
  const nameVal = document.getElementById('quick-person-name-input').value.trim();
  const spouseVal = document.getElementById('quick-spouse-name-input').value.trim();
  document.getElementById('label-quick-birthday').textContent =
    `${birthdayLabelFor(nameVal, 'Birthday')} (optional)`;
  document.getElementById('label-quick-spouse-birthday').textContent =
    `${birthdayLabelFor(spouseVal, "Spouse's Birthday")} (optional)`;
}

function updateChildBirthdayLabels() {
  const childVal = document.getElementById('child-name-input').value.trim();
  const spouseVal = document.getElementById('child-spouse-name-input').value.trim();
  document.getElementById('label-child-birthday').textContent =
    `${birthdayLabelFor(childVal, "Child's Birthday")} (optional)`;
  document.getElementById('label-child-spouse-birthday').textContent =
    `${birthdayLabelFor(spouseVal, "Spouse's Birthday")} (optional)`;
}

function updateGrandchildBirthdayLabel() {
  const nameVal = document.getElementById('grandchild-name-input').value.trim();
  document.getElementById('label-grandchild-birthday').textContent =
    `${birthdayLabelFor(nameVal, 'Birthday')} (optional)`;
}

function hasParentAdditionalInfo(prayer) {
  return Boolean(
    (prayer.personName && prayer.personName.trim()) ||
    (prayer.birthday && prayer.birthday.trim()) ||
    (prayer.spouseName && prayer.spouseName.trim()) ||
    (prayer.spouseBirthday && prayer.spouseBirthday.trim())
  );
}

function hasChildAdditionalInfo(child) {
  return Boolean(
    (child.birthday && child.birthday.trim()) ||
    (child.spouseName && child.spouseName.trim()) ||
    (child.spouseBirthday && child.spouseBirthday.trim())
  );
}

function renderParentInfoHtml(prayer) {
  const items = [];
  const personName = (prayer.personName && prayer.personName.trim()) || '';
  const displayName = personName || (prayer.title && prayer.title.trim()) || '';
  if (personName) {
    items.push({ label: 'Name', value: personName });
  }
  if (prayer.birthday && prayer.birthday.trim()) {
    items.push({ label: birthdayLabelFor(displayName, 'Birthday'), value: prayer.birthday.trim() });
  }
  if (prayer.spouseName && prayer.spouseName.trim()) {
    items.push({ label: "Spouse's Name", value: prayer.spouseName.trim() });
  }
  if (prayer.spouseBirthday && prayer.spouseBirthday.trim()) {
    items.push({ label: birthdayLabelFor(prayer.spouseName, "Spouse's Birthday"), value: prayer.spouseBirthday.trim() });
  }
  if (items.length === 0) {
    return `<p class="small-muted">No additional info added yet. Tap <strong>Edit Info</strong> to add Name, Spouse, or Birthdays.</p>`;
  }
  return `<div class="info-detail-grid">${items
    .map(
      (it) => `<div class="info-detail-item"><span class="info-detail-label">${escapeHtml(it.label)}</span><span class="info-detail-value">${escapeHtml(it.value)}</span></div>`
    )
    .join('')}</div>`;
}

function renderChildInfoHtml(child) {
  const items = [];
  if (child.birthday && child.birthday.trim()) {
    items.push({ label: birthdayLabelFor(child.name, "Child's Birthday"), value: child.birthday.trim() });
  }
  if (child.spouseName && child.spouseName.trim()) {
    items.push({ label: "Spouse's Name", value: child.spouseName.trim() });
  }
  if (child.spouseBirthday && child.spouseBirthday.trim()) {
    items.push({ label: birthdayLabelFor(child.spouseName, "Spouse's Birthday"), value: child.spouseBirthday.trim() });
  }
  if (items.length === 0) {
    return `<p class="small-muted">No additional info added yet. Tap <strong>Edit Info</strong> to add Birthday or Spouse details.</p>`;
  }
  return `<div class="info-detail-grid">${items
    .map(
      (it) => `<div class="info-detail-item"><span class="info-detail-label">${escapeHtml(it.label)}</span><span class="info-detail-value">${escapeHtml(it.value)}</span></div>`
    )
    .join('')}</div>`;
}

function createPrayerCardElement(prayer, showGroupChip, isNeglectedView = false) {
  const group = getGroupById(prayer.groupId);
  const showElapsed = state.settings.showElapsedCounter && !prayer.hideElapsed;
  const elapsedText = formatElapsedLabel(prayer);
  const addExpanded = expandedAdditional.has(prayer.id);
  const ansExpanded = expandedAnswered.has(prayer.id);
  const infoExpanded = expandedParentInfo.has(prayer.id);
  const childrenExpanded = expandedChildren.has(prayer.id);
  const childrenList = Array.isArray(prayer.children) ? prayer.children : [];
  const hasInfo = hasParentAdditionalInfo(prayer);
  const activeAdditional = prayer.additionalRequests.filter((a) => !a.isAnswered);
  const answeredAdditional = prayer.additionalRequests.filter((a) => a.isAnswered);
  const showingAnsAdd = showAnsweredAdditional.has(prayer.id);
  const daysSincePrayed = getDaysSincePrayed(prayer);
  const prayedToday = !prayer.isAnswered && prayer.lastPrayedDate === todayStr();

  const card = document.createElement('article');
  card.className = 'prayer-card';
  card.dataset.prayerId = prayer.id;
  if (prayer.isAnswered) card.classList.add('is-answered');
  else if (isNeglectedView) card.classList.add('is-neglected');
  else if (prayer.isPriority) card.classList.add('is-priority');
  const formattedPrayer = formatPrayerTextHtml(prayer.text, false);

  const renderAdditionalItemHtml = (item) => `
          <div class="sub-item ${item.isAnswered ? 'is-answered-sub' : ''}" data-sub-id="${escapeHtml(item.id)}">
            <div class="sub-item-top">
              <div>
                <span class="sub-item-date">${escapeHtml(formatDisplayDate(item.date))}</span>
                ${item.isAnswered ? `<span class="answered-chip">&#10003; Answered${item.answeredDate ? ` (${escapeHtml(formatDisplayDate(item.answeredDate))})` : ''}</span>` : ''}
              </div>
              <div class="sub-item-actions">
                <button class="btn btn-pray btn-sm" data-action="pray-additional" data-sub-id="${escapeHtml(item.id)}">Pray Now</button>
                ${
                  !item.isAnswered
                    ? `<button class="btn btn-mark-answered btn-sm" data-action="answer-additional" data-sub-id="${escapeHtml(item.id)}">Mark Answered</button>
                       <button class="btn btn-secondary btn-sm" data-action="promote-additional" data-sub-id="${escapeHtml(item.id)}" title="Make this its own parent prayer">Promote to Parent</button>`
                    : `<button class="btn btn-secondary btn-sm" data-action="reopen-additional" data-sub-id="${escapeHtml(item.id)}">Reopen</button>`
                }
                <button class="btn btn-ghost btn-sm" data-action="edit-additional" data-sub-id="${escapeHtml(item.id)}">Edit</button>
              </div>
            </div>
            <p class="sub-item-text">${escapeHtml(item.text)}</p>
          </div>
        `;

  card.innerHTML = `
    <div class="prayer-card-header">
      <div class="prayer-title-block">
        <div class="prayer-title-row">
          <h3 class="prayer-title">${escapeHtml(prayer.title)}</h3>
          ${showGroupChip && group ? `<span class="group-chip">${escapeHtml(group.title)}</span>` : ''}
          ${isNeglectedView ? `<span class="neglected-chip">${daysSincePrayed} day${daysSincePrayed === 1 ? '' : 's'} since last prayed</span>` : ''}
          ${prayer.isAnswered ? `<span class="answered-chip">Answered</span>` : ''}
        </div>
        <div class="prayer-meta">
          <span>Created: ${escapeHtml(formatDisplayDate(prayer.dateCreated))}</span>
          ${showElapsed ? `<span class="elapsed-badge ${prayer.isAnswered ? 'frozen' : ''}">${escapeHtml(elapsedText)}</span>` : ''}
        </div>
      </div>
      <div class="prayer-header-right">
        ${
          !prayer.isAnswered
            ? `<button class="priority-star-btn ${prayer.isPriority ? 'active' : ''}" data-action="toggle-priority" title="${prayer.isPriority ? 'Remove from Priority' : 'Add to Priority'}" aria-label="Toggle Priority">${prayer.isPriority ? '&#9733;' : '&#9734;'}</button>`
            : `<button class="btn btn-secondary btn-sm" data-action="reopen-prayer" title="Move back to Active">Reopen</button>`
        }
      </div>
    </div>

    <div class="prayer-request-box">
      <div class="prayer-request-box-label">Prayer Request</div>
      <div class="prayer-request-text ${prayer.text.trim() ? '' : 'empty'}">${prayer.text.trim() ? formattedPrayer.html : 'No prayer details entered yet. Tap Edit to write or dictate.'}</div>
    </div>

    <div class="prayer-actions">
      <button class="btn btn-pray btn-sm" data-action="pray-now">Pray Now</button>
      ${
        !prayer.isAnswered
          ? `<button class="btn btn-prayed btn-sm ${prayedToday ? 'prayed-today' : ''}" data-action="mark-prayed">${prayedToday ? '&#10003; Prayed Today' : 'Prayed'}</button>
             <button class="btn btn-mark-answered btn-sm" data-action="add-answered">Mark Answered</button>`
          : ''
      }
      <button class="btn btn-secondary btn-sm" data-action="toggle-children">
        Children <span class="count-pill">${childrenList.length}</span>
      </button>
      <button class="btn btn-secondary btn-sm" data-action="toggle-parent-info">
        Additional Info ${hasInfo ? '<span class="info-dot-pill" aria-hidden="true"></span>' : ''}
      </button>
      <button class="btn btn-secondary btn-sm" data-action="toggle-additional">
        Additional Requests <span class="count-pill">${activeAdditional.length}</span>
      </button>
      <button class="btn btn-secondary btn-sm" data-action="toggle-answered">
        Answered Prayer <span class="count-pill">${prayer.answeredPrayers.length}</span>
      </button>
      <button class="btn btn-ghost btn-sm" data-action="edit-prayer">Edit</button>
      ${isNeglectedView ? `<button class="btn btn-danger btn-sm" data-action="delete-prayer-quick">Delete</button>` : ''}
    </div>

    <!-- Additional Info Panel (Parent) -->
    <div class="sub-panel ${infoExpanded ? '' : 'hidden'}" data-panel="parent-info">
      <div class="sub-panel-header">
        <h4>Additional Info</h4>
        <button class="btn btn-secondary btn-sm" data-action="edit-parent-info">Edit Info</button>
      </div>
      ${renderParentInfoHtml(prayer)}
    </div>

    <!-- Children Sublist Panel -->
    <div class="sub-panel ${childrenExpanded ? '' : 'hidden'}" data-panel="children">
      <div class="sub-panel-header">
        <h4>Children (${childrenList.length})</h4>
        <button class="btn btn-primary btn-sm" data-action="add-child">+ Add Child</button>
      </div>
      <div class="sub-list child-list">
        ${
          childrenList.length === 0
            ? `<p class="small-muted">No children added yet. Tap "+ Add Child" to add a child's name, prayer request, and optional family details.</p>`
            : childrenList
                .map((child) => {
                  const childInfoOpen = expandedChildInfo.has(child.id);
                  const childHasInfo = hasChildAdditionalInfo(child);
                  const grandchildrenList = Array.isArray(child.grandchildren) ? child.grandchildren : [];
                  const gcOpen = expandedGrandchildren.has(child.id);
                  const childAddList = Array.isArray(child.additionalRequests) ? child.additionalRequests : [];
                  const childActiveAdd = childAddList.filter((a) => !a.isAnswered);
                  const childAnsweredAdd = childAddList.filter((a) => a.isAnswered);
                  const childAddOpen = expandedChildAdditional.has(child.id);
                  const showingChildAnsAdd = showAnsweredChildAdditional.has(child.id);
                  const childPrayerFormatted = formatPrayerTextHtml(child.prayerText, false);

                  const renderChildAddItem = (item) => `
                    <div class="sub-item ${item.isAnswered ? 'is-answered-sub' : ''}" data-sub-id="${escapeHtml(item.id)}">
                      <div class="sub-item-top">
                        <div>
                          <span class="sub-item-date">${escapeHtml(formatDisplayDate(item.date))}</span>
                          ${item.isAnswered ? `<span class="answered-chip">&#10003; Answered${item.answeredDate ? ` (${escapeHtml(formatDisplayDate(item.answeredDate))})` : ''}</span>` : ''}
                        </div>
                        <div class="sub-item-actions">
                          <button class="btn btn-pray btn-sm" data-action="pray-child-additional" data-child-id="${escapeHtml(child.id)}" data-sub-id="${escapeHtml(item.id)}">Pray Now</button>
                          ${
                            !item.isAnswered
                              ? `<button class="btn btn-mark-answered btn-sm" data-action="answer-child-additional" data-child-id="${escapeHtml(child.id)}" data-sub-id="${escapeHtml(item.id)}">Mark Answered</button>`
                              : `<button class="btn btn-secondary btn-sm" data-action="reopen-child-additional" data-child-id="${escapeHtml(child.id)}" data-sub-id="${escapeHtml(item.id)}">Reopen</button>`
                          }
                          <button class="btn btn-ghost btn-sm" data-action="edit-child-additional" data-child-id="${escapeHtml(child.id)}" data-sub-id="${escapeHtml(item.id)}">Edit</button>
                        </div>
                      </div>
                      <p class="sub-item-text">${escapeHtml(item.text)}</p>
                    </div>
                  `;

                  return `
          <div class="child-card ${child.isAnswered ? 'is-answered-child' : ''}" data-child-id="${escapeHtml(child.id)}">
            <div class="child-card-header">
              <h5 class="child-card-name">${escapeHtml(child.name)}</h5>
              <div class="child-card-actions">
                <button class="btn btn-pray btn-sm" data-action="pray-child" data-child-id="${escapeHtml(child.id)}">Pray Now</button>
                ${
                  !child.isAnswered
                    ? `<button class="btn btn-mark-answered btn-sm" data-action="answer-child" data-child-id="${escapeHtml(child.id)}">Mark Answered</button>`
                    : ''
                }
                <button class="btn btn-secondary btn-sm" data-action="toggle-child-additional" data-child-id="${escapeHtml(child.id)}">
                  Additional Requests <span class="count-pill">${childActiveAdd.length}</span>
                </button>
                <button class="btn btn-secondary btn-sm" data-action="toggle-grandchildren" data-child-id="${escapeHtml(child.id)}">
                  Their Children <span class="count-pill">${grandchildrenList.length}</span>
                </button>
                <button class="btn btn-secondary btn-sm" data-action="toggle-child-info" data-child-id="${escapeHtml(child.id)}">
                  Additional Info ${childHasInfo ? '<span class="info-dot-pill" aria-hidden="true"></span>' : ''}
                </button>
                <button class="btn btn-ghost btn-sm" data-action="edit-child" data-child-id="${escapeHtml(child.id)}">Edit</button>
              </div>
            </div>
            <div class="child-prayer-box">
              ${
                child.isAnswered
                  ? `<div class="child-answered-banner">
                       <span>&#10003; Answered${child.answeredDate ? ` (${escapeHtml(formatDisplayDate(child.answeredDate))})` : ''}</span>
                       <div class="child-answered-banner-actions">
                         <button class="btn btn-secondary btn-sm" data-action="new-child-prayer" data-child-id="${escapeHtml(child.id)}">New Prayer</button>
                         <button class="btn btn-ghost btn-sm" data-action="reopen-child" data-child-id="${escapeHtml(child.id)}">Reopen</button>
                       </div>
                     </div>`
                  : ''
              }
              <div class="prayer-request-box-label">Prayer Request</div>
              <div class="prayer-request-text ${child.prayerText.trim() ? '' : 'empty'}">${child.prayerText.trim() ? childPrayerFormatted.html : 'No prayer details entered yet. Tap Edit to write or dictate.'}</div>
            </div>

            <!-- Child Additional Requests Panel -->
            <div class="child-additional-panel ${childAddOpen ? '' : 'hidden'}" data-child-additional-panel="${escapeHtml(child.id)}">
              <div class="sub-panel-header">
                <h4>Additional Requests (${childActiveAdd.length} Active${childAnsweredAdd.length > 0 ? `, ${childAnsweredAdd.length} Answered` : ''})</h4>
                <button class="btn btn-primary btn-sm" data-action="add-child-additional" data-child-id="${escapeHtml(child.id)}">+ Add Request</button>
              </div>
              <div class="sub-list nested-sub-list">
                ${
                  childActiveAdd.length === 0 && childAnsweredAdd.length === 0
                    ? `<p class="small-muted">No additional requests for ${escapeHtml(child.name)} yet.</p>`
                    : childActiveAdd.length === 0
                    ? `<p class="small-muted">All additional requests for ${escapeHtml(child.name)} have been answered!</p>`
                    : childActiveAdd.map(renderChildAddItem).join('')
                }
                ${showingChildAnsAdd ? childAnsweredAdd.map(renderChildAddItem).join('') : ''}
              </div>
              ${
                childAnsweredAdd.length > 0
                  ? `<div class="answered-toggle-row">
                       <button type="button" class="btn btn-ghost btn-sm" data-action="toggle-answered-child-additional" data-child-id="${escapeHtml(child.id)}">
                         ${showingChildAnsAdd ? `Hide ${childAnsweredAdd.length} answered` : `Show ${childAnsweredAdd.length} answered`}
                       </button>
                     </div>`
                  : ''
              }
            </div>

            <!-- Their Children (Grandchildren) Panel -->
            <div class="grandchild-panel ${gcOpen ? '' : 'hidden'}" data-grandchild-panel="${escapeHtml(child.id)}">
              <div class="sub-panel-header">
                <h4>Their Children (${grandchildrenList.length})</h4>
                <button class="btn btn-primary btn-sm" data-action="add-grandchild" data-child-id="${escapeHtml(child.id)}">+ Add</button>
              </div>
              <div class="grandchild-list">
                ${
                  grandchildrenList.length === 0
                    ? `<p class="small-muted">No children listed yet. Tap "+ Add" to add a name, birthday, or prayer request.</p>`
                    : grandchildrenList
                        .map((gc) => {
                          const gcAddList = Array.isArray(gc.additionalRequests) ? gc.additionalRequests : [];
                          const gcActiveAdd = gcAddList.filter((a) => !a.isAnswered);
                          const gcAnsweredAdd = gcAddList.filter((a) => a.isAnswered);
                          const gcAddOpen = expandedGrandchildAdditional.has(gc.id);
                          const showingGcAnsAdd = showAnsweredGrandchildAdditional.has(gc.id);
                          const gcNoteFormatted = formatPrayerTextHtml(gc.note, false);

                          const renderGcAddItem = (item) => `
                            <div class="sub-item ${item.isAnswered ? 'is-answered-sub' : ''}" data-sub-id="${escapeHtml(item.id)}">
                              <div class="sub-item-top">
                                <div>
                                  <span class="sub-item-date">${escapeHtml(formatDisplayDate(item.date))}</span>
                                  ${item.isAnswered ? `<span class="answered-chip">&#10003; Answered${item.answeredDate ? ` (${escapeHtml(formatDisplayDate(item.answeredDate))})` : ''}</span>` : ''}
                                </div>
                                <div class="sub-item-actions">
                                  <button class="btn btn-pray btn-sm" data-action="pray-gc-additional" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}" data-sub-id="${escapeHtml(item.id)}">Pray Now</button>
                                  ${
                                    !item.isAnswered
                                      ? `<button class="btn btn-mark-answered btn-sm" data-action="answer-gc-additional" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}" data-sub-id="${escapeHtml(item.id)}">Mark Answered</button>`
                                      : `<button class="btn btn-secondary btn-sm" data-action="reopen-gc-additional" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}" data-sub-id="${escapeHtml(item.id)}">Reopen</button>`
                                  }
                                  <button class="btn btn-ghost btn-sm" data-action="edit-gc-additional" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}" data-sub-id="${escapeHtml(item.id)}">Edit</button>
                                </div>
                              </div>
                              <p class="sub-item-text">${escapeHtml(item.text)}</p>
                            </div>
                          `;

                          return `
                  <div class="grandchild-card ${gc.isAnswered ? 'is-answered-gc' : ''}" data-gc-id="${escapeHtml(gc.id)}">
                    <div class="grandchild-card-header">
                      <div class="grandchild-name-line">
                        <span class="grandchild-name">${escapeHtml(gc.name)}</span>
                        ${gc.birthday ? `<span class="grandchild-bday">Birthday: ${escapeHtml(gc.birthday)}</span>` : ''}
                      </div>
                      <div class="grandchild-card-actions">
                        <button class="btn btn-pray btn-sm" data-action="pray-grandchild" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}">Pray Now</button>
                        ${
                          !gc.isAnswered
                            ? `<button class="btn btn-mark-answered btn-sm" data-action="answer-grandchild" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}">Mark Answered</button>`
                            : ''
                        }
                        <button class="btn btn-secondary btn-sm" data-action="toggle-gc-additional" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}">
                          Additional Requests <span class="count-pill">${gcActiveAdd.length}</span>
                        </button>
                        <button class="btn btn-ghost btn-sm" data-action="edit-grandchild" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}">Edit</button>
                      </div>
                    </div>
                    ${
                      gc.isAnswered || (gc.note && gc.note.trim())
                        ? `<div class="grandchild-prayer-box">
                             ${
                               gc.isAnswered
                                 ? `<div class="child-answered-banner">
                                      <span>&#10003; Answered${gc.answeredDate ? ` (${escapeHtml(formatDisplayDate(gc.answeredDate))})` : ''}</span>
                                      <div class="child-answered-banner-actions">
                                        <button class="btn btn-secondary btn-sm" data-action="new-grandchild-prayer" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}">New Prayer</button>
                                        <button class="btn btn-ghost btn-sm" data-action="reopen-grandchild" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}">Reopen</button>
                                      </div>
                                    </div>`
                                 : ''
                             }
                             <div class="prayer-request-text ${gc.note && gc.note.trim() ? '' : 'empty'}">${gc.note && gc.note.trim() ? gcNoteFormatted.html : 'No prayer details entered yet. Tap Edit to write or dictate.'}</div>
                           </div>`
                        : ''
                    }
                    <div class="gc-additional-panel ${gcAddOpen ? '' : 'hidden'}" data-gc-additional-panel="${escapeHtml(gc.id)}">
                      <div class="sub-panel-header">
                        <h4>Additional Requests (${gcActiveAdd.length} Active${gcAnsweredAdd.length > 0 ? `, ${gcAnsweredAdd.length} Answered` : ''})</h4>
                        <button class="btn btn-primary btn-sm" data-action="add-gc-additional" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}">+ Add Request</button>
                      </div>
                      <div class="sub-list nested-sub-list">
                        ${
                          gcActiveAdd.length === 0 && gcAnsweredAdd.length === 0
                            ? `<p class="small-muted">No additional requests for ${escapeHtml(gc.name)} yet.</p>`
                            : gcActiveAdd.length === 0
                            ? `<p class="small-muted">All additional requests for ${escapeHtml(gc.name)} have been answered!</p>`
                            : gcActiveAdd.map(renderGcAddItem).join('')
                        }
                        ${showingGcAnsAdd ? gcAnsweredAdd.map(renderGcAddItem).join('') : ''}
                      </div>
                      ${
                        gcAnsweredAdd.length > 0
                          ? `<div class="answered-toggle-row">
                               <button type="button" class="btn btn-ghost btn-sm" data-action="toggle-answered-gc-additional" data-child-id="${escapeHtml(child.id)}" data-gc-id="${escapeHtml(gc.id)}">
                                 ${showingGcAnsAdd ? `Hide ${gcAnsweredAdd.length} answered` : `Show ${gcAnsweredAdd.length} answered`}
                               </button>
                             </div>`
                          : ''
                      }
                    </div>
                  </div>
                `;
                        })
                        .join('')
                }
              </div>
            </div>
            <div class="child-info-panel ${childInfoOpen ? '' : 'hidden'}" data-child-info-panel="${escapeHtml(child.id)}">
              <div class="sub-panel-header">
                <h4>Additional Info</h4>
                <button class="btn btn-secondary btn-sm" data-action="edit-child-info" data-child-id="${escapeHtml(child.id)}">Edit Info</button>
              </div>
              ${renderChildInfoHtml(child)}
            </div>
          </div>
        `;
                })
                .join('')
        }
      </div>
    </div>

    <!-- Additional Requests Panel (Hybrid: Active shown, Answered hidden under toggle) -->
    <div class="sub-panel ${addExpanded ? '' : 'hidden'}" data-panel="additional">
      <div class="sub-panel-header">
        <h4>Additional Requests (${activeAdditional.length} Active${answeredAdditional.length > 0 ? `, ${answeredAdditional.length} Answered` : ''})</h4>
        <button class="btn btn-primary btn-sm" data-action="add-additional">+ Add Request</button>
      </div>
      <div class="sub-list">
        ${
          activeAdditional.length === 0 && answeredAdditional.length === 0
            ? `<p class="small-muted">No additional requests yet. Add follow-up prayers spawned from this request.</p>`
            : activeAdditional.length === 0
            ? `<p class="small-muted">All additional requests have been answered!</p>`
            : activeAdditional.map(renderAdditionalItemHtml).join('')
        }
        ${showingAnsAdd ? answeredAdditional.map(renderAdditionalItemHtml).join('') : ''}
      </div>
      ${
        answeredAdditional.length > 0
          ? `<div class="answered-toggle-row">
               <button type="button" class="btn btn-ghost btn-sm" data-action="toggle-answered-additional">
                 ${showingAnsAdd ? `Hide ${answeredAdditional.length} answered` : `Show ${answeredAdditional.length} answered`}
               </button>
             </div>`
          : ''
      }
    </div>

    <!-- Answered Prayers Panel -->
    <div class="sub-panel ${ansExpanded ? '' : 'hidden'}" data-panel="answered">
      <div class="sub-panel-header">
        <h4>Answered Prayers (${prayer.answeredPrayers.length})</h4>
        <div class="sub-item-actions">
          <button class="btn btn-mark-answered btn-sm" data-action="add-answered">Mark Answered</button>
        </div>
      </div>
      <div class="sub-list">
        ${
          prayer.answeredPrayers.length === 0
            ? `<p class="small-muted">No answers logged yet. Tap "Mark Answered" to record how God answered.</p>`
            : prayer.answeredPrayers
                .map(
                  (ans) => `
          <div class="sub-item answered-item" data-ans-id="${escapeHtml(ans.id)}">
            <div class="sub-item-top">
              <div>
                <div class="sub-item-title">${escapeHtml(ans.title)}</div>
                <div class="sub-item-date">Answered: ${escapeHtml(formatDisplayDate(ans.dateAnswered))}</div>
              </div>
              <div class="sub-item-actions">
                <button class="btn btn-ghost btn-sm" data-action="edit-answered" data-ans-id="${escapeHtml(ans.id)}">Edit</button>
                <button class="btn btn-danger btn-sm" data-action="delete-answered" data-ans-id="${escapeHtml(ans.id)}">Delete</button>
              </div>
            </div>
            ${ans.explanation ? `<p class="sub-item-text">${escapeHtml(ans.explanation)}</p>` : ''}
          </div>
        `
                )
                .join('')
        }
      </div>
    </div>
  `;

  // Wire card actions
  card.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'toggle-priority') {
      prayer.isPriority = !prayer.isPriority;
      saveState();
      render();
      showToast(prayer.isPriority ? 'Added to Priority list' : 'Removed from Priority list');
    } else if (action === 'reopen-prayer') {
      prayer.isAnswered = false;
      prayer.answeredDate = '';
      saveState();
      render();
      showToast('Prayer moved back to Active');
    } else if (action === 'pray-now') {
      openPrayNow(prayer);
    } else if (action === 'mark-prayed') {
      prayer.lastPrayedDate = todayStr();
      saveState();
      render();
      showToast('Marked as prayed today');
    } else if (action === 'delete-prayer-quick') {
      if (confirm(`Delete "${prayer.title}" from its Group and Priority list?`)) {
        state.prayers = state.prayers.filter((x) => x.id !== prayer.id);
        saveState();
        render();
        showToast('Prayer deleted');
      }
    } else if (action === 'edit-prayer') {
      openPrayerModal(prayer);
    } else if (action === 'toggle-parent-info') {
      if (expandedParentInfo.has(prayer.id)) expandedParentInfo.delete(prayer.id);
      else expandedParentInfo.add(prayer.id);
      render();
    } else if (action === 'edit-parent-info') {
      openParentInfoModal(prayer);
    } else if (action === 'toggle-children') {
      if (expandedChildren.has(prayer.id)) expandedChildren.delete(prayer.id);
      else expandedChildren.add(prayer.id);
      render();
    } else if (action === 'add-child') {
      openChildModal(prayer.id, null, false);
    } else if (action === 'pray-child') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      if (ch) openPrayNowForChild(prayer, ch);
    } else if (action === 'answer-child') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      if (ch) openAnsweredModal(prayer, null, 'child', ch);
    } else if (action === 'reopen-child') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      if (ch) {
        ch.isAnswered = false;
        ch.answeredDate = '';
        saveState();
        render();
        showToast(`${ch.name}'s prayer reopened`);
      }
    } else if (action === 'new-child-prayer') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      if (ch) {
        openChildModal(prayer.id, ch, false, true);
      }
    } else if (action === 'toggle-grandchildren') {
      const cid = btn.dataset.childId;
      if (expandedGrandchildren.has(cid)) expandedGrandchildren.delete(cid);
      else expandedGrandchildren.add(cid);
      render();
    } else if (action === 'toggle-child-additional') {
      const cid = btn.dataset.childId;
      if (expandedChildAdditional.has(cid)) expandedChildAdditional.delete(cid);
      else expandedChildAdditional.add(cid);
      render();
    } else if (action === 'toggle-answered-child-additional') {
      const cid = btn.dataset.childId;
      if (showAnsweredChildAdditional.has(cid)) showAnsweredChildAdditional.delete(cid);
      else showAnsweredChildAdditional.add(cid);
      render();
    } else if (action === 'add-child-additional') {
      openAdditionalModal(prayer.id, null, btn.dataset.childId, null);
    } else if (action === 'edit-child-additional') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const sub = ch && (ch.additionalRequests || []).find((a) => a.id === btn.dataset.subId);
      if (sub) openAdditionalModal(prayer.id, sub, ch.id, null);
    } else if (action === 'pray-child-additional') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const sub = ch && (ch.additionalRequests || []).find((a) => a.id === btn.dataset.subId);
      if (sub) openPrayNowForAdditional(prayer, sub, ch.name);
    } else if (action === 'answer-child-additional') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const sub = ch && (ch.additionalRequests || []).find((a) => a.id === btn.dataset.subId);
      if (sub) openAnsweredModal(prayer, null, 'child-additional', sub, ch, null);
    } else if (action === 'reopen-child-additional') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const sub = ch && (ch.additionalRequests || []).find((a) => a.id === btn.dataset.subId);
      if (sub) {
        sub.isAnswered = false;
        sub.answeredDate = '';
        saveState();
        render();
        showToast('Additional request reopened');
      }
    } else if (action === 'add-grandchild') {
      openGrandchildModal(prayer.id, btn.dataset.childId, null, false);
    } else if (action === 'edit-grandchild') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === btn.dataset.gcId);
      if (gc) openGrandchildModal(prayer.id, ch.id, gc, false);
    } else if (action === 'pray-grandchild') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === btn.dataset.gcId);
      if (gc) openPrayNowForGrandchild(prayer, ch, gc);
    } else if (action === 'answer-grandchild') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === btn.dataset.gcId);
      if (gc) openAnsweredModal(prayer, null, 'grandchild', gc, ch, gc);
    } else if (action === 'reopen-grandchild') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === btn.dataset.gcId);
      if (gc) {
        gc.isAnswered = false;
        gc.answeredDate = '';
        saveState();
        render();
        showToast(`${gc.name}'s prayer reopened`);
      }
    } else if (action === 'new-grandchild-prayer') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === btn.dataset.gcId);
      if (gc) openGrandchildModal(prayer.id, ch.id, gc, true);
    } else if (action === 'toggle-gc-additional') {
      const gcid = btn.dataset.gcId;
      if (expandedGrandchildAdditional.has(gcid)) expandedGrandchildAdditional.delete(gcid);
      else expandedGrandchildAdditional.add(gcid);
      render();
    } else if (action === 'toggle-answered-gc-additional') {
      const gcid = btn.dataset.gcId;
      if (showAnsweredGrandchildAdditional.has(gcid)) showAnsweredGrandchildAdditional.delete(gcid);
      else showAnsweredGrandchildAdditional.add(gcid);
      render();
    } else if (action === 'add-gc-additional') {
      openAdditionalModal(prayer.id, null, btn.dataset.childId, btn.dataset.gcId);
    } else if (action === 'edit-gc-additional') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === btn.dataset.gcId);
      const sub = gc && (gc.additionalRequests || []).find((a) => a.id === btn.dataset.subId);
      if (sub) openAdditionalModal(prayer.id, sub, ch.id, gc.id);
    } else if (action === 'pray-gc-additional') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === btn.dataset.gcId);
      const sub = gc && (gc.additionalRequests || []).find((a) => a.id === btn.dataset.subId);
      if (sub) openPrayNowForAdditional(prayer, sub, gc.name);
    } else if (action === 'answer-gc-additional') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === btn.dataset.gcId);
      const sub = gc && (gc.additionalRequests || []).find((a) => a.id === btn.dataset.subId);
      if (sub) openAnsweredModal(prayer, null, 'grandchild-additional', sub, ch, gc);
    } else if (action === 'reopen-gc-additional') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === btn.dataset.gcId);
      const sub = gc && (gc.additionalRequests || []).find((a) => a.id === btn.dataset.subId);
      if (sub) {
        sub.isAnswered = false;
        sub.answeredDate = '';
        saveState();
        render();
        showToast('Additional request reopened');
      }
    } else if (action === 'toggle-child-info') {
      const cid = btn.dataset.childId;
      if (expandedChildInfo.has(cid)) expandedChildInfo.delete(cid);
      else expandedChildInfo.add(cid);
      render();
    } else if (action === 'edit-child') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      if (ch) openChildModal(prayer.id, ch, false);
    } else if (action === 'edit-child-info') {
      const ch = (prayer.children || []).find((c) => c.id === btn.dataset.childId);
      if (ch) openChildModal(prayer.id, ch, true);
    } else if (action === 'toggle-additional') {
      if (expandedAdditional.has(prayer.id)) expandedAdditional.delete(prayer.id);
      else expandedAdditional.add(prayer.id);
      render();
    } else if (action === 'toggle-answered-additional') {
      if (showAnsweredAdditional.has(prayer.id)) showAnsweredAdditional.delete(prayer.id);
      else showAnsweredAdditional.add(prayer.id);
      render();
    } else if (action === 'add-additional') {
      openAdditionalModal(prayer.id, null);
    } else if (action === 'pray-additional') {
      const sub = prayer.additionalRequests.find((a) => a.id === btn.dataset.subId);
      if (sub) openPrayNowForAdditional(prayer, sub);
    } else if (action === 'answer-additional') {
      const sub = prayer.additionalRequests.find((a) => a.id === btn.dataset.subId);
      if (sub) openAnsweredModal(prayer, null, 'additional', sub);
    } else if (action === 'reopen-additional') {
      const sub = prayer.additionalRequests.find((a) => a.id === btn.dataset.subId);
      if (sub) {
        sub.isAnswered = false;
        sub.answeredDate = '';
        saveState();
        render();
        showToast('Additional request reopened');
      }
    } else if (action === 'edit-additional') {
      const sub = prayer.additionalRequests.find((a) => a.id === btn.dataset.subId);
      if (sub) openAdditionalModal(prayer.id, sub);
    } else if (action === 'promote-additional') {
      const sub = prayer.additionalRequests.find((a) => a.id === btn.dataset.subId);
      if (sub) openPromoteModal(prayer, sub);
    } else if (action === 'toggle-answered') {
      if (expandedAnswered.has(prayer.id)) expandedAnswered.delete(prayer.id);
      else expandedAnswered.add(prayer.id);
      render();
    } else if (action === 'add-answered') {
      openAnsweredModal(prayer, null, 'parent', null);
    } else if (action === 'edit-answered') {
      const ans = prayer.answeredPrayers.find((a) => a.id === btn.dataset.ansId);
      if (ans) openAnsweredModal(prayer, ans, 'parent', null);
    } else if (action === 'delete-answered') {
      if (confirm('Delete this answered prayer record?')) {
        const removed = prayer.answeredPrayers.find((a) => a.id === btn.dataset.ansId);
        prayer.answeredPrayers = prayer.answeredPrayers.filter((a) => a.id !== btn.dataset.ansId);
        if (removed) {
          if (removed.linkedAdditionalId) {
            if (removed.linkedChildId && removed.linkedGrandchildId) {
              const ch = (prayer.children || []).find((c) => c.id === removed.linkedChildId);
              const gc = ch && (ch.grandchildren || []).find((g) => g.id === removed.linkedGrandchildId);
              const sub = gc && (gc.additionalRequests || []).find((a) => a.id === removed.linkedAdditionalId);
              if (sub) {
                sub.isAnswered = false;
                sub.answeredDate = '';
              }
            } else if (removed.linkedChildId) {
              const ch = (prayer.children || []).find((c) => c.id === removed.linkedChildId);
              const sub = ch && (ch.additionalRequests || []).find((a) => a.id === removed.linkedAdditionalId);
              if (sub) {
                sub.isAnswered = false;
                sub.answeredDate = '';
              }
            } else {
              const sub = prayer.additionalRequests.find((a) => a.id === removed.linkedAdditionalId);
              if (sub) {
                sub.isAnswered = false;
                sub.answeredDate = '';
              }
            }
          } else if (removed.linkedChildId && removed.linkedGrandchildId) {
            const ch = (prayer.children || []).find((c) => c.id === removed.linkedChildId);
            const gc = ch && (ch.grandchildren || []).find((g) => g.id === removed.linkedGrandchildId);
            if (gc) {
              if (removed.linkedGrandchildWhole) {
                gc.isAnswered = false;
                gc.answeredDate = '';
              } else {
                gc.note = unmarkNumberedLineAnswered(gc.note, removed);
              }
            }
          } else if (removed.linkedChildId) {
            const ch = (prayer.children || []).find((c) => c.id === removed.linkedChildId);
            if (ch) {
              if (removed.linkedChildWhole) {
                ch.isAnswered = false;
                ch.answeredDate = '';
              } else {
                ch.prayerText = unmarkNumberedLineAnswered(ch.prayerText, removed);
              }
            }
          } else {
            prayer.text = unmarkNumberedLineAnswered(prayer.text, removed);
          }
        }
        saveState();
        render();
        showToast('Answered record deleted');
      }
    }
  });

  return card;
}

// ==========================================================================
// Pray Now Full-Screen Mode
// ==========================================================================

function renderPrayNowRawText(rawText) {
  const textEl = document.getElementById('pray-now-text');
  const toggleWrap = document.getElementById('pray-now-answered-toggle-wrap');
  const toggleBtn = document.getElementById('btn-pray-now-toggle-answered');

  if (!String(rawText || '').trim()) {
    textEl.textContent = '(No prayer text entered yet)';
    toggleWrap.classList.add('hidden');
    return;
  }

  const formatted = formatPrayerTextHtml(rawText, !prayNowShowAnsweredLines);
  textEl.innerHTML = formatted.html;

  if (formatted.answeredCount > 0 && formatted.openCount > 0) {
    toggleWrap.classList.remove('hidden');
    const plural = formatted.answeredCount === 1 ? 'item' : 'items';
    toggleBtn.textContent = prayNowShowAnsweredLines
      ? `Hide ${formatted.answeredCount} answered ${plural}`
      : `Show ${formatted.answeredCount} answered ${plural}`;
  } else {
    toggleWrap.classList.add('hidden');
  }
}

function renderPrayNowText(prayer) {
  renderPrayNowRawText(prayer.text);
}

function openPrayNow(prayer) {
  savedScrollY = window.scrollY;
  currentPrayNowPrayerId = prayer.id;
  currentPrayNowChildId = null;
  currentPrayNowGrandchildId = null;
  prayNowShowAnsweredLines = false;

  const overlay = document.getElementById('pray-now-overlay');
  const group = getGroupById(prayer.groupId);
  const showElapsed = state.settings.showElapsedCounter && !prayer.hideElapsed;

  document.getElementById('pray-now-title').textContent = prayer.title;

  const metaParts = [];
  if (group) metaParts.push(group.title);
  metaParts.push(`Created ${formatDisplayDate(prayer.dateCreated)}`);
  if (showElapsed) metaParts.push(formatElapsedLabel(prayer));
  document.getElementById('pray-now-submeta').textContent = metaParts.join('  •  ');

  renderPrayNowText(prayer);

  const addWrap = document.getElementById('pray-now-additional-wrap');
  const addList = document.getElementById('pray-now-additional-list');
  const openAdditional = prayer.additionalRequests.filter((item) => !item.isAnswered);
  if (openAdditional.length > 0) {
    addWrap.classList.remove('hidden');
    addList.innerHTML = openAdditional
      .map(
        (item) => `<li><span class="pray-now-add-date">${escapeHtml(formatDisplayDate(item.date))}:</span>${escapeHtml(item.text)}</li>`
      )
      .join('');
  } else {
    addWrap.classList.add('hidden');
    addList.innerHTML = '';
  }

  applyPrayFontSize();
  document.getElementById('pray-now-body').scrollTop = 0;
  overlay.classList.remove('hidden');
  updateBodyScrollLock();
}

function renderPrayNowAdditionalList(items) {
  const addWrap = document.getElementById('pray-now-additional-wrap');
  const addList = document.getElementById('pray-now-additional-list');
  const openItems = (Array.isArray(items) ? items : []).filter((item) => !item.isAnswered);
  if (openItems.length > 0) {
    addWrap.classList.remove('hidden');
    addList.innerHTML = openItems
      .map(
        (item) => `<li><span class="pray-now-add-date">${escapeHtml(formatDisplayDate(item.date))}:</span>${escapeHtml(item.text)}</li>`
      )
      .join('');
  } else {
    addWrap.classList.add('hidden');
    addList.innerHTML = '';
  }
}

function openPrayNowForChild(parentPrayer, child) {
  savedScrollY = window.scrollY;
  currentPrayNowPrayerId = parentPrayer.id;
  currentPrayNowChildId = child.id;
  currentPrayNowGrandchildId = null;
  prayNowShowAnsweredLines = false;

  const overlay = document.getElementById('pray-now-overlay');
  const group = getGroupById(parentPrayer.groupId);

  document.getElementById('pray-now-title').textContent = child.name;

  const metaParts = [];
  if (group) metaParts.push(group.title);
  metaParts.push(`Child of ${parentPrayer.title}`);
  document.getElementById('pray-now-submeta').textContent = metaParts.join('  •  ');

  renderPrayNowRawText(child.prayerText);
  renderPrayNowAdditionalList(child.additionalRequests);

  applyPrayFontSize();
  document.getElementById('pray-now-body').scrollTop = 0;
  overlay.classList.remove('hidden');
  updateBodyScrollLock();
}

function openPrayNowForGrandchild(parentPrayer, child, grandchild) {
  savedScrollY = window.scrollY;
  currentPrayNowPrayerId = parentPrayer.id;
  currentPrayNowChildId = child.id;
  currentPrayNowGrandchildId = grandchild.id;
  prayNowShowAnsweredLines = false;

  const overlay = document.getElementById('pray-now-overlay');
  const group = getGroupById(parentPrayer.groupId);

  document.getElementById('pray-now-title').textContent = grandchild.name;

  const metaParts = [];
  if (group) metaParts.push(group.title);
  metaParts.push(`Child of ${child.name} (${parentPrayer.title})`);
  document.getElementById('pray-now-submeta').textContent = metaParts.join('  •  ');

  renderPrayNowRawText(grandchild.note);
  renderPrayNowAdditionalList(grandchild.additionalRequests);

  applyPrayFontSize();
  document.getElementById('pray-now-body').scrollTop = 0;
  overlay.classList.remove('hidden');
  updateBodyScrollLock();
}

function openPrayNowForAdditional(parentPrayer, subItem, ownerLabel = '') {
  savedScrollY = window.scrollY;
  currentPrayNowPrayerId = parentPrayer.id;
  currentPrayNowChildId = null;
  currentPrayNowGrandchildId = null;
  prayNowShowAnsweredLines = false;

  const overlay = document.getElementById('pray-now-overlay');
  const group = getGroupById(parentPrayer.groupId);

  const label = ownerLabel || parentPrayer.title;
  document.getElementById('pray-now-title').textContent = `${label} — Additional Request`;

  const metaParts = [];
  if (group) metaParts.push(group.title);
  if (ownerLabel && ownerLabel !== parentPrayer.title) metaParts.push(parentPrayer.title);
  metaParts.push(`Added ${formatDisplayDate(subItem.date)}`);
  document.getElementById('pray-now-submeta').textContent = metaParts.join('  •  ');

  renderPrayNowRawText(subItem.text);
  renderPrayNowAdditionalList([]);

  applyPrayFontSize();
  document.getElementById('pray-now-body').scrollTop = 0;
  overlay.classList.remove('hidden');
  updateBodyScrollLock();
}

function closePrayNow(markPrayed = false) {
  const pId = currentPrayNowPrayerId;
  currentPrayNowPrayerId = null;
  currentPrayNowChildId = null;
  currentPrayNowGrandchildId = null;
  document.getElementById('pray-now-overlay').classList.add('hidden');
  updateBodyScrollLock();
  if (markPrayed && pId) {
    const p = getPrayerById(pId);
    if (p && !p.isAnswered) {
      p.lastPrayedDate = todayStr();
      saveState();
      render();
      showToast('Marked as prayed today');
    }
  }
  window.scrollTo({ top: savedScrollY, behavior: 'instant' });
}

function applyPrayFontSize() {
  const size = Math.min(34, Math.max(13, Number(state.settings.prayFontSize) || 19));
  state.settings.prayFontSize = size;
  document.getElementById('pray-now-text').style.fontSize = `${size}px`;
  document.getElementById('pray-now-additional-list').style.fontSize = `${Math.max(13, size - 2)}px`;
}

// ==========================================================================
// Thanks (Gratitude List) & Offline .docx / .txt Importer (v5)
// ==========================================================================

function stripLeadingListPrefix(str) {
  return String(str || '')
    .replace(/^\s*(?:(?:\(?\d{1,4}\)?[.)\-:])|(?:[•▪◦‣–—\-*]))\s+/, '')
    .trim();
}

function parseThanksTxt(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => stripLeadingListPrefix(line.replace(/\u00a0/g, ' ')))
    .filter((line) => line.length > 0);
}

// Pure-JS offline .docx reader using native browser DecompressionStream('deflate-raw')
async function parseDocxBuffer(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  // Locate End of Central Directory (EOCD)
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error('Invalid .docx archive.');

  const cdCount = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const entries = new Map();
  const decoder = new TextDecoder('utf-8');

  let ptr = cdOffset;
  for (let i = 0; i < cdCount; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);
    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    entries.set(name, { method, compSize, localHeaderOffset });
    ptr += 46 + nameLen + extraLen + commentLen;
  }

  const docEntry = entries.get('word/document.xml');
  if (!docEntry) throw new Error('Could not find document text inside this .docx file.');

  const lh = docEntry.localHeaderOffset;
  const fnLen = view.getUint16(lh + 26, true);
  const exLen = view.getUint16(lh + 28, true);
  const dataStart = lh + 30 + fnLen + exLen;
  const rawSlice = bytes.subarray(dataStart, dataStart + docEntry.compSize);

  let xmlText = '';
  if (docEntry.method === 0) {
    xmlText = decoder.decode(rawSlice);
  } else if (docEntry.method === 8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser does not support offline .docx decompression. Please save as .txt and import.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([rawSlice]).stream().pipeThrough(ds);
    const outBuf = await new Response(stream).arrayBuffer();
    xmlText = decoder.decode(outBuf);
  } else {
    throw new Error('Unsupported zip compression method in .docx.');
  }

  const domParser = new DOMParser();
  const doc = domParser.parseFromString(xmlText, 'application/xml');
  const paragraphs = doc.getElementsByTagNameNS('*', 'p');
  const items = [];

  for (let i = 0; i < paragraphs.length; i++) {
    const p = paragraphs[i];
    let buf = '';
    const walk = (node) => {
      if (!node || !node.childNodes) return;
      for (let c = 0; c < node.childNodes.length; c++) {
        const child = node.childNodes[c];
        if (child.nodeType !== 1) continue;
        const local = child.localName || child.nodeName.replace(/^.*:/, '');
        if (local === 't') {
          buf += child.textContent || '';
        } else if (local === 'tab') {
          buf += ' ';
        } else if (local === 'br' || local === 'cr') {
          buf += '\n';
        } else {
          walk(child);
        }
      }
    };
    walk(p);

    // Split on soft line breaks if any, clean prefixes, and collect non-empty entries
    buf.split(/\r?\n/).forEach((part) => {
      const cleaned = stripLeadingListPrefix(part.replace(/\u00a0/g, ' ').replace(/\s+/g, ' '));
      if (cleaned) items.push(cleaned);
    });
  }

  return items;
}

function openThanksOverlay() {
  savedScrollY = window.scrollY;
  thanksReorderMode = false;
  pendingThanksImport = null;
  document.getElementById('thanks-import-preview').classList.add('hidden');
  renderThanksList();
  applyThanksFontSize();
  document.getElementById('thanks-body').scrollTop = 0;
  document.getElementById('thanks-overlay').classList.remove('hidden');
  updateBodyScrollLock();
}

function closeThanksOverlay() {
  thanksReorderMode = false;
  pendingThanksImport = null;
  document.getElementById('thanks-import-preview').classList.add('hidden');
  document.getElementById('thanks-overlay').classList.add('hidden');
  updateBodyScrollLock();
  window.scrollTo({ top: savedScrollY, behavior: 'instant' });
}

function applyThanksFontSize() {
  const size = Math.min(34, Math.max(13, Number(state.settings.thanksFontSize) || 18));
  state.settings.thanksFontSize = size;
  document.getElementById('thanks-list-container').style.fontSize = `${size}px`;
}

function openThanksItemModal(item) {
  const isEdit = Boolean(item);
  document.getElementById('modal-thanks-item-heading').textContent = isEdit ? 'Edit Thankful Item' : 'Add Thankful Item';
  document.getElementById('thanks-item-edit-id').value = isEdit ? item.id : '';
  document.getElementById('thanks-item-text-input').value = isEdit ? item.text : '';
  openModal('modal-thanks-item');
}

function renderThanksList() {
  if (!Array.isArray(state.thanks)) state.thanks = [];
  const items = state.thanks;
  const count = items.length;

  document.getElementById('badge-thanks').textContent = String(count);
  document.getElementById('thanks-overlay-submeta').textContent =
    count === 0
      ? 'Things I am thankful to God for'
      : `${count} thing${count === 1 ? '' : 's'} I am thankful to God for`;

  const reorderBtn = document.getElementById('btn-thanks-reorder');
  if (count < 2) thanksReorderMode = false;
  reorderBtn.classList.toggle('hidden', count < 2);
  reorderBtn.classList.toggle('btn-reorder-active', thanksReorderMode);
  reorderBtn.textContent = thanksReorderMode ? 'Done Reordering' : '↕ Reorder';

  const container = document.getElementById('thanks-list-container');
  if (count === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>Your Thanks List Is Empty</h3>
        <p>Tap <strong>+ Add Item</strong> to write or dictate what you are thankful for, or tap <strong>Import .docx / .txt</strong> to bring in your existing Word document.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = '';

  if (thanksReorderMode) {
    const banner = document.createElement('div');
    banner.className = 'reorder-banner';
    banner.innerHTML = `
      <span>Tap <strong>&#10514; Top</strong>, <strong>&uarr;</strong> / <strong>&darr;</strong>, or drag <strong>&#8942;&#8942;</strong> to arrange your Thanks list.</span>
      <button type="button" class="btn btn-primary btn-sm" id="btn-thanks-done-reorder">Done Reordering</button>
    `;
    banner.querySelector('#btn-thanks-done-reorder').addEventListener('click', () => {
      thanksReorderMode = false;
      renderThanksList();
    });
    container.appendChild(banner);

    let draggedIdx = null;
    items.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'reorder-row';
      row.draggable = true;
      row.innerHTML = `
        <div class="reorder-left">
          <span class="drag-handle" title="Drag to reorder" aria-hidden="true">&#8942;&#8942;</span>
          <span class="reorder-num">${idx + 1}.</span>
          <div class="reorder-info">
            <div class="reorder-title">${escapeHtml(item.text)}</div>
          </div>
        </div>
        <div class="reorder-controls">
          <button type="button" class="btn btn-secondary reorder-btn" data-move="top" title="Move to Top" ${idx === 0 ? 'disabled' : ''}>&#10514;</button>
          <button type="button" class="btn btn-secondary reorder-btn" data-move="up" title="Move Up" ${idx === 0 ? 'disabled' : ''}>&uarr;</button>
          <button type="button" class="btn btn-secondary reorder-btn" data-move="down" title="Move Down" ${idx === items.length - 1 ? 'disabled' : ''}>&darr;</button>
        </div>
      `;

      row.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-move]');
        if (!btn || btn.disabled) return;
        const move = btn.dataset.move;
        if (move === 'top' && idx > 0) {
          const [moved] = state.thanks.splice(idx, 1);
          state.thanks.unshift(moved);
        } else if (move === 'up' && idx > 0) {
          [state.thanks[idx - 1], state.thanks[idx]] = [state.thanks[idx], state.thanks[idx - 1]];
        } else if (move === 'down' && idx < state.thanks.length - 1) {
          [state.thanks[idx], state.thanks[idx + 1]] = [state.thanks[idx + 1], state.thanks[idx]];
        } else {
          return;
        }
        saveState();
        renderThanksList();
      });

      row.addEventListener('dragstart', (e) => {
        draggedIdx = idx;
        row.classList.add('dragging');
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
      });
      row.addEventListener('dragend', () => {
        draggedIdx = null;
        row.classList.remove('dragging');
        container.querySelectorAll('.reorder-row.drag-over').forEach((el) => el.classList.remove('drag-over'));
      });
      row.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (draggedIdx === null || draggedIdx === idx) return;
        row.classList.add('drag-over');
      });
      row.addEventListener('dragleave', () => row.classList.remove('drag-over'));
      row.addEventListener('drop', (e) => {
        e.preventDefault();
        row.classList.remove('drag-over');
        if (draggedIdx === null || draggedIdx === idx) return;
        const [moved] = state.thanks.splice(draggedIdx, 1);
        state.thanks.splice(idx, 0, moved);
        saveState();
        renderThanksList();
      });

      container.appendChild(row);
    });
    return;
  }

  items.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'thanks-item-card';
    card.innerHTML = `
      <div class="thanks-item-left">
        <span class="thanks-item-num">${idx + 1}.</span>
        <p class="thanks-item-text">${escapeHtml(item.text)}</p>
      </div>
      <div class="thanks-item-actions">
        <button type="button" class="icon-btn icon-btn-sm" data-action="edit-thanks" title="Edit" aria-label="Edit">&#9998;</button>
        <button type="button" class="icon-btn icon-btn-sm" data-action="delete-thanks" title="Delete" aria-label="Delete">&#128465;</button>
      </div>
    `;
    card.querySelector('[data-action="edit-thanks"]').addEventListener('click', () => openThanksItemModal(item));
    card.querySelector('[data-action="delete-thanks"]').addEventListener('click', () => {
      if (confirm('Delete this item from your Thanks list?')) {
        state.thanks = state.thanks.filter((x) => x.id !== item.id);
        saveState();
        renderThanksList();
        showToast('Thanks item deleted');
      }
    });
    container.appendChild(card);
  });
}

// ==========================================================================
// Modals: Group, Prayer, Additional, Promote, Answered
// ==========================================================================

function updateBodyScrollLock() {
  const anyModalOpen = document.querySelectorAll('.modal-backdrop:not(.hidden)').length > 0;
  const prayOpen = !document.getElementById('pray-now-overlay').classList.contains('hidden');
  const thanksOpen = !document.getElementById('thanks-overlay').classList.contains('hidden');
  document.body.style.overflow = anyModalOpen || prayOpen || thanksOpen ? 'hidden' : '';
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  modal.classList.remove('hidden');
  const body = modal.querySelector('.modal-body');
  if (body) body.scrollTop = 0;
  const micBar = document.getElementById(`mic-bar-${id}`);
  if (micBar) {
    micBar.classList.add('hidden');
    micBar.classList.remove('is-listening');
    micBar.textContent = '';
  }
  initDefaultDictationTarget(id);
  updateBodyScrollLock();
}

function closeModal(id) {
  stopDictation();
  clearModalDictationHighlights(id);
  const modal = document.getElementById(id);
  if (modal) modal.classList.add('hidden');
  updateBodyScrollLock();
}

function openGroupModal(group) {
  document.getElementById('modal-group-heading').textContent = group ? 'Rename Prayer Group' : 'New Prayer Group';
  document.getElementById('group-edit-id').value = group ? group.id : '';
  const input = document.getElementById('group-title-input');
  input.value = group ? group.title : '';
  openModal('modal-group');
}

function confirmDeleteGroup(group) {
  const count = state.prayers.filter((p) => p.groupId === group.id).length;
  const msg =
    count > 0
      ? `Delete "${group.title}" and all ${count} prayer(s) inside it? This cannot be undone.`
      : `Delete the group "${group.title}"?`;
  if (!confirm(msg)) return;
  state.groups = state.groups.filter((g) => g.id !== group.id);
  state.prayers = state.prayers.filter((p) => p.groupId !== group.id);
  if (activeGroupId === group.id) activeGroupId = null;
  saveState();
  render();
  showToast('Group deleted');
}

function resetExpandToggles() {
  document.querySelectorAll('[data-expand-target]').forEach((btn) => {
    const ta = document.getElementById(btn.dataset.expandTarget);
    if (ta) ta.classList.remove('is-expanded');
    btn.textContent = 'Expand';
    btn.setAttribute('aria-pressed', 'false');
  });
}

function openPrayerModal(prayer, defaultGroupId = null, defaultPriority = false) {
  if (state.groups.length === 0) {
    showToast('Create a Group first before adding a prayer.');
    openGroupModal(null);
    return;
  }

  const select = document.getElementById('prayer-group-select');
  select.innerHTML = state.groups
    .map((g) => `<option value="${escapeHtml(g.id)}">${escapeHtml(g.title)}</option>`)
    .join('');

  const isEdit = Boolean(prayer);
  document.getElementById('modal-prayer-heading').textContent = isEdit ? `Edit: ${prayer.title}` : 'New Prayer Request';
  document.getElementById('prayer-edit-id').value = isEdit ? prayer.id : '';
  select.value = isEdit ? prayer.groupId : defaultGroupId || activeGroupId || state.groups[0].id;
  document.getElementById('prayer-date-input').value = isEdit ? prayer.dateCreated : todayStr();
  document.getElementById('prayer-title-input').value = isEdit ? prayer.title : '';
  document.getElementById('prayer-text-input').value = isEdit ? prayer.text : '';
  document.getElementById('prayer-priority-check').checked = isEdit ? prayer.isPriority : defaultPriority;
  document.getElementById('prayer-hide-elapsed-check').checked = isEdit ? prayer.hideElapsed : false;

  resetExpandToggles();

  // Collapse Group, Date & Title when editing; expand when creating new
  const metaBtn = document.getElementById('btn-toggle-prayer-meta-form');
  const metaBody = document.getElementById('prayer-meta-form-body');
  const expandMeta = !isEdit;
  metaBtn.setAttribute('aria-expanded', String(expandMeta));
  metaBody.classList.toggle('hidden', !expandMeta);

  const delBtn = document.getElementById('btn-delete-prayer-in-modal');
  delBtn.classList.toggle('hidden', !isEdit);

  openModal('modal-prayer');
  const defaultPrayerField = isEdit
    ? document.getElementById('prayer-text-input')
    : document.getElementById('prayer-title-input');
  if (defaultPrayerField) setModalDictationTarget('modal-prayer', defaultPrayerField);
}

function openParentInfoModal(prayer) {
  document.getElementById('parent-info-prayer-id').value = prayer.id;
  document.getElementById('parent-info-subtitle').textContent = `Family details & birthdays for "${prayer.title}" (leave any field blank to hide it).`;
  document.getElementById('quick-person-name-input').value = (prayer.personName && prayer.personName.trim()) || prayer.title || '';
  document.getElementById('quick-birthday-input').value = prayer.birthday || '';
  document.getElementById('quick-spouse-name-input').value = prayer.spouseName || '';
  document.getElementById('quick-spouse-birthday-input').value = prayer.spouseBirthday || '';
  updateQuickInfoBirthdayLabels();
  openModal('modal-parent-info');
}

function openChildModal(prayerId, child, expandInfo = false, clearForNewPrayer = false) {
  const isEdit = Boolean(child);
  document.getElementById('modal-child-heading').textContent = isEdit ? 'Edit Child' : 'Add Child';
  document.getElementById('child-prayer-id').value = prayerId;
  document.getElementById('child-edit-id').value = isEdit ? child.id : '';
  document.getElementById('child-name-input').value = isEdit ? child.name : '';
  document.getElementById('child-prayer-input').value = isEdit ? (clearForNewPrayer ? '' : child.prayerText) : '';
  document.getElementById('child-birthday-input').value = isEdit ? (child.birthday || '') : '';
  document.getElementById('child-spouse-name-input').value = isEdit ? (child.spouseName || '') : '';
  document.getElementById('child-spouse-birthday-input').value = isEdit ? (child.spouseBirthday || '') : '';
  document.getElementById('btn-delete-child-in-modal').classList.toggle('hidden', !isEdit);

  updateChildBirthdayLabels();

  const infoToggleBtn = document.getElementById('btn-toggle-child-info-form');
  const infoBody = document.getElementById('child-info-form-body');
  infoToggleBtn.setAttribute('aria-expanded', String(Boolean(expandInfo)));
  infoBody.classList.toggle('hidden', !expandInfo);
  const hasSavedInfo = isEdit && hasChildAdditionalInfo(child);
  infoToggleBtn.firstElementChild.textContent = hasSavedInfo
    ? '+ Additional Info (Birthday & Spouse • Saved)'
    : '+ Additional Info (Birthday & Spouse)';

  const gcToggleBtn = document.getElementById('btn-toggle-child-gc-form');
  const gcBody = document.getElementById('child-gc-form-body');
  const gcQuickInput = document.getElementById('child-quick-gc-input');
  if (gcToggleBtn && gcBody && gcQuickInput) {
    gcQuickInput.value = '';
    gcToggleBtn.setAttribute('aria-expanded', 'false');
    gcBody.classList.add('hidden');
    const existingGcCount = isEdit && Array.isArray(child.grandchildren) ? child.grandchildren.length : 0;
    gcToggleBtn.firstElementChild.textContent = existingGcCount > 0
      ? `+ Quick-Add Their Children (${existingGcCount} saved)`
      : '+ Quick-Add Their Children (optional)';
  }

  resetExpandToggles();
  openModal('modal-child');
  const defaultChildField = clearForNewPrayer
    ? document.getElementById('child-prayer-input')
    : expandInfo
    ? document.getElementById('child-birthday-input')
    : document.getElementById('child-name-input');
  if (defaultChildField) setModalDictationTarget('modal-child', defaultChildField);
  if (expandInfo) {
    setTimeout(() => infoBody.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
  }
}

function openGrandchildModal(prayerId, childId, grandchild, clearForNewPrayer = false) {
  const isEdit = Boolean(grandchild);
  document.getElementById('modal-grandchild-heading').textContent = isEdit ? 'Edit Child' : 'Add Child';
  document.getElementById('grandchild-prayer-id').value = prayerId;
  document.getElementById('grandchild-child-id').value = childId;
  document.getElementById('grandchild-edit-id').value = isEdit ? grandchild.id : '';
  document.getElementById('grandchild-name-input').value = isEdit ? grandchild.name : '';
  document.getElementById('grandchild-birthday-input').value = isEdit ? (grandchild.birthday || '') : '';
  document.getElementById('grandchild-note-input').value = isEdit ? (clearForNewPrayer ? '' : (grandchild.note || '')) : '';
  document.getElementById('btn-delete-grandchild-in-modal').classList.toggle('hidden', !isEdit);
  updateGrandchildBirthdayLabel();
  resetExpandToggles();
  openModal('modal-grandchild');
  const defaultGcField = clearForNewPrayer
    ? document.getElementById('grandchild-note-input')
    : document.getElementById('grandchild-name-input');
  if (defaultGcField) setModalDictationTarget('modal-grandchild', defaultGcField);
}

function openAdditionalModal(prayerId, item, childId = null, grandchildId = null) {
  const isEdit = Boolean(item);
  document.getElementById('modal-additional-heading').textContent = isEdit ? 'Edit Additional Request' : 'Add Additional Request';
  document.getElementById('additional-prayer-id').value = prayerId;
  document.getElementById('additional-child-id').value = childId || '';
  document.getElementById('additional-grandchild-id').value = grandchildId || '';
  document.getElementById('additional-edit-id').value = isEdit ? item.id : '';
  document.getElementById('additional-date-input').value = isEdit ? item.date : todayStr();
  document.getElementById('additional-text-input').value = isEdit ? item.text : '';
  document.getElementById('btn-delete-additional-in-modal').classList.toggle('hidden', !isEdit);

  const noteEl = document.getElementById('additional-context-note');
  const prayer = getPrayerById(prayerId);
  if (noteEl && prayer) {
    if (childId && grandchildId) {
      const ch = (prayer.children || []).find((c) => c.id === childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === grandchildId);
      noteEl.textContent = gc ? `For ${gc.name} (under ${ch.name})` : '';
      noteEl.classList.toggle('hidden', !gc);
    } else if (childId) {
      const ch = (prayer.children || []).find((c) => c.id === childId);
      noteEl.textContent = ch ? `For ${ch.name} (under ${prayer.title})` : '';
      noteEl.classList.toggle('hidden', !ch);
    } else {
      noteEl.textContent = '';
      noteEl.classList.add('hidden');
    }
  }

  resetExpandToggles();
  openModal('modal-additional');
}

function openPromoteModal(parentPrayer, subItem) {
  document.getElementById('promote-prayer-id').value = parentPrayer.id;
  document.getElementById('promote-additional-id').value = subItem.id;
  const snippet = subItem.text.trim().split(/\r?\n/)[0].slice(0, 50);
  document.getElementById('promote-title-input').value = snippet || 'Promoted Prayer Request';
  document.getElementById('promote-date-input').value = subItem.date || todayStr();
  document.getElementById('promote-text-input').value = subItem.text;
  document.getElementById('promote-priority-check').checked = false;
  openModal('modal-promote');
}

function openAnsweredModal(prayer, ansItem, sourceType = 'parent', sourceObj = null, childObj = null, grandchildObj = null) {
  const isEdit = Boolean(ansItem);
  document.getElementById('modal-answered-heading').textContent = isEdit ? 'Edit Answered Prayer' : 'Log Answered Prayer';
  document.getElementById('answered-prayer-id').value = prayer.id;
  document.getElementById('answered-edit-id').value = isEdit ? ansItem.id : '';
  document.getElementById('answered-source-type').value = isEdit ? 'edit' : sourceType;
  document.getElementById('answered-source-id').value = !isEdit && sourceObj ? sourceObj.id : '';
  document.getElementById('answered-child-id').value = !isEdit && childObj ? childObj.id : (sourceType === 'child' && sourceObj ? sourceObj.id : '');
  document.getElementById('answered-grandchild-id').value = !isEdit && grandchildObj ? grandchildObj.id : (sourceType === 'grandchild' && sourceObj ? sourceObj.id : '');

  let defaultTitle = prayer.title;
  if (!isEdit && sourceType === 'child' && sourceObj) {
    defaultTitle = `${sourceObj.name} (${prayer.title})`;
  } else if (!isEdit && sourceType === 'grandchild' && sourceObj) {
    defaultTitle = childObj ? `${sourceObj.name} (${childObj.name})` : `${sourceObj.name} (${prayer.title})`;
  } else if (!isEdit && (sourceType === 'additional' || sourceType === 'child-additional' || sourceType === 'grandchild-additional') && sourceObj) {
    const firstLine = String(sourceObj.text || '').trim().split(/\r?\n/)[0];
    const owner =
      sourceType === 'grandchild-additional' && grandchildObj
        ? grandchildObj.name
        : sourceType === 'child-additional' && childObj
        ? childObj.name
        : prayer.title;
    defaultTitle = firstLine ? `${owner}: ${firstLine.slice(0, 90)}` : `${owner} — Additional Request`;
  }

  document.getElementById('answered-title-input').value = isEdit ? ansItem.title : defaultTitle;
  document.getElementById('answered-date-input').value = isEdit ? ansItem.dateAnswered : todayStr();
  document.getElementById('answered-explanation-input').value = isEdit ? ansItem.explanation : '';

  const pickerWrap = document.getElementById('answered-list-picker-wrap');
  const pickerEl = document.getElementById('answered-list-picker');
  const markLineWrap = document.getElementById('answered-mark-line-wrap');
  const markLineCheck = document.getElementById('answered-mark-line-check');
  const markChildWrap = document.getElementById('answered-mark-child-wrap');
  const markChildCheck = document.getElementById('answered-mark-child-check');
  const markChildLabel = document.getElementById('answered-mark-child-label');

  const isAdditionalSource = sourceType === 'additional' || sourceType === 'child-additional' || sourceType === 'grandchild-additional';
  const sourceText =
    sourceType === 'child' && sourceObj
      ? sourceObj.prayerText
      : sourceType === 'grandchild' && sourceObj
      ? sourceObj.note
      : sourceType === 'parent'
      ? prayer.text
      : '';
  const numberedItems = !isEdit && !isAdditionalSource ? parseNumberedLines(sourceText) : [];

  if (!isEdit && numberedItems.length > 0) {
    const wholeLabel =
      (sourceType === 'child' || sourceType === 'grandchild') && sourceObj
        ? `Whole Prayer (${sourceObj.name})`
        : `Whole Prayer (${prayer.title})`;
    pickerWrap.classList.remove('hidden');
    pickerEl.innerHTML =
      `<option value="whole">${escapeHtml(wholeLabel)}</option>` +
      numberedItems
        .map((it) => {
          const shortBody = it.body.length > 65 ? it.body.slice(0, 65) + '…' : it.body;
          const tag = it.isAnswered ? ' (Already answered)' : '';
          return `<option value="line:${it.lineIndex}">${it.num}. ${escapeHtml(shortBody)}${tag}</option>`;
        })
        .join('');
    pickerEl.value = 'whole';
    markLineWrap.classList.add('hidden');
    markLineCheck.checked = true;
  } else {
    pickerWrap.classList.add('hidden');
    pickerEl.innerHTML = '';
    markLineWrap.classList.add('hidden');
  }

  const notice = document.getElementById('answered-subprayers-notice');
  const openAddCount = prayer.additionalRequests.filter((a) => !a.isAnswered).length;
  notice.classList.toggle('hidden', isEdit || sourceType !== 'parent' || openAddCount === 0);

  if (!isEdit && (sourceType === 'child' || sourceType === 'grandchild') && sourceObj) {
    markChildWrap.classList.remove('hidden');
    markChildCheck.checked = true;
    markChildLabel.textContent = `Mark ${sourceObj.name}'s prayer as Answered (keeps tile & info intact)`;
  } else {
    markChildWrap.classList.add('hidden');
    markChildCheck.checked = false;
  }

  const markWrap = document.getElementById('answered-mark-parent-wrap');
  markWrap.classList.toggle('hidden', isEdit);
  document.getElementById('answered-mark-parent-check').checked = sourceType === 'parent';

  openModal('modal-answered');
}

// ==========================================================================
// Numbered List Helpers & Smarter Voice Dictation (Web Speech API)
// ==========================================================================

function getNextListNumber(text) {
  const lines = String(text || '').split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    const match = /^(\d+)\.\s*/.exec(trimmed);
    if (match) {
      return parseInt(match[1], 10) + 1;
    }
    break;
  }
  return 1;
}

function insertNumberedListItem(targetId) {
  const textarea = document.getElementById(targetId);
  if (!textarea) return;

  if (activeRecognition && activeMicTargetId === targetId) {
    pauseDictationForEdit(targetId);
  }

  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? textarea.value.length;
  const before = textarea.value.slice(0, start);
  const after = textarea.value.slice(end);
  const nextNum = getNextListNumber(before);

  const needsNewline = before.length > 0 && !before.endsWith('\n');
  const insertion = `${needsNewline ? '\n' : ''}${nextNum}. `;

  textarea.value = before + insertion + after;
  const newPos = before.length + insertion.length;
  textarea.focus();
  textarea.setSelectionRange(newPos, newPos);
}

function handleNumberedListEnter(e) {
  if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
  const textarea = e.target;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  if (start !== end) return;

  const before = textarea.value.slice(0, start);
  const after = textarea.value.slice(end);
  const lineStart = before.lastIndexOf('\n') + 1;
  const currentLine = before.slice(lineStart);
  const match = /^(\s*)(\d+)\.\s*(.*)$/.exec(currentLine);
  if (!match) return;

  e.preventDefault();
  const indent = match[1];
  const num = parseInt(match[2], 10);
  const content = match[3];

  if (content.trim() === '') {
    // Empty numbered item: clear the prefix and exit list cleanly
    const updatedBefore = before.slice(0, lineStart);
    textarea.value = updatedBefore + after;
    textarea.setSelectionRange(updatedBefore.length, updatedBefore.length);
  } else {
    // Continue to next number automatically
    const nextPrefix = `\n${indent}${num + 1}. `;
    textarea.value = before + nextPrefix + after;
    const newPos = before.length + nextPrefix.length;
    textarea.setSelectionRange(newPos, newPos);
  }
}

function shouldCapitalizeNext(text) {
  if (!text || text.trim().length === 0) return true;
  if (text.endsWith('\n')) return true;
  if (/(?:^|\n)\s*\d+\.\s*$/.test(text)) return true;
  if (/[.!?]\s*$/.test(text)) return true;
  return false;
}

function capitalizeFirstLetter(str) {
  return str.replace(/^([^a-zA-Z]*)([a-z])/, (_, prefix, ch) => prefix + ch.toUpperCase());
}

function appendSpokenChunk(baseText, rawChunk, prefixContext = '') {
  let text = String(baseText || '');
  const prefix = String(prefixContext || '');
  const chunk = String(rawChunk || '').trim();
  if (!chunk) return text;

  // Tokenize spoken list commands: "next item", "new item", "next number", "new line"
  const cmdRegex = /\b(next\s+item|new\s+item|next\s+number|new\s+line)\b[.,:;!?]*/gi;
  let lastIndex = 0;
  let match;

  function appendPlain(segment) {
    let clean = segment.trim();
    if (!clean) return;
    const combinedBefore = prefix + text;
    if (shouldCapitalizeNext(combinedBefore)) {
      clean = capitalizeFirstLetter(clean);
    }
    const needsSpace = text.length > 0 && !/[\s\n]$/.test(text);
    text += (needsSpace ? ' ' : '') + clean;
  }

  while ((match = cmdRegex.exec(chunk)) !== null) {
    appendPlain(chunk.slice(lastIndex, match.index));
    const cmd = match[1].toLowerCase().replace(/\s+/g, ' ');
    if (cmd === 'new line') {
      text = text.replace(/[ \t]+$/, '');
      text += '\n';
    } else {
      // "next item" or "next number"
      text = text.replace(/[ \t]+$/, '');
      const combinedBefore = prefix + text;
      const nextNum = getNextListNumber(combinedBefore);
      const needsNl = combinedBefore.length > 0 && !combinedBefore.endsWith('\n');
      text += `${needsNl ? '\n' : ''}${nextNum}. `;
    }
    lastIndex = cmdRegex.lastIndex;
  }

  appendPlain(chunk.slice(lastIndex));
  return text;
}

function getModalDictatableFields(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return [];
  return Array.from(modal.querySelectorAll('input[type="text"], textarea')).filter(
    (el) => !el.disabled && el.offsetParent !== null
  );
}

function getFieldDisplayLabel(el) {
  if (!el) return 'Field';
  if (el.id) {
    const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (lbl && lbl.textContent) {
      const cleaned = lbl.textContent
        .replace(/\s*\([^)]*\)/g, '')
        .trim();
      if (cleaned) return cleaned;
    }
  }
  return el.getAttribute('aria-label') || el.placeholder || 'Field';
}

function clearModalDictationHighlights(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.querySelectorAll('.dictate-target-active, .dictate-target-listening').forEach((el) => {
    el.classList.remove('dictate-target-active', 'dictate-target-listening');
  });
}

function setModalDictationTarget(modalId, el) {
  if (!modalId || !el) return;
  if (activeRecognition && activeMicModalId === modalId && activeMicTargetId && activeMicTargetId !== el.id) {
    pauseDictationForEdit(activeMicTargetId);
  }
  clearModalDictationHighlights(modalId);
  activeDictationTargets.set(modalId, el.id);
  el.classList.add('dictate-target-active');
  if (activeRecognition && activeMicTargetId === el.id) {
    el.classList.add('dictate-target-listening');
  }
}

function initDefaultDictationTarget(modalId) {
  const fields = getModalDictatableFields(modalId);
  if (fields.length === 0) return;
  const preferredOrder = {
    'modal-prayer': ['prayer-text-input', 'prayer-title-input'],
    'modal-group': ['group-title-input'],
    'modal-parent-info': ['quick-birthday-input', 'quick-person-name-input'],
    'modal-child': ['child-name-input', 'child-prayer-input'],
    'modal-grandchild': ['grandchild-name-input'],
    'modal-additional': ['additional-text-input'],
    'modal-promote': ['promote-title-input', 'promote-text-input'],
    'modal-answered': ['answered-explanation-input', 'answered-title-input'],
    'modal-thanks-item': ['thanks-item-text-input']
  };
  const prefs = preferredOrder[modalId] || [];
  let chosen = null;
  for (const pid of prefs) {
    const candidate = fields.find((f) => f.id === pid);
    if (candidate) {
      chosen = candidate;
      break;
    }
  }
  setModalDictationTarget(modalId, chosen || fields[0]);
}

function saveFieldCursor(el) {
  if (!el || !el.id) return;
  if (typeof el.selectionStart === 'number') {
    lastCursorPositions.set(el.id, {
      start: el.selectionStart,
      end: typeof el.selectionEnd === 'number' ? el.selectionEnd : el.selectionStart
    });
  }
}

function setModalMicBar(modalId, message, isListening = false) {
  const bar = document.getElementById(`mic-bar-${modalId}`);
  if (!bar) return;
  if (!message) {
    bar.classList.add('hidden');
    bar.classList.remove('is-listening');
    bar.textContent = '';
    return;
  }
  bar.textContent = message;
  bar.classList.toggle('is-listening', Boolean(isListening));
  bar.classList.remove('hidden');
}

function pauseDictationForEdit(targetId) {
  if (!activeRecognition || activeMicTargetId !== targetId) return;
  const rec = activeRecognition;
  const modalId = activeMicModalId;
  activeRecognition = null;
  activeMicTargetId = null;
  activeMicModalId = null;

  try {
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    rec.stop();
  } catch (_) {}

  const fieldEl = document.getElementById(targetId);
  if (fieldEl) fieldEl.classList.remove('dictate-target-listening');

  if (modalId) {
    const btn = document.querySelector(`[data-modal-mic="${modalId}"]`);
    if (btn) {
      btn.classList.remove('listening');
      const lbl = btn.querySelector('.mic-label');
      if (lbl) lbl.textContent = 'Dictate';
    }
    setModalMicBar(modalId, 'Paused for editing — tap Dictate to resume.', false);
  }
}

function toggleModalDictation(modalId, btnEl) {
  if (activeRecognition && activeMicModalId === modalId) {
    stopDictation();
    return;
  }
  stopDictation();

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    setModalMicBar(
      modalId,
      'Web microphone is unavailable in this view. Tap any field and use your keyboard microphone.',
      false
    );
    return;
  }

  // Resolve active target field for this modal (fallback to first visible text input/textarea)
  let targetId = activeDictationTargets.get(modalId);
  let fieldEl = targetId ? document.getElementById(targetId) : null;
  if (!fieldEl || fieldEl.offsetParent === null || fieldEl.disabled) {
    const fields = getModalDictatableFields(modalId);
    fieldEl = fields[0] || null;
  }
  if (!fieldEl) {
    setModalMicBar(modalId, 'Tap a text field first to dictate into it.', false);
    return;
  }

  targetId = fieldEl.id;
  setModalDictationTarget(modalId, fieldEl);

  const isMultiLine = fieldEl.tagName === 'TEXTAREA';
  const fieldLabel = getFieldDisplayLabel(fieldEl);

  const recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.continuous = true;
  recognition.interimResults = true;

  // Capture exact cursor/selection position (with mobile blur fallback) so dictation inserts at cursor
  const tracked = lastCursorPositions.get(targetId);
  let startPos = typeof fieldEl.selectionStart === 'number' ? fieldEl.selectionStart : fieldEl.value.length;
  let endPos = typeof fieldEl.selectionEnd === 'number' ? fieldEl.selectionEnd : fieldEl.value.length;
  if (tracked && document.activeElement !== fieldEl) {
    startPos = Math.min(tracked.start, fieldEl.value.length);
    endPos = Math.min(tracked.end, fieldEl.value.length);
  }
  dictationBaseBefore = fieldEl.value.slice(0, startPos);
  dictationBaseAfter = fieldEl.value.slice(endPos);
  dictationCommittedSegment = '';
  let lastCommittedIndex = 0;

  activeRecognition = recognition;
  activeMicTargetId = targetId;
  activeMicModalId = modalId;

  fieldEl.classList.add('dictate-target-listening');
  btnEl.classList.add('listening');
  const lbl = btnEl.querySelector('.mic-label');
  if (lbl) lbl.textContent = 'Stop';

  setModalMicBar(
    modalId,
    isMultiLine
      ? `Listening → ${fieldLabel} (say "new line" or "new item" for lists)`
      : `Listening → ${fieldLabel}`,
    true
  );

  const formatChunkForField = (baseSeg, piece) => {
    if (isMultiLine) {
      return appendSpokenChunk(baseSeg, piece, dictationBaseBefore);
    }
    const clean = String(piece || '').replace(/[\r\n]+/g, ' ').trim();
    if (!clean) return baseSeg;
    const needsSpace = baseSeg.length > 0 && !/\s$/.test(baseSeg);
    return baseSeg + (needsSpace ? ' ' : '') + clean;
  };

  recognition.onresult = (event) => {
    if (activeRecognition !== recognition) return;

    let interim = '';
    const startIdx = Math.max(event.resultIndex, lastCommittedIndex);
    for (let i = startIdx; i < event.results.length; i++) {
      const piece = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        dictationCommittedSegment = formatChunkForField(dictationCommittedSegment, piece);
        lastCommittedIndex = i + 1;
      } else {
        interim += piece;
      }
    }

    const inserted = interim.trim()
      ? formatChunkForField(dictationCommittedSegment, interim)
      : dictationCommittedSegment;

    const needsLeadingSpace =
      dictationBaseBefore.length > 0 &&
      !/[\s\n]$/.test(dictationBaseBefore) &&
      inserted.length > 0 &&
      !/^[\s\n]/.test(inserted);
    const needsTrailingSpace =
      dictationBaseAfter.length > 0 &&
      !/^[\s\n]/.test(dictationBaseAfter) &&
      inserted.length > 0 &&
      !/[\s\n]$/.test(inserted);

    const combined =
      dictationBaseBefore +
      (needsLeadingSpace ? ' ' : '') +
      inserted +
      (needsTrailingSpace ? ' ' : '') +
      dictationBaseAfter;

    isApplyingSpeech = true;
    fieldEl.value = combined;
    const caretPos = dictationBaseBefore.length + (needsLeadingSpace ? 1 : 0) + inserted.length;
    lastCursorPositions.set(targetId, { start: caretPos, end: caretPos });
    try { fieldEl.setSelectionRange(caretPos, caretPos); } catch (_) {}
    fieldEl.dispatchEvent(new Event('input', { bubbles: true }));
    isApplyingSpeech = false;
  };

  recognition.onerror = (event) => {
    if (activeRecognition !== recognition) return;
    setModalMicBar(
      modalId,
      event.error === 'not-allowed'
        ? 'Microphone permission was denied. You can also use your keyboard microphone.'
        : 'Dictation paused. Tap Dictate again or use your keyboard microphone.',
      false
    );
    stopDictation(false);
  };

  recognition.onend = () => {
    if (activeRecognition !== recognition) return;
    stopDictation(false);
  };

  try {
    recognition.start();
  } catch (err) {
    stopDictation();
  }
}

function stopDictation(hideStatus = true) {
  if (activeRecognition) {
    const rec = activeRecognition;
    activeRecognition = null;
    try {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      rec.stop();
    } catch (_) {}
  }
  if (activeMicTargetId) {
    const fieldEl = document.getElementById(activeMicTargetId);
    if (fieldEl) fieldEl.classList.remove('dictate-target-listening');
    activeMicTargetId = null;
  }
  if (activeMicModalId) {
    const modalId = activeMicModalId;
    activeMicModalId = null;
    const btn = document.querySelector(`[data-modal-mic="${modalId}"]`);
    if (btn) {
      btn.classList.remove('listening');
      const lbl = btn.querySelector('.mic-label');
      if (lbl) lbl.textContent = 'Dictate';
    }
    if (hideStatus) {
      setModalMicBar(modalId, '', false);
    }
  }
}

// ==========================================================================
// Settings, Themes & Animated Seasonal Canvas
// ==========================================================================

function applyThemeAndSettings() {
  const themeObj = THEMES.find((t) => t.id === state.settings.theme) || THEMES[5];
  document.body.setAttribute('data-theme', themeObj.id);
  const metaTheme = document.getElementById('meta-theme-color');
  if (metaTheme) metaTheme.setAttribute('content', themeObj.themeColor);

  document.getElementById('setting-motion').checked = Boolean(state.settings.motionEnabled);
  document.getElementById('setting-show-elapsed').checked = Boolean(state.settings.showElapsedCounter);
  document.getElementById('setting-neglected-days').value = String(getNeglectedThreshold());

  const themeLabel = document.getElementById('settings-theme-toggle-label');
  if (themeLabel) themeLabel.textContent = `Background & Theme • ${themeObj.name}`;
  renderThemeSwatches();
  BgAnimator.configure(themeObj.id, Boolean(state.settings.motionEnabled));
}

function renderThemeSwatches() {
  const grid = document.getElementById('theme-grid');
  grid.innerHTML = '';
  THEMES.forEach((t) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-swatch' + (state.settings.theme === t.id ? ' active' : '');
    btn.innerHTML = `
      <span class="swatch-preview" style="background: ${t.swatch};"></span>
      <span>${escapeHtml(t.name)}</span>
    `;
    btn.addEventListener('click', () => {
      state.settings.theme = t.id;
      saveState();
      applyThemeAndSettings();
    });
    grid.appendChild(btn);
  });
}

// Realistic 60fps Seasonal Canvas Background Animator (v17)
const BgAnimator = (() => {
  const canvas = document.getElementById('bg-canvas');
  const ctx = canvas.getContext('2d');
  let rafId = null;
  let particles = [];
  let shootingStar = null;
  let currentTheme = 'morning-sunrise';
  let enabled = true;
  let width = 0;
  let height = 0;

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }

  window.addEventListener('resize', () => {
    resize();
    if (enabled) initParticles();
  });

  function drawSnowflake(x, y, radius, angle, alpha, variant) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(0.8, radius * 0.13);

    const arm = radius;
    const b1 = arm * 0.48;
    const b2 = arm * 0.74;
    const s1 = arm * 0.30;
    const s2 = arm * 0.22;

    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      // Main crystal spoke
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -arm);
      // Inner V-barbs
      ctx.moveTo(0, -b1);
      ctx.lineTo(-s1 * 0.72, -b1 - s1 * 0.72);
      ctx.moveTo(0, -b1);
      ctx.lineTo(s1 * 0.72, -b1 - s1 * 0.72);
      // Outer V-barbs for larger flakes
      if (variant === 1 || arm >= 6.5) {
        ctx.moveTo(0, -b2);
        ctx.lineTo(-s2 * 0.72, -b2 - s2 * 0.72);
        ctx.moveTo(0, -b2);
        ctx.lineTo(s2 * 0.72, -b2 - s2 * 0.72);
      }
      ctx.stroke();
      ctx.rotate(Math.PI / 3);
    }

    // Subtle crystalline center hex dot
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha + 0.12)})`;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0.9, radius * 0.14), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawAutumnLeaf(p) {
    const s = p.size;
    const tilt = 0.45 + 0.55 * Math.abs(Math.cos(p.flutter));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.scale(1, tilt);
    ctx.globalAlpha = p.alpha;

    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.veinColor;
    ctx.lineWidth = 1;

    ctx.beginPath();
    if (p.leafType === 'maple') {
      // 5-lobed maple leaf silhouette
      ctx.moveTo(0, s * 0.85);
      ctx.lineTo(-s * 0.22, s * 0.45);
      ctx.lineTo(-s * 0.78, s * 0.55);
      ctx.lineTo(-s * 0.55, s * 0.15);
      ctx.lineTo(-s * 0.98, -s * 0.08);
      ctx.lineTo(-s * 0.45, -s * 0.25);
      ctx.lineTo(-s * 0.52, -s * 0.72);
      ctx.lineTo(-s * 0.16, -s * 0.48);
      ctx.lineTo(0, -s * 1.05);
      ctx.lineTo(s * 0.16, -s * 0.48);
      ctx.lineTo(s * 0.52, -s * 0.72);
      ctx.lineTo(s * 0.45, -s * 0.25);
      ctx.lineTo(s * 0.98, -s * 0.08);
      ctx.lineTo(s * 0.55, s * 0.15);
      ctx.lineTo(s * 0.78, s * 0.55);
      ctx.lineTo(s * 0.22, s * 0.45);
      ctx.closePath();
      ctx.fill();

      // Stem & 3 main veins
      ctx.beginPath();
      ctx.moveTo(0, s * 1.25);
      ctx.lineTo(0, -s * 0.85);
      ctx.moveTo(0, s * 0.25);
      ctx.lineTo(-s * 0.68, -s * 0.05);
      ctx.moveTo(0, s * 0.25);
      ctx.lineTo(s * 0.68, -s * 0.05);
      ctx.moveTo(0, -s * 0.1);
      ctx.lineTo(-s * 0.36, -s * 0.52);
      ctx.moveTo(0, -s * 0.1);
      ctx.lineTo(s * 0.36, -s * 0.52);
      ctx.stroke();
    } else {
      // Scalloped oak leaf silhouette
      ctx.moveTo(0, s * 0.9);
      ctx.bezierCurveTo(-s * 0.42, s * 0.72, -s * 0.55, s * 0.35, -s * 0.28, s * 0.22);
      ctx.bezierCurveTo(-s * 0.68, s * 0.1, -s * 0.72, -s * 0.26, -s * 0.32, -s * 0.35);
      ctx.bezierCurveTo(-s * 0.58, -s * 0.58, -s * 0.35, -s * 0.95, 0, -s * 1.05);
      ctx.bezierCurveTo(s * 0.35, -s * 0.95, s * 0.58, -s * 0.58, s * 0.32, -s * 0.35);
      ctx.bezierCurveTo(s * 0.72, -s * 0.26, s * 0.68, s * 0.1, s * 0.28, s * 0.22);
      ctx.bezierCurveTo(s * 0.55, s * 0.35, s * 0.42, s * 0.72, 0, s * 0.9);
      ctx.closePath();
      ctx.fill();

      // Stem & midrib with side veins
      ctx.beginPath();
      ctx.moveTo(0, s * 1.25);
      ctx.lineTo(0, -s * 0.88);
      ctx.moveTo(0, s * 0.35);
      ctx.lineTo(-s * 0.32, s * 0.12);
      ctx.moveTo(0, s * 0.35);
      ctx.lineTo(s * 0.32, s * 0.12);
      ctx.moveTo(0, -s * 0.15);
      ctx.lineTo(-s * 0.34, -s * 0.36);
      ctx.moveTo(0, -s * 0.15);
      ctx.lineTo(s * 0.34, -s * 0.36);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBlossomPetal(p) {
    const s = p.size;
    const tilt = 0.55 + 0.45 * Math.abs(Math.cos(p.flutter));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.scale(1, tilt);

    const grad = ctx.createRadialGradient(0, -s * 0.2, s * 0.1, 0, 0, s * 1.1);
    grad.addColorStop(0, p.innerColor);
    grad.addColorStop(1, p.outerColor);
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, s * 0.85);
    ctx.bezierCurveTo(-s * 0.85, s * 0.35, -s * 0.75, -s * 0.65, -s * 0.16, -s * 0.85);
    ctx.quadraticCurveTo(0, -s * 0.62, s * 0.16, -s * 0.85);
    ctx.bezierCurveTo(s * 0.75, -s * 0.65, s * 0.85, s * 0.35, 0, s * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSoftCloud(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const puffs = [
      { ox: 0, oy: 0, r: p.w * 0.26 },
      { ox: p.w * 0.22, oy: -p.w * 0.09, r: p.w * 0.32 },
      { ox: p.w * 0.48, oy: -p.w * 0.04, r: p.w * 0.28 },
      { ox: p.w * 0.68, oy: p.w * 0.03, r: p.w * 0.22 }
    ];
    for (const pf of puffs) {
      const g = ctx.createRadialGradient(pf.ox, pf.oy - pf.r * 0.2, pf.r * 0.1, pf.ox, pf.oy, pf.r);
      g.addColorStop(0, `rgba(255, 255, 255, ${p.alpha})`);
      g.addColorStop(0.65, `rgba(255, 255, 255, ${p.alpha * 0.55})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pf.ox, pf.oy, pf.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStar(p) {
    const alpha = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(p.phase));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = `rgba(242, 247, 255, ${alpha})`;
    if (p.sparkle) {
      const r = p.r * 2.4;
      const inner = p.r * 0.45;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(inner, -inner);
      ctx.lineTo(r, 0);
      ctx.lineTo(inner, inner);
      ctx.lineTo(0, r);
      ctx.lineTo(-inner, inner);
      ctx.lineTo(-r, 0);
      ctx.lineTo(-inner, -inner);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function initParticles() {
    particles = [];
    shootingStar = null;
    if (currentTheme === 'classic-parchment') return;

    const count =
      currentTheme === 'starry-night'
        ? 85
        : currentTheme === 'summer-sky'
        ? 7
        : currentTheme === 'autumn-leaves'
        ? 24
        : currentTheme === 'christmas'
        ? 54
        : currentTheme === 'winter-snow'
        ? 46
        : currentTheme === 'spring-meadow'
        ? 26
        : 22;

    const leafPalette = [
      { fill: '#b91c1c', vein: 'rgba(70, 12, 12, 0.45)' },
      { fill: '#c2410c', vein: 'rgba(68, 22, 6, 0.42)' },
      { fill: '#d97706', vein: 'rgba(84, 42, 4, 0.42)' },
      { fill: '#ca8a04', vein: 'rgba(78, 52, 4, 0.40)' },
      { fill: '#9a3412', vein: 'rgba(54, 18, 6, 0.45)' }
    ];
    const christmasLightColors = ['#fde047', '#f87171', '#4ade80', '#fef08a', '#fb923c'];

    for (let i = 0; i < count; i++) {
      if (currentTheme === 'christmas') {
        const isLight = i < 16;
        if (isLight) {
          particles.push({
            kind: 'light',
            x: Math.random() * width,
            y: Math.random() * (height * 0.42),
            r: 2.6 + Math.random() * 2.6,
            phase: Math.random() * Math.PI * 2,
            speed: 0.02 + Math.random() * 0.025,
            color: christmasLightColors[i % christmasLightColors.length]
          });
        } else {
          particles.push({
            kind: 'snowflake',
            x: Math.random() * width,
            y: Math.random() * height,
            r: 4.5 + Math.random() * 7.5,
            vy: 0.4 + Math.random() * 0.75,
            vx: (Math.random() - 0.5) * 0.45,
            angle: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 0.015,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.48 + Math.random() * 0.4,
            variant: i % 2
          });
        }
      } else if (currentTheme === 'autumn-leaves') {
        const pal = leafPalette[i % leafPalette.length];
        particles.push({
          kind: 'leaf',
          leafType: i % 2 === 0 ? 'maple' : 'oak',
          x: Math.random() * width,
          y: Math.random() * height,
          size: 11 + Math.random() * 11,
          vy: 0.55 + Math.random() * 0.85,
          vx: (Math.random() - 0.35) * 0.7,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.022,
          sway: Math.random() * Math.PI * 2,
          flutter: Math.random() * Math.PI * 2,
          flutterSpeed: 0.025 + Math.random() * 0.03,
          alpha: 0.74 + Math.random() * 0.22,
          color: pal.fill,
          veinColor: pal.vein
        });
      } else if (currentTheme === 'winter-snow') {
        particles.push({
          kind: 'snowflake',
          x: Math.random() * width,
          y: Math.random() * height,
          r: 4.5 + Math.random() * 8.5,
          vy: 0.42 + Math.random() * 0.8,
          vx: (Math.random() - 0.5) * 0.5,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.016,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.5 + Math.random() * 0.42,
          variant: i % 2
        });
      } else if (currentTheme === 'spring-meadow') {
        const pink = i % 3 !== 0;
        particles.push({
          kind: 'petal',
          x: Math.random() * width,
          y: Math.random() * height,
          size: 6.5 + Math.random() * 6.5,
          vy: 0.4 + Math.random() * 0.65,
          vx: 0.25 + Math.random() * 0.5,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.02,
          flutter: Math.random() * Math.PI * 2,
          flutterSpeed: 0.025 + Math.random() * 0.025,
          innerColor: pink ? 'rgba(255, 240, 246, 0.92)' : 'rgba(255, 255, 255, 0.92)',
          outerColor: pink ? 'rgba(249, 168, 212, 0.78)' : 'rgba(254, 240, 245, 0.72)'
        });
      } else if (currentTheme === 'summer-sky') {
        particles.push({
          kind: 'cloud',
          x: Math.random() * width,
          y: 36 + Math.random() * (height * 0.52),
          w: 130 + Math.random() * 130,
          vx: 0.14 + Math.random() * 0.24,
          alpha: 0.22 + Math.random() * 0.18
        });
      } else if (currentTheme === 'starry-night') {
        particles.push({
          kind: 'star',
          x: Math.random() * width,
          y: Math.random() * height,
          r: 0.8 + Math.random() * 1.7,
          phase: Math.random() * Math.PI * 2,
          speed: 0.014 + Math.random() * 0.026,
          sparkle: i < 16
        });
      } else {
        // morning-sunrise soft glowing golden bokeh motes
        particles.push({
          kind: 'mote',
          x: Math.random() * width,
          y: Math.random() * height,
          r: 4 + Math.random() * 9,
          vy: -(0.16 + Math.random() * 0.3),
          phase: Math.random() * Math.PI * 2,
          alpha: 0.2 + Math.random() * 0.24
        });
      }
    }
  }

  function step() {
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      if (p.kind === 'snowflake') {
        p.phase += 0.014;
        p.angle += p.spin;
        p.y += p.vy;
        p.x += p.vx + Math.sin(p.phase) * 0.42;
        if (p.y > height + 18) { p.y = -18; p.x = Math.random() * width; }
        if (p.x > width + 18) p.x = -18;
        if (p.x < -18) p.x = width + 18;
        drawSnowflake(p.x, p.y, p.r, p.angle, p.alpha, p.variant);
      } else if (p.kind === 'light') {
        p.phase += p.speed;
        const alpha = 0.28 + 0.62 * (0.5 + 0.5 * Math.sin(p.phase));
        const halo = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r * 4.5);
        halo.addColorStop(0, p.color);
        halo.addColorStop(0.35, p.color);
        halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.save();
        ctx.globalAlpha = alpha * 0.55;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'leaf') {
        p.sway += 0.018;
        p.flutter += p.flutterSpeed;
        p.angle += p.spin;
        p.y += p.vy;
        p.x += p.vx + Math.sin(p.sway) * 0.85;
        if (p.y > height + 28) { p.y = -28; p.x = Math.random() * width; }
        if (p.x > width + 28) p.x = -28;
        if (p.x < -28) p.x = width + 28;
        drawAutumnLeaf(p);
      } else if (p.kind === 'petal') {
        p.angle += p.spin;
        p.flutter += p.flutterSpeed;
        p.y += p.vy;
        p.x += p.vx + Math.sin(p.flutter) * 0.45;
        if (p.y > height + 20) { p.y = -20; p.x = Math.random() * width; }
        if (p.x > width + 20) p.x = -20;
        drawBlossomPetal(p);
      } else if (p.kind === 'cloud') {
        p.x += p.vx;
        if (p.x - p.w > width) p.x = -p.w;
        drawSoftCloud(p);
      } else if (p.kind === 'star') {
        p.phase += p.speed;
        drawStar(p);
      } else if (p.kind === 'mote') {
        p.phase += 0.014;
        p.y += p.vy;
        p.x += Math.sin(p.phase) * 0.28;
        if (p.y < -18) { p.y = height + 18; p.x = Math.random() * width; }
        const g = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r);
        g.addColorStop(0, `rgba(255, 250, 232, ${p.alpha})`);
        g.addColorStop(1, 'rgba(255, 245, 210, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Occasional gentle shooting star on Starry Night
    if (currentTheme === 'starry-night') {
      if (!shootingStar && Math.random() < 0.0035) {
        shootingStar = {
          x: width * (0.2 + Math.random() * 0.75),
          y: height * (0.05 + Math.random() * 0.3),
          vx: -(6 + Math.random() * 4),
          vy: 2.2 + Math.random() * 2,
          life: 1.0
        };
      }
      if (shootingStar) {
        ctx.save();
        const grad = ctx.createLinearGradient(
          shootingStar.x,
          shootingStar.y,
          shootingStar.x - shootingStar.vx * 8,
          shootingStar.y - shootingStar.vy * 8
        );
        grad.addColorStop(0, `rgba(255, 255, 255, ${shootingStar.life * 0.85})`);
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(shootingStar.x, shootingStar.y);
        ctx.lineTo(shootingStar.x - shootingStar.vx * 8, shootingStar.y - shootingStar.vy * 8);
        ctx.stroke();
        ctx.restore();
        shootingStar.x += shootingStar.vx;
        shootingStar.y += shootingStar.vy;
        shootingStar.life -= 0.025;
        if (shootingStar.life <= 0) shootingStar = null;
      }
    }

    rafId = requestAnimationFrame(step);
  }

  function configure(themeId, isEnabled) {
    currentTheme = themeId;
    enabled = isEnabled;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    resize();
    ctx.clearRect(0, 0, width, height);
    if (!enabled || themeId === 'classic-parchment') return;
    initParticles();
    rafId = requestAnimationFrame(step);
  }

  return { configure };
})();

// ==========================================================================
// 100% Offline Spreadsheet Importer (.csv and .xlsx) + JSON/CSV Export
// ==========================================================================

function parseCsvText(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => String(cell).trim() !== ''));
}

// Pure-JS offline XLSX reader using native browser DecompressionStream('deflate-raw')
async function parseXlsxBuffer(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  // Locate End of Central Directory (EOCD)
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error('Invalid .xlsx archive.');

  const cdCount = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const entries = new Map();
  const decoder = new TextDecoder('utf-8');

  let ptr = cdOffset;
  for (let i = 0; i < cdCount; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);
    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    entries.set(name, { method, compSize, localHeaderOffset });
    ptr += 46 + nameLen + extraLen + commentLen;
  }

  async function readEntryText(name) {
    const entry = entries.get(name);
    if (!entry) return null;
    const lh = entry.localHeaderOffset;
    const fnLen = view.getUint16(lh + 26, true);
    const exLen = view.getUint16(lh + 28, true);
    const dataStart = lh + 30 + fnLen + exLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + entry.compSize);

    if (entry.method === 0) {
      return decoder.decode(rawSlice);
    }
    if (entry.method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('This browser does not support offline .xlsx decompression. Please save as .csv and import.');
      }
      const ds = new DecompressionStream('deflate-raw');
      const stream = new Blob([rawSlice]).stream().pipeThrough(ds);
      const outBuf = await new Response(stream).arrayBuffer();
      return decoder.decode(outBuf);
    }
    throw new Error('Unsupported zip compression method in .xlsx.');
  }

  const domParser = new DOMParser();

  // Shared Strings
  const sharedStrings = [];
  const ssXml = await readEntryText('xl/sharedStrings.xml');
  if (ssXml) {
    const doc = domParser.parseFromString(ssXml, 'application/xml');
    const sis = doc.getElementsByTagName('si');
    for (let i = 0; i < sis.length; i++) {
      const ts = sis[i].getElementsByTagName('t');
      let txt = '';
      for (let j = 0; j < ts.length; j++) txt += ts[j].textContent || '';
      sharedStrings.push(txt);
    }
  }

  // Workbook sheet names & relationships
  const wbXml = await readEntryText('xl/workbook.xml');
  const relsXml = await readEntryText('xl/_rels/workbook.xml.rels');
  const relMap = new Map();
  if (relsXml) {
    const rDoc = domParser.parseFromString(relsXml, 'application/xml');
    const rels = rDoc.getElementsByTagName('Relationship');
    for (let i = 0; i < rels.length; i++) {
      const id = rels[i].getAttribute('Id');
      const target = rels[i].getAttribute('Target') || '';
      relMap.set(id, target.startsWith('/') ? target.slice(1) : target.startsWith('xl/') ? target : `xl/${target}`);
    }
  }

  const sheets = [];
  if (wbXml) {
    const wbDoc = domParser.parseFromString(wbXml, 'application/xml');
    const sheetEls = wbDoc.getElementsByTagName('sheet');
    for (let i = 0; i < sheetEls.length; i++) {
      const sName = sheetEls[i].getAttribute('name') || `Sheet ${i + 1}`;
      const rId = sheetEls[i].getAttribute('r:id') || sheetEls[i].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      const path = relMap.get(rId) || `xl/worksheets/sheet${i + 1}.xml`;
      sheets.push({ name: sName, path });
    }
  }

  function colLettersToIndex(ref) {
    const match = /^([A-Z]+)/i.exec(ref || '');
    if (!match) return -1;
    const letters = match[1].toUpperCase();
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return idx - 1;
  }

  const resultSheets = [];
  for (const sheet of sheets) {
    const xml = await readEntryText(sheet.path);
    if (!xml) continue;
    const doc = domParser.parseFromString(xml, 'application/xml');
    const rowEls = doc.getElementsByTagName('row');
    const rows = [];
    for (let r = 0; r < rowEls.length; r++) {
      const cells = rowEls[r].getElementsByTagName('c');
      const rowArr = [];
      for (let c = 0; c < cells.length; c++) {
        const cell = cells[c];
        const colIdx = colLettersToIndex(cell.getAttribute('r'));
        const type = cell.getAttribute('t');
        let val = '';
        if (type === 's') {
          const v = cell.getElementsByTagName('v')[0];
          const idx = v ? Number(v.textContent) : -1;
          val = sharedStrings[idx] ?? '';
        } else if (type === 'inlineStr') {
          const ts = cell.getElementsByTagName('t');
          for (let j = 0; j < ts.length; j++) val += ts[j].textContent || '';
        } else {
          const v = cell.getElementsByTagName('v')[0];
          val = v ? v.textContent || '' : '';
        }
        if (colIdx >= 0) {
          while (rowArr.length < colIdx) rowArr.push('');
          rowArr[colIdx] = val;
        } else {
          rowArr.push(val);
        }
      }
      if (rowArr.some((x) => String(x).trim() !== '')) rows.push(rowArr);
    }
    resultSheets.push({ name: sheet.name, rows });
  }
  return resultSheets;
}

function normalizeImportedDate(val) {
  const s = String(val ?? '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // Excel serial date number (e.g., 45650)
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const serial = Math.floor(Number(s));
    const utcDays = serial - 25569;
    const dt = new Date(utcDays * 86400000);
    if (!isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  // Standard M/D/YYYY or parseable date string
  const dt = new Date(s);
  if (!isNaN(dt.getTime())) {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
}

function parseBool(val) {
  const s = String(val ?? '').trim().toLowerCase();
  return ['yes', 'true', '1', 'y', 'priority', 'high', 'x', '*'].includes(s);
}

function buildImportDataset(sheets) {
  const groupMap = new Map();
  const prayers = [];
  let totalAdditional = 0;
  let totalAnswered = 0;

  function ensureGroup(name) {
    const clean = String(name || 'General').trim() || 'General';
    const key = clean.toLowerCase();
    if (!groupMap.has(key)) {
      groupMap.set(key, { id: uid(), title: clean, createdAt: todayStr(), sortMode: 'newest' });
    }
    return groupMap.get(key);
  }

  for (const sheet of sheets) {
    if (!sheet.rows || sheet.rows.length < 2) continue;
    const headers = sheet.rows[0].map((h) => String(h || '').trim().toLowerCase());

    const findCol = (aliases) => headers.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));

    const idxGroup = findCol(['group', 'category']);
    const idxTitle = findCol(['title', 'prayer title', 'subject', 'name']);
    const idxDate = findCol(['date created', 'created', 'date']);
    const idxRequest = findCol(['prayer request', 'request', 'details', 'description', 'prayer']);
    const idxPriority = findCol(['priority', 'high priority', 'important', 'star']);
    const idxAdditional = findCol(['additional requests', 'additional', 'follow-up', 'sub-prayers']);
    const idxAnsTitle = findCol(['answered title', 'answer title']);
    const idxAnsDate = findCol(['date answered', 'answered date']);
    const idxAnsExp = findCol(['answer explanation', 'answered explanation', 'answer', 'explanation']);

    for (let r = 1; r < sheet.rows.length; r++) {
      const row = sheet.rows[r];
      const getVal = (idx) => (idx >= 0 && idx < row.length ? String(row[idx] ?? '').trim() : '');

      const title = getVal(idxTitle);
      const text = getVal(idxRequest);
      if (!title && !text) continue;

      const groupName = getVal(idxGroup) || sheet.name || 'General';
      const group = ensureGroup(groupName);

      const dateCreated = normalizeImportedDate(getVal(idxDate)) || todayStr();
      const isPriority = parseBool(getVal(idxPriority));

      const additionalRequests = [];
      const rawAdd = getVal(idxAdditional);
      if (rawAdd) {
        rawAdd
          .split(/\s*[;|]\s*|\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((line) => {
            additionalRequests.push({ id: uid(), date: dateCreated, text: line });
            totalAdditional++;
          });
      }

      const answeredPrayers = [];
      const ansTitle = getVal(idxAnsTitle);
      const ansDate = normalizeImportedDate(getVal(idxAnsDate));
      const ansExp = getVal(idxAnsExp);
      let isAnswered = false;
      let answeredDate = '';

      if (ansTitle || ansDate || ansExp) {
        isAnswered = true;
        answeredDate = ansDate || todayStr();
        answeredPrayers.push({
          id: uid(),
          title: ansTitle || title || 'Answered Prayer',
          dateAnswered: answeredDate,
          explanation: ansExp
        });
        totalAnswered++;
      }

      prayers.push({
        id: uid(),
        groupId: group.id,
        title: title || text.slice(0, 50),
        personName: '',
        birthday: '',
        spouseName: '',
        spouseBirthday: '',
        dateCreated,
        elapsedStartDate: '',
        lastPrayedDate: todayStr(),
        groupOrder: prayers.length,
        priorityOrder: prayers.length,
        text,
        isPriority: isAnswered ? false : isPriority,
        hideElapsed: false,
        isAnswered,
        answeredDate,
        children: [],
        additionalRequests,
        answeredPrayers
      });
    }
  }

  return {
    groups: Array.from(groupMap.values()),
    prayers,
    stats: {
      groups: groupMap.size,
      prayers: prayers.length,
      additional: totalAdditional,
      answered: totalAnswered
    }
  };
}

function triggerBrowserDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Synchronous, zero-await Share Sheet (iPad & Android) + Native "Save As" (Windows 11) + Fallback
function exportFileSmart(filename, content, mimeType, allowTxtFallback = false) {
  const baseMime = mimeType.split(';')[0];
  const isTouchMobile =
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // 1. iPad & Android: Synchronous Web Share API (no await before navigator.share!)
  if (
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    (isTouchMobile || typeof window.showSaveFilePicker !== 'function')
  ) {
    let shareFile = new File([content], filename, { type: baseMime });
    let canShareFile = false;
    try {
      canShareFile = navigator.canShare({ files: [shareFile] });
    } catch (_) {}

    // Android Chrome often blocks application/json in canShare; retry as .json.txt (text/plain)
    if (!canShareFile && allowTxtFallback) {
      const txtName = filename.endsWith('.txt') ? filename : `${filename}.txt`;
      const txtFile = new File([content], txtName, { type: 'text/plain' });
      try {
        if (navigator.canShare({ files: [txtFile] })) {
          shareFile = txtFile;
          canShareFile = true;
        }
      } catch (_) {}
    }

    if (canShareFile) {
      navigator
        .share({ files: [shareFile], title: shareFile.name })
        .then(() => showToast(`Shared ${shareFile.name}`))
        .catch((err) => {
          if (err && err.name === 'AbortError') return; // User cancelled cleanly
          triggerBrowserDownload(filename, content, mimeType);
          showToast('Saved to Downloads');
        });
      return;
    }
  }

  // 2. Desktop (Windows 11 Chrome/Edge): Native "Save As" folder picker
  if (typeof window.showSaveFilePicker === 'function') {
    const ext = filename.includes('.') ? '.' + filename.split('.').pop().toLowerCase() : '.txt';
    window
      .showSaveFilePicker({
        suggestedName: filename,
        types: [
          {
            description: `${ext.toUpperCase().slice(1)} File`,
            accept: { [baseMime]: [ext] }
          }
        ]
      })
      .then(async (handle) => {
        const writable = await handle.createWritable();
        await writable.write(new Blob([content], { type: mimeType }));
        await writable.close();
        showToast(`Saved ${handle.name || filename}`);
      })
      .catch((err) => {
        if (err && err.name === 'AbortError') return; // User cancelled cleanly
        triggerBrowserDownload(filename, content, mimeType);
        showToast('Saved to Downloads');
      });
    return;
  }

  // 3. Fallback: Standard browser download
  triggerBrowserDownload(filename, content, mimeType);
  showToast('Saved to Downloads');
}

function csvCell(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function exportCsv() {
  const headers = [
    'Group',
    'Title',
    'Date Created',
    'Prayer Request',
    'Priority',
    'Additional Requests',
    'Answered Title',
    'Date Answered',
    'Answer Explanation'
  ];
  const lines = [headers.map(csvCell).join(',')];

  state.prayers.forEach((p) => {
    const g = getGroupById(p.groupId);
    const addStr = p.additionalRequests.map((a) => a.text).join(' | ');
    const ans = p.answeredPrayers[0] || null;
    lines.push(
      [
        g ? g.title : 'General',
        p.title,
        p.dateCreated,
        p.text,
        p.isPriority ? 'Yes' : 'No',
        addStr,
        ans ? ans.title : '',
        ans ? ans.dateAnswered : '',
        ans ? ans.explanation : ''
      ]
        .map(csvCell)
        .join(',')
    );
  });

  exportFileSmart(`The-Intercessor-Prayers-${todayStr()}.csv`, lines.join('\r\n'), 'text/csv;charset=utf-8', false);
}

function downloadSampleTemplate() {
  const headers = [
    'Group',
    'Title',
    'Date Created',
    'Prayer Request',
    'Priority',
    'Additional Requests',
    'Answered Title',
    'Date Answered',
    'Answer Explanation'
  ];
  const sampleRows = [
    [
      'Family',
      'Wisdom for upcoming decision',
      todayStr(),
      'Praying for peace, clarity, and direction for our family this month.',
      'Yes',
      'Peace of mind during meetings | Safe travels next week',
      '',
      '',
      ''
    ],
    [
      'Church',
      'Sunday outreach event',
      todayStr(),
      'Praying for great weather and open hearts for everyone attending.',
      'No',
      '',
      'Sunday outreach event',
      todayStr(),
      'Clear skies and a wonderful turnout from the neighborhood.'
    ]
  ];
  const csv = [headers, ...sampleRows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  exportFileSmart('The-Intercessor-Template.csv', csv, 'text/csv;charset=utf-8', false);
}

// ==========================================================================
// Service Worker & Update Check
// ==========================================================================

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      swRegistration = reg;
      if (reg.waiting) showUpdateBanner();
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner();
          }
        });
      });
    })
    .catch((err) => console.warn('SW registration skipped:', err));

  // Only reload when the user explicitly clicked "Update Now"
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (userApprovedUpdate) {
      window.location.reload();
    }
  });
}

function showUpdateBanner(remoteVersion = null) {
  const txtEl = document.getElementById('update-banner-text');
  if (txtEl) {
    txtEl.textContent = remoteVersion
      ? `Version ${remoteVersion} of The Intercessor is available.`
      : 'A new version of The Intercessor is available.';
  }
  document.getElementById('update-banner').classList.remove('hidden');
}

async function checkForUpdates() {
  const statusEl = document.getElementById('update-check-status');
  statusEl.textContent = 'Checking for updates...';
  try {
    if (swRegistration) {
      await swRegistration.update();
    }
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data && Number(data.version) > APP_VERSION) {
        statusEl.textContent = `Version ${data.version} is available — tap Update Now or Cancel on the banner.`;
        showUpdateBanner(Number(data.version));
        return;
      }
    }
    if (swRegistration && swRegistration.waiting) {
      statusEl.textContent = 'A new update is ready — tap Update Now or Cancel on the banner.';
      showUpdateBanner();
    } else {
      statusEl.textContent = `You are up to date (v${APP_VERSION}).`;
    }
  } catch (err) {
    statusEl.textContent = `Offline or unable to reach server (currently on v${APP_VERSION}).`;
  }
}

async function applyApprovedUpdate() {
  userApprovedUpdate = true;
  document.getElementById('update-banner').classList.add('hidden');
  showToast('Updating to new version...');

  try {
    if (swRegistration) {
      await swRegistration.update();
      if (swRegistration.waiting) {
        swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
        setTimeout(() => window.location.reload(), 1500);
        return;
      }
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith('the-intercessor-')).map((k) => caches.delete(k))
      );
    }
  } catch (_) {}

  window.location.reload();
}

// ==========================================================================
// Event Wiring & Bootstrap
// ==========================================================================

function onId(id, evt, handler) {
  const el = document.getElementById(id);
  if (el) el.addEventListener(evt, handler);
}

function initEventListeners() {
  // Primary Tabs
  onId('tab-priority', 'click', () => setActiveTab('priority'));
  onId('tab-groups', 'click', () => setActiveTab('groups'));
  onId('tab-neglected', 'click', () => setActiveTab('neglected'));
  onId('tab-answered', 'click', () => setActiveTab('answered'));

  // Collapsible View Shelves (Tools ▾)
  onId('btn-toggle-priority-shelf', 'click', () => {
    priorityShelfOpen = !priorityShelfOpen;
    syncShelfUI('btn-toggle-priority-shelf', 'priority-shelf', priorityShelfOpen);
  });
  onId('btn-toggle-groups-dir-shelf', 'click', () => {
    groupsDirShelfOpen = !groupsDirShelfOpen;
    syncShelfUI('btn-toggle-groups-dir-shelf', 'groups-dir-shelf', groupsDirShelfOpen);
  });
  onId('btn-toggle-group-detail-shelf', 'click', () => {
    groupDetailShelfOpen = !groupDetailShelfOpen;
    syncShelfUI('btn-toggle-group-detail-shelf', 'group-detail-shelf', groupDetailShelfOpen);
  });
  onId('btn-toggle-neglected-shelf', 'click', () => {
    neglectedShelfOpen = !neglectedShelfOpen;
    syncShelfUI('btn-toggle-neglected-shelf', 'neglected-shelf', neglectedShelfOpen);
  });
  onId('btn-toggle-answered-shelf', 'click', () => {
    answeredShelfOpen = !answeredShelfOpen;
    syncShelfUI('btn-toggle-answered-shelf', 'answered-shelf', answeredShelfOpen);
  });

  // Reorder toggles & Group Sort Mode picker
  onId('btn-priority-reorder', 'click', () => {
    priorityReorderMode = !priorityReorderMode;
    if (priorityReorderMode) {
      priorityShelfOpen = false;
      priorityJumpOpen = false;
    }
    renderPriorityView();
  });
  onId('btn-groups-dir-reorder', 'click', () => {
    groupsDirReorderMode = !groupsDirReorderMode;
    if (groupsDirReorderMode) {
      groupsDirShelfOpen = false;
      groupsDirJumpOpen = false;
    }
    renderGroupsGrid();
  });
  onId('btn-group-reorder', 'click', () => {
    groupReorderMode = !groupReorderMode;
    if (groupReorderMode) {
      groupDetailShelfOpen = false;
      groupJumpOpen = false;
    }
    renderGroupsView();
  });
  onId('btn-neglected-reorder', 'click', () => {
    neglectedReorderMode = !neglectedReorderMode;
    if (neglectedReorderMode) {
      neglectedShelfOpen = false;
      neglectedJumpOpen = false;
    }
    renderNeglectedView();
  });
  onId('btn-answered-reorder', 'click', () => {
    if (!answeredArchiveGroupId) {
      answeredGroupsReorderMode = !answeredGroupsReorderMode;
      if (answeredGroupsReorderMode) {
        answeredShelfOpen = false;
        answeredJumpOpen = false;
      }
    } else {
      answeredItemsReorderMode = !answeredItemsReorderMode;
      if (answeredItemsReorderMode) {
        answeredShelfOpen = false;
        answeredJumpOpen = false;
      }
    }
    renderAnsweredArchive();
  });
  onId('btn-answered-back-groups', 'click', () => {
    answeredArchiveGroupId = null;
    answeredItemsReorderMode = false;
    answeredShelfOpen = false;
    answeredJumpOpen = false;
    renderAnsweredArchive();
  });

  onId('group-sort-select', 'change', (e) => {
    const g = getGroupById(activeGroupId);
    if (!g) return;
    g.sortMode = e.target.value;
    groupReorderMode = false;
    saveState();
    renderGroupsView();
  });

  // Jump-to Pill Pull-Downs across all views
  onId('btn-toggle-priority-jump', 'click', () => {
    priorityJumpOpen = !priorityJumpOpen;
    const btn = document.getElementById('btn-toggle-priority-jump');
    const pills = document.getElementById('priority-jump-pills');
    if (btn) btn.setAttribute('aria-expanded', String(priorityJumpOpen));
    if (pills) pills.classList.toggle('hidden', !priorityJumpOpen);
  });
  onId('priority-jump-pills', 'click', (e) => {
    const pill = e.target.closest('[data-jump-priority-id]');
    if (!pill) return;
    const prayerId = pill.dataset.jumpPriorityId;
    priorityJumpOpen = false;
    priorityShelfOpen = false;
    syncShelfUI('btn-toggle-priority-shelf', 'priority-shelf', false);
    const btn = document.getElementById('btn-toggle-priority-jump');
    const pills = document.getElementById('priority-jump-pills');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    if (pills) pills.classList.add('hidden');
    scrollToAndHighlightElement(`#priority-list .prayer-card[data-prayer-id="${CSS.escape(prayerId)}"]`);
  });

  onId('btn-toggle-groups-dir-jump', 'click', () => {
    groupsDirJumpOpen = !groupsDirJumpOpen;
    const btn = document.getElementById('btn-toggle-groups-dir-jump');
    const pills = document.getElementById('groups-dir-jump-pills');
    if (btn) btn.setAttribute('aria-expanded', String(groupsDirJumpOpen));
    if (pills) pills.classList.toggle('hidden', !groupsDirJumpOpen);
  });
  onId('groups-dir-jump-pills', 'click', (e) => {
    const pill = e.target.closest('[data-jump-group-id]');
    if (!pill) return;
    const gid = pill.dataset.jumpGroupId;
    if (!getGroupById(gid)) return;
    activeGroupId = gid;
    groupFilter = 'active';
    groupReorderMode = false;
    closeAllViewShelves();
    renderGroupsView();
  });

  onId('btn-toggle-group-jump', 'click', () => {
    groupJumpOpen = !groupJumpOpen;
    const btn = document.getElementById('btn-toggle-group-jump');
    const pills = document.getElementById('group-jump-pills');
    if (btn) btn.setAttribute('aria-expanded', String(groupJumpOpen));
    if (pills) pills.classList.toggle('hidden', !groupJumpOpen);
  });
  onId('group-jump-pills', 'click', (e) => {
    const pill = e.target.closest('[data-jump-card-id]');
    if (!pill) return;
    const prayerId = pill.dataset.jumpCardId;
    groupJumpOpen = false;
    groupDetailShelfOpen = false;
    syncShelfUI('btn-toggle-group-detail-shelf', 'group-detail-shelf', false);
    const btn = document.getElementById('btn-toggle-group-jump');
    const pills = document.getElementById('group-jump-pills');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    if (pills) pills.classList.add('hidden');
    scrollToAndHighlightElement(`#group-prayer-list .prayer-card[data-prayer-id="${CSS.escape(prayerId)}"]`);
  });

  onId('btn-toggle-neglected-jump', 'click', () => {
    neglectedJumpOpen = !neglectedJumpOpen;
    const btn = document.getElementById('btn-toggle-neglected-jump');
    const pills = document.getElementById('neglected-jump-pills');
    if (btn) btn.setAttribute('aria-expanded', String(neglectedJumpOpen));
    if (pills) pills.classList.toggle('hidden', !neglectedJumpOpen);
  });
  onId('neglected-jump-pills', 'click', (e) => {
    const pill = e.target.closest('[data-jump-neglected-id]');
    if (!pill) return;
    const prayerId = pill.dataset.jumpNeglectedId;
    neglectedJumpOpen = false;
    neglectedShelfOpen = false;
    syncShelfUI('btn-toggle-neglected-shelf', 'neglected-shelf', false);
    const btn = document.getElementById('btn-toggle-neglected-jump');
    const pills = document.getElementById('neglected-jump-pills');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    if (pills) pills.classList.add('hidden');
    scrollToAndHighlightElement(`#neglected-list .prayer-card[data-prayer-id="${CSS.escape(prayerId)}"]`);
  });

  onId('btn-toggle-answered-jump', 'click', () => {
    answeredJumpOpen = !answeredJumpOpen;
    const btn = document.getElementById('btn-toggle-answered-jump');
    const pills = document.getElementById('answered-jump-pills');
    if (btn) btn.setAttribute('aria-expanded', String(answeredJumpOpen));
    if (pills) pills.classList.toggle('hidden', !answeredJumpOpen);
  });
  onId('answered-jump-pills', 'click', (e) => {
    const groupPill = e.target.closest('[data-jump-answered-group-id]');
    if (groupPill) {
      answeredArchiveGroupId = groupPill.dataset.jumpAnsweredGroupId;
      answeredJumpOpen = false;
      answeredShelfOpen = false;
      answeredGroupsReorderMode = false;
      answeredItemsReorderMode = false;
      renderAnsweredArchive();
      return;
    }
    const tilePill = e.target.closest('[data-jump-answered-tile-id]');
    if (tilePill) {
      const tileId = tilePill.dataset.jumpAnsweredTileId;
      answeredJumpOpen = false;
      answeredShelfOpen = false;
      syncShelfUI('btn-toggle-answered-shelf', 'answered-shelf', false);
      const btn = document.getElementById('btn-toggle-answered-jump');
      const pills = document.getElementById('answered-jump-pills');
      if (btn) btn.setAttribute('aria-expanded', 'false');
      if (pills) pills.classList.add('hidden');
      scrollToAndHighlightElement(`#answered-archive-grid .answered-tile-card[data-answered-tile-id="${CSS.escape(tileId)}"]`);
    }
  });

  // Group buttons
  onId('btn-new-group', 'click', () => {
    groupsDirShelfOpen = false;
    groupsDirJumpOpen = false;
    syncShelfUI('btn-toggle-groups-dir-shelf', 'groups-dir-shelf', false);
    openGroupModal(null);
  });
  onId('btn-back-groups', 'click', () => {
    activeGroupId = null;
    closeAllViewShelves();
    renderGroupsView();
  });
  onId('btn-rename-active-group', 'click', () => {
    const g = getGroupById(activeGroupId);
    if (g) openGroupModal(g);
  });
  onId('btn-add-prayer', 'click', () => {
    groupDetailShelfOpen = false;
    groupJumpOpen = false;
    syncShelfUI('btn-toggle-group-detail-shelf', 'group-detail-shelf', false);
    openPrayerModal(null, activeGroupId, false);
  });
  onId('btn-priority-add-prayer', 'click', () => {
    priorityShelfOpen = false;
    priorityJumpOpen = false;
    syncShelfUI('btn-toggle-priority-shelf', 'priority-shelf', false);
    openPrayerModal(null, null, true);
  });

  // Group Filter pills
  document.querySelectorAll('.filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      groupFilter = pill.dataset.filter;
      renderGroupsView();
    });
  });

  // Pray Now controls
  onId('btn-pray-done', 'click', () => closePrayNow(true));
  onId('btn-font-dec', 'click', () => {
    state.settings.prayFontSize = Math.max(13, (state.settings.prayFontSize || 19) - 2);
    saveState();
    applyPrayFontSize();
  });
  onId('btn-font-inc', 'click', () => {
    state.settings.prayFontSize = Math.min(34, (state.settings.prayFontSize || 19) + 2);
    saveState();
    applyPrayFontSize();
  });

  // Modal close buttons & backdrop clicks
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });

  // Escape key closes open modals, Pray Now, or Thanks overlay
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openModals = document.querySelectorAll('.modal-backdrop:not(.hidden)');
    if (openModals.length > 0) {
      openModals.forEach((m) => closeModal(m.id));
      return;
    }
    if (!document.getElementById('pray-now-overlay').classList.contains('hidden')) {
      closePrayNow(false);
      return;
    }
    if (!document.getElementById('thanks-overlay').classList.contains('hidden')) {
      closeThanksOverlay();
    }
  });

  // Thanks Button & Overlay Controls
  onId('btn-thanks', 'click', openThanksOverlay);
  onId('btn-thanks-done', 'click', closeThanksOverlay);
  onId('btn-thanks-font-dec', 'click', () => {
    state.settings.thanksFontSize = Math.max(13, (state.settings.thanksFontSize || 18) - 2);
    saveState();
    applyThanksFontSize();
  });
  onId('btn-thanks-font-inc', 'click', () => {
    state.settings.thanksFontSize = Math.min(34, (state.settings.thanksFontSize || 18) + 2);
    saveState();
    applyThanksFontSize();
  });
  onId('btn-thanks-add', 'click', () => openThanksItemModal(null));
  onId('btn-thanks-reorder', 'click', () => {
    thanksReorderMode = !thanksReorderMode;
    renderThanksList();
  });

  onId('form-thanks-item', 'submit', (e) => {
    e.preventDefault();
    const editId = document.getElementById('thanks-item-edit-id').value;
    const text = document.getElementById('thanks-item-text-input').value.trim();
    if (!text) return;
    if (!Array.isArray(state.thanks)) state.thanks = [];

    if (editId) {
      const existing = state.thanks.find((x) => x.id === editId);
      if (existing) existing.text = text;
      showToast('Thanks item updated');
    } else {
      state.thanks.push({ id: uid(), text });
      showToast('Added to Thanks list');
    }
    saveState();
    closeModal('modal-thanks-item');
    renderThanksList();
  });

  // Thanks .docx / .txt Importer
  onId('input-import-thanks', 'change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;

    try {
      let items = [];
      if (file.name.toLowerCase().endsWith('.docx')) {
        const buf = await file.arrayBuffer();
        items = await parseDocxBuffer(buf);
      } else {
        const txt = await file.text();
        items = parseThanksTxt(txt);
      }
      if (items.length === 0) {
        showToast('No items found in that file.');
        return;
      }
      pendingThanksImport = items;
      document.getElementById('thanks-import-summary').innerHTML = `
        <strong>Ready to import from ${escapeHtml(file.name)}:</strong> ${items.length} thankful item${items.length === 1 ? '' : 's'} found.
      `;
      document.getElementById('thanks-import-preview').classList.remove('hidden');
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Could not read that file.');
    }
  });

  onId('btn-thanks-cancel-import', 'click', () => {
    pendingThanksImport = null;
    document.getElementById('thanks-import-preview').classList.add('hidden');
  });

  onId('btn-thanks-confirm-import', 'click', () => {
    if (!pendingThanksImport || !pendingThanksImport.length) return;
    const mode = document.querySelector('input[name="thanks-import-mode"]:checked').value;
    const newObjs = pendingThanksImport.map((text) => ({ id: uid(), text }));
    if (mode === 'replace') {
      state.thanks = newObjs;
    } else {
      if (!Array.isArray(state.thanks)) state.thanks = [];
      state.thanks.push(...newObjs);
    }
    const count = newObjs.length;
    pendingThanksImport = null;
    document.getElementById('thanks-import-preview').classList.add('hidden');
    saveState();
    renderThanksList();
    showToast(`Imported ${count} thankful item${count === 1 ? '' : 's'}`);
  });

  // Universal top-bar Dictate buttons on all data-entry modals
  document.querySelectorAll('[data-modal-mic]').forEach((btn) => {
    const modalId = btn.dataset.modalMic;
    const preserveFocusAndCursor = (e) => {
      e.preventDefault();
      const targetId = activeDictationTargets.get(modalId);
      const activeEl = targetId ? document.getElementById(targetId) : null;
      if (activeEl) saveFieldCursor(activeEl);
    };
    btn.addEventListener('pointerdown', preserveFocusAndCursor);
    btn.addEventListener('mousedown', preserveFocusAndCursor);
    btn.addEventListener('click', () => toggleModalDictation(modalId, btn));
  });

  // Track active field highlight & cursor position for every text input / textarea inside modals
  document.querySelectorAll('.modal-backdrop').forEach((modal) => {
    const modalId = modal.id;
    if (!modal.querySelector('[data-modal-mic]')) return;
    modal.querySelectorAll('input[type="text"], textarea').forEach((fieldEl) => {
      const onActivate = () => {
        setModalDictationTarget(modalId, fieldEl);
        saveFieldCursor(fieldEl);
      };
      ['focus', 'click', 'touchend'].forEach((evt) => {
        fieldEl.addEventListener(evt, onActivate);
      });
      ['keyup', 'select', 'mouseup', 'blur'].forEach((evt) => {
        fieldEl.addEventListener(evt, () => saveFieldCursor(fieldEl));
      });
      fieldEl.addEventListener('input', () => {
        saveFieldCursor(fieldEl);
        if (!isApplyingSpeech && activeRecognition && activeMicTargetId === fieldEl.id) {
          pauseDictationForEdit(fieldEl.id);
        }
      });
      if (fieldEl.tagName === 'TEXTAREA') {
        fieldEl.addEventListener('keydown', handleNumberedListEnter);
      }
    });
  });

  // One-tap Numbered List helper buttons
  document.querySelectorAll('[data-list-target]').forEach((btn) => {
    btn.addEventListener('click', () => insertNumberedListItem(btn.dataset.listTarget));
  });

  // Form: Group
  onId('form-group', 'submit', (e) => {
    e.preventDefault();
    const editId = document.getElementById('group-edit-id').value;
    const title = document.getElementById('group-title-input').value.trim();
    if (!title) return;

    if (editId) {
      const g = getGroupById(editId);
      if (g) g.title = title;
      showToast('Group renamed');
    } else {
      const newGroup = { id: uid(), title, createdAt: todayStr(), sortMode: 'newest' };
      state.groups.push(newGroup);
      activeGroupId = newGroup.id;
      showToast('Group created');
    }
    saveState();
    closeModal('modal-group');
    render();
  });

  // Live dynamic birthday labels on Quick Info, Child & Grandchild modals
  onId('quick-person-name-input', 'input', updateQuickInfoBirthdayLabels);
  onId('quick-spouse-name-input', 'input', updateQuickInfoBirthdayLabels);

  onId('child-name-input', 'input', updateChildBirthdayLabels);
  onId('child-spouse-name-input', 'input', updateChildBirthdayLabels);

  onId('grandchild-name-input', 'input', updateGrandchildBirthdayLabel);

  // Collapsible Group, Date & Title inside Prayer modal
  onId('btn-toggle-prayer-meta-form', 'click', () => {
    const btn = document.getElementById('btn-toggle-prayer-meta-form');
    const body = document.getElementById('prayer-meta-form-body');
    const isOpen = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!isOpen));
    body.classList.toggle('hidden', isOpen);
  });

  // Expand / Shrink toggles for prayer textareas
  document.querySelectorAll('[data-expand-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ta = document.getElementById(btn.dataset.expandTarget);
      if (!ta) return;
      const expanded = ta.classList.toggle('is-expanded');
      btn.textContent = expanded ? 'Shrink' : 'Expand';
      btn.setAttribute('aria-pressed', String(expanded));
    });
  });

  // Collapsible Shelves inside Settings (Theme, Display, Import, Backups)
  [
    ['btn-toggle-settings-theme', 'theme-grid'],
    ['btn-toggle-settings-display', 'settings-display-body'],
    ['btn-toggle-settings-import', 'settings-import-body'],
    ['btn-toggle-settings-backup', 'settings-backup-body']
  ].forEach(([btnId, bodyId]) => {
    onId(btnId, 'click', () => {
      const btn = document.getElementById(btnId);
      const body = document.getElementById(bodyId);
      if (!btn || !body) return;
      const isOpen = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!isOpen));
      body.classList.toggle('hidden', isOpen);
    });
  });

  onId('btn-toggle-child-info-form', 'click', () => {
    const btn = document.getElementById('btn-toggle-child-info-form');
    const body = document.getElementById('child-info-form-body');
    const isOpen = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!isOpen));
    body.classList.toggle('hidden', isOpen);
    if (!isOpen) {
      requestAnimationFrame(() => body.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    }
  });

  onId('btn-toggle-child-gc-form', 'click', () => {
    const btn = document.getElementById('btn-toggle-child-gc-form');
    const body = document.getElementById('child-gc-form-body');
    const isOpen = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!isOpen));
    body.classList.toggle('hidden', isOpen);
    if (!isOpen) {
      requestAnimationFrame(() => body.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    }
  });

  // Form: Prayer
  onId('form-prayer', 'submit', (e) => {
    e.preventDefault();
    const editId = document.getElementById('prayer-edit-id').value;
    const groupId = document.getElementById('prayer-group-select').value;
    const dateCreated = document.getElementById('prayer-date-input').value || todayStr();
    const title = document.getElementById('prayer-title-input').value.trim();
    const text = document.getElementById('prayer-text-input').value.trim();
    const isPriority = document.getElementById('prayer-priority-check').checked;
    const hideElapsed = document.getElementById('prayer-hide-elapsed-check').checked;
    if (!title || !groupId) return;

    if (editId) {
      const p = getPrayerById(editId);
      if (p) {
        p.groupId = groupId;
        p.dateCreated = dateCreated;
        p.title = title;
        p.text = text;
        p.isPriority = p.isAnswered ? false : isPriority;
        p.hideElapsed = hideElapsed;
      }
      showToast('Prayer updated');
    } else {
      const groupPeers = state.prayers.filter((x) => x.groupId === groupId);
      const prioPeers = state.prayers.filter((x) => x.isPriority && !x.isAnswered);
      state.prayers.push({
        id: uid(),
        groupId,
        title,
        personName: title,
        birthday: '',
        spouseName: '',
        spouseBirthday: '',
        dateCreated,
        elapsedStartDate: '',
        lastPrayedDate: todayStr(),
        groupOrder: getNextTopOrder(groupPeers, 'groupOrder'),
        priorityOrder: getNextTopOrder(prioPeers, 'priorityOrder'),
        text,
        isPriority,
        hideElapsed,
        isAnswered: false,
        answeredDate: '',
        children: [],
        additionalRequests: [],
        answeredPrayers: []
      });
      showToast('Prayer added');
    }
    saveState();
    closeModal('modal-prayer');
    render();
  });

  // Form: Quick Edit Parent Additional Info
  onId('form-parent-info', 'submit', (e) => {
    e.preventDefault();
    const prayerId = document.getElementById('parent-info-prayer-id').value;
    const p = getPrayerById(prayerId);
    if (!p) return;
    p.personName = document.getElementById('quick-person-name-input').value.trim();
    p.birthday = document.getElementById('quick-birthday-input').value.trim();
    p.spouseName = document.getElementById('quick-spouse-name-input').value.trim();
    p.spouseBirthday = document.getElementById('quick-spouse-birthday-input').value.trim();
    expandedParentInfo.add(p.id);
    saveState();
    closeModal('modal-parent-info');
    render();
    showToast('Additional info saved');
  });

  // Form: Add / Edit Child
  onId('form-child', 'submit', (e) => {
    e.preventDefault();
    const prayerId = document.getElementById('child-prayer-id').value;
    const editId = document.getElementById('child-edit-id').value;
    const name = document.getElementById('child-name-input').value.trim();
    const prayerText = document.getElementById('child-prayer-input').value.trim();
    const birthday = document.getElementById('child-birthday-input').value.trim();
    const spouseName = document.getElementById('child-spouse-name-input').value.trim();
    const spouseBirthday = document.getElementById('child-spouse-birthday-input').value.trim();
    const quickGcRaw = (document.getElementById('child-quick-gc-input').value || '').trim();
    const quickGcEntries = quickGcRaw
      ? quickGcRaw
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((gcName) => ({
            id: uid(),
            name: gcName,
            birthday: '',
            note: '',
            isAnswered: false,
            answeredDate: '',
            additionalRequests: []
          }))
      : [];
    const prayer = getPrayerById(prayerId);
    if (!prayer || !name) return;

    if (!Array.isArray(prayer.children)) prayer.children = [];

    if (editId) {
      const existing = prayer.children.find((c) => c.id === editId);
      if (existing) {
        const textChanged = existing.prayerText.trim() !== prayerText;
        existing.name = name;
        existing.prayerText = prayerText;
        existing.birthday = birthday;
        existing.spouseName = spouseName;
        existing.spouseBirthday = spouseBirthday;
        if (existing.isAnswered && textChanged && prayerText) {
          existing.isAnswered = false;
          existing.answeredDate = '';
        }
        if (quickGcEntries.length > 0) {
          if (!Array.isArray(existing.grandchildren)) existing.grandchildren = [];
          existing.grandchildren.push(...quickGcEntries);
          expandedGrandchildren.add(existing.id);
        }
      }
      showToast('Child updated');
    } else {
      const newChildId = uid();
      prayer.children.push({
        id: newChildId,
        name,
        birthday,
        spouseName,
        spouseBirthday,
        prayerText,
        isAnswered: false,
        answeredDate: '',
        additionalRequests: [],
        grandchildren: quickGcEntries
      });
      if (quickGcEntries.length > 0) {
        expandedGrandchildren.add(newChildId);
      }
      showToast('Child added');
    }
    expandedChildren.add(prayer.id);
    saveState();
    closeModal('modal-child');
    render();
  });

  onId('btn-delete-child-in-modal', 'click', () => {
    const prayerId = document.getElementById('child-prayer-id').value;
    const editId = document.getElementById('child-edit-id').value;
    const prayer = getPrayerById(prayerId);
    if (!prayer || !editId) return;
    const ch = (prayer.children || []).find((c) => c.id === editId);
    if (!ch) return;
    if (!confirm(`Delete "${ch.name}" from ${prayer.title}'s Children list?`)) return;
    prayer.children = (prayer.children || []).filter((c) => c.id !== editId);
    expandedChildInfo.delete(editId);
    expandedGrandchildren.delete(editId);
    saveState();
    closeModal('modal-child');
    render();
    showToast('Child removed');
  });

  // Form: Add / Edit Grandchild (Their Children)
  onId('form-grandchild', 'submit', (e) => {
    e.preventDefault();
    const prayerId = document.getElementById('grandchild-prayer-id').value;
    const childId = document.getElementById('grandchild-child-id').value;
    const editId = document.getElementById('grandchild-edit-id').value;
    const name = document.getElementById('grandchild-name-input').value.trim();
    const birthday = document.getElementById('grandchild-birthday-input').value.trim();
    const note = document.getElementById('grandchild-note-input').value.trim();
    const prayer = getPrayerById(prayerId);
    const child = prayer && (prayer.children || []).find((c) => c.id === childId);
    if (!prayer || !child || !name) return;

    if (!Array.isArray(child.grandchildren)) child.grandchildren = [];

    if (editId) {
      const existing = child.grandchildren.find((g) => g.id === editId);
      if (existing) {
        const noteChanged = (existing.note || '').trim() !== note;
        existing.name = name;
        existing.birthday = birthday;
        existing.note = note;
        if (existing.isAnswered && noteChanged && note) {
          existing.isAnswered = false;
          existing.answeredDate = '';
        }
      }
      showToast('Updated');
    } else {
      child.grandchildren.push({
        id: uid(),
        name,
        birthday,
        note,
        isAnswered: false,
        answeredDate: '',
        additionalRequests: []
      });
      showToast('Added to Their Children');
    }
    expandedChildren.add(prayer.id);
    expandedGrandchildren.add(child.id);
    saveState();
    closeModal('modal-grandchild');
    render();
  });

  onId('btn-delete-grandchild-in-modal', 'click', () => {
    const prayerId = document.getElementById('grandchild-prayer-id').value;
    const childId = document.getElementById('grandchild-child-id').value;
    const editId = document.getElementById('grandchild-edit-id').value;
    const prayer = getPrayerById(prayerId);
    const child = prayer && (prayer.children || []).find((c) => c.id === childId);
    if (!prayer || !child || !editId) return;
    const gc = (child.grandchildren || []).find((g) => g.id === editId);
    if (!gc) return;
    if (!confirm(`Delete "${gc.name}" from ${child.name}'s children?`)) return;
    child.grandchildren = (child.grandchildren || []).filter((g) => g.id !== editId);
    saveState();
    closeModal('modal-grandchild');
    render();
    showToast('Removed');
  });

  onId('btn-delete-prayer-in-modal', 'click', () => {
    const editId = document.getElementById('prayer-edit-id').value;
    const p = getPrayerById(editId);
    if (!p) return;
    if (!confirm(`Delete "${p.title}" from both its Group and Priority list?`)) return;
    state.prayers = state.prayers.filter((x) => x.id !== editId);
    saveState();
    closeModal('modal-prayer');
    render();
    showToast('Prayer deleted');
  });

  // Form: Additional Request (supports Parent, Child & Grandchild)
  onId('form-additional', 'submit', (e) => {
    e.preventDefault();
    const prayerId = document.getElementById('additional-prayer-id').value;
    const childId = document.getElementById('additional-child-id').value;
    const gcId = document.getElementById('additional-grandchild-id').value;
    const editId = document.getElementById('additional-edit-id').value;
    const date = document.getElementById('additional-date-input').value || todayStr();
    const text = document.getElementById('additional-text-input').value.trim();
    const prayer = getPrayerById(prayerId);
    if (!prayer || !text) return;

    let targetList = null;
    if (childId && gcId) {
      const ch = (prayer.children || []).find((c) => c.id === childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === gcId);
      if (!gc) return;
      if (!Array.isArray(gc.additionalRequests)) gc.additionalRequests = [];
      targetList = gc.additionalRequests;
      expandedChildren.add(prayer.id);
      expandedGrandchildren.add(ch.id);
      expandedGrandchildAdditional.add(gc.id);
    } else if (childId) {
      const ch = (prayer.children || []).find((c) => c.id === childId);
      if (!ch) return;
      if (!Array.isArray(ch.additionalRequests)) ch.additionalRequests = [];
      targetList = ch.additionalRequests;
      expandedChildren.add(prayer.id);
      expandedChildAdditional.add(ch.id);
    } else {
      if (!Array.isArray(prayer.additionalRequests)) prayer.additionalRequests = [];
      targetList = prayer.additionalRequests;
      expandedAdditional.add(prayer.id);
    }

    if (editId) {
      const sub = targetList.find((a) => a.id === editId);
      if (sub) {
        sub.date = date;
        sub.text = text;
      }
      showToast('Additional request updated');
    } else {
      targetList.unshift({ id: uid(), date, text, isAnswered: false, answeredDate: '' });
      showToast('Additional request added');
    }
    saveState();
    closeModal('modal-additional');
    render();
  });

  onId('btn-delete-additional-in-modal', 'click', () => {
    const prayerId = document.getElementById('additional-prayer-id').value;
    const childId = document.getElementById('additional-child-id').value;
    const gcId = document.getElementById('additional-grandchild-id').value;
    const editId = document.getElementById('additional-edit-id').value;
    const prayer = getPrayerById(prayerId);
    if (!prayer || !editId) return;
    if (!confirm('Delete this additional request?')) return;

    if (childId && gcId) {
      const ch = (prayer.children || []).find((c) => c.id === childId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === gcId);
      if (gc) gc.additionalRequests = (gc.additionalRequests || []).filter((a) => a.id !== editId);
    } else if (childId) {
      const ch = (prayer.children || []).find((c) => c.id === childId);
      if (ch) ch.additionalRequests = (ch.additionalRequests || []).filter((a) => a.id !== editId);
    } else {
      prayer.additionalRequests = prayer.additionalRequests.filter((a) => a.id !== editId);
    }
    saveState();
    closeModal('modal-additional');
    render();
    showToast('Additional request deleted');
  });

  // Form: Promote Additional Request to Parent
  onId('form-promote', 'submit', (e) => {
    e.preventDefault();
    const parentId = document.getElementById('promote-prayer-id').value;
    const subId = document.getElementById('promote-additional-id').value;
    const title = document.getElementById('promote-title-input').value.trim();
    const dateCreated = document.getElementById('promote-date-input').value || todayStr();
    const text = document.getElementById('promote-text-input').value.trim();
    const isPriority = document.getElementById('promote-priority-check').checked;
    const parent = getPrayerById(parentId);
    if (!parent || !title) return;

    // Remove from child list and add as standalone parent in the same group
    parent.additionalRequests = parent.additionalRequests.filter((a) => a.id !== subId);
    const groupPeers = state.prayers.filter((x) => x.groupId === parent.groupId);
    const prioPeers = state.prayers.filter((x) => x.isPriority && !x.isAnswered);
    state.prayers.push({
      id: uid(),
      groupId: parent.groupId,
      title,
      personName: '',
      birthday: '',
      spouseName: '',
      spouseBirthday: '',
      dateCreated,
      elapsedStartDate: '',
      lastPrayedDate: todayStr(),
      groupOrder: getNextTopOrder(groupPeers, 'groupOrder'),
      priorityOrder: getNextTopOrder(prioPeers, 'priorityOrder'),
      text,
      isPriority,
      hideElapsed: false,
      isAnswered: false,
      answeredDate: '',
      children: [],
      additionalRequests: [],
      answeredPrayers: []
    });

    saveState();
    closeModal('modal-promote');
    render();
    showToast('Promoted to standalone prayer');
  });


  // Pray Now toggle for showing/hiding answered numbered lines (Parent, Child, or Grandchild)
  onId('btn-pray-now-toggle-answered', 'click', () => {
    prayNowShowAnsweredLines = !prayNowShowAnsweredLines;
    const p = getPrayerById(currentPrayNowPrayerId);
    if (!p) return;
    if (currentPrayNowChildId && currentPrayNowGrandchildId) {
      const ch = (p.children || []).find((c) => c.id === currentPrayNowChildId);
      const gc = ch && (ch.grandchildren || []).find((g) => g.id === currentPrayNowGrandchildId);
      if (gc) renderPrayNowRawText(gc.note);
    } else if (currentPrayNowChildId) {
      const ch = (p.children || []).find((c) => c.id === currentPrayNowChildId);
      if (ch) renderPrayNowRawText(ch.prayerText);
    } else {
      renderPrayNowText(p);
    }
  });

  // Partial List Item Picker in Log Answered Prayer modal (supports Parent, Child & Grandchild)
  onId('answered-list-picker', 'change', (e) => {
    const val = e.target.value;
    const prayer = getPrayerById(document.getElementById('answered-prayer-id').value);
    if (!prayer) return;
    const sourceType = document.getElementById('answered-source-type').value;
    const childId = document.getElementById('answered-child-id').value;
    const gcId = document.getElementById('answered-grandchild-id').value;
    const child = childId ? (prayer.children || []).find((c) => c.id === childId) : null;
    const gc = child && gcId ? (child.grandchildren || []).find((g) => g.id === gcId) : null;
    const sourceText = sourceType === 'grandchild' && gc ? gc.note : sourceType === 'child' && child ? child.prayerText : prayer.text;

    const titleInput = document.getElementById('answered-title-input');
    const markParentCheck = document.getElementById('answered-mark-parent-check');
    const markChildCheck = document.getElementById('answered-mark-child-check');
    const markLineWrap = document.getElementById('answered-mark-line-wrap');
    const markLineCheck = document.getElementById('answered-mark-line-check');

    if (val === 'whole') {
      if (sourceType === 'grandchild' && gc) {
        titleInput.value = child ? `${gc.name} (${child.name})` : `${gc.name} (${prayer.title})`;
        markChildCheck.checked = true;
      } else if (sourceType === 'child' && child) {
        titleInput.value = `${child.name} (${prayer.title})`;
        markChildCheck.checked = true;
      } else {
        titleInput.value = prayer.title;
      }
      markParentCheck.checked = sourceType === 'parent';
      markLineWrap.classList.add('hidden');
    } else if (val.startsWith('line:')) {
      const lineIdx = parseInt(val.slice(5), 10);
      const item = parseNumberedLines(sourceText).find((it) => it.lineIndex === lineIdx);
      if (item) {
        const ownerName = sourceType === 'grandchild' && gc ? gc.name : sourceType === 'child' && child ? child.name : '';
        titleInput.value = ownerName ? `${ownerName}: ${item.body.slice(0, 100)}` : item.body.slice(0, 120);
        markParentCheck.checked = false;
        if (sourceType === 'child' || sourceType === 'grandchild') markChildCheck.checked = false;
        markLineWrap.classList.remove('hidden');
        markLineCheck.checked = !item.isAnswered;
      }
    }
  });

  // Form: Answered Prayer
  onId('form-answered', 'submit', (e) => {
    e.preventDefault();
    const prayerId = document.getElementById('answered-prayer-id').value;
    const editId = document.getElementById('answered-edit-id').value;
    const sourceType = document.getElementById('answered-source-type').value;
    const sourceId = document.getElementById('answered-source-id').value;
    const childId = document.getElementById('answered-child-id').value;
    const gcId = document.getElementById('answered-grandchild-id').value;
    const title = document.getElementById('answered-title-input').value.trim();
    const dateAnswered = document.getElementById('answered-date-input').value || todayStr();
    const explanation = document.getElementById('answered-explanation-input').value.trim();
    const markParent = document.getElementById('answered-mark-parent-check').checked;
    const markChild = document.getElementById('answered-mark-child-check').checked;
    const prayer = getPrayerById(prayerId);
    if (!prayer || !title) return;

    if (editId) {
      const ans = prayer.answeredPrayers.find((a) => a.id === editId);
      if (ans) {
        ans.title = title;
        ans.dateAnswered = dateAnswered;
        ans.explanation = explanation;
      }
      if (prayer.isAnswered) prayer.answeredDate = dateAnswered;
      showToast('Answered record updated');
    } else {
      let linkedLineIndex = null;
      let linkedLineBody = '';
      let linkedChildId = '';
      let linkedChildWhole = false;
      let linkedGrandchildId = '';
      let linkedGrandchildWhole = false;
      let linkedAdditionalId = '';

      const pickerWrap = document.getElementById('answered-list-picker-wrap');
      const pickerVal = document.getElementById('answered-list-picker').value;
      const markLineCheck = document.getElementById('answered-mark-line-check').checked;

      if (sourceType === 'additional' && sourceId) {
        const sub = prayer.additionalRequests.find((a) => a.id === sourceId);
        if (sub) {
          sub.isAnswered = true;
          sub.answeredDate = dateAnswered;
          linkedAdditionalId = sub.id;
        }
      } else if (sourceType === 'child-additional' && childId && sourceId) {
        const ch = (prayer.children || []).find((c) => c.id === childId);
        const sub = ch && (ch.additionalRequests || []).find((a) => a.id === sourceId);
        if (sub) {
          sub.isAnswered = true;
          sub.answeredDate = dateAnswered;
          linkedChildId = ch.id;
          linkedAdditionalId = sub.id;
        }
      } else if (sourceType === 'grandchild-additional' && childId && gcId && sourceId) {
        const ch = (prayer.children || []).find((c) => c.id === childId);
        const gc = ch && (ch.grandchildren || []).find((g) => g.id === gcId);
        const sub = gc && (gc.additionalRequests || []).find((a) => a.id === sourceId);
        if (sub) {
          sub.isAnswered = true;
          sub.answeredDate = dateAnswered;
          linkedChildId = ch.id;
          linkedGrandchildId = gc.id;
          linkedAdditionalId = sub.id;
        }
      } else if (sourceType === 'grandchild' && childId && gcId) {
        const ch = (prayer.children || []).find((c) => c.id === childId);
        const gc = ch && (ch.grandchildren || []).find((g) => g.id === gcId);
        if (gc) {
          linkedChildId = ch.id;
          linkedGrandchildId = gc.id;
          if (!pickerWrap.classList.contains('hidden') && pickerVal && pickerVal.startsWith('line:') && markLineCheck) {
            const lineIdx = parseInt(pickerVal.slice(5), 10);
            const item = parseNumberedLines(gc.note).find((it) => it.lineIndex === lineIdx);
            linkedLineIndex = lineIdx;
            linkedLineBody = item ? item.body : title;
            gc.note = markNumberedLineAnswered(gc.note, lineIdx);
          } else if (markChild) {
            gc.isAnswered = true;
            gc.answeredDate = dateAnswered;
            linkedGrandchildWhole = true;
          }
        }
      } else if (sourceType === 'child' && sourceId) {
        const ch = (prayer.children || []).find((c) => c.id === sourceId);
        if (ch) {
          linkedChildId = ch.id;
          if (!pickerWrap.classList.contains('hidden') && pickerVal && pickerVal.startsWith('line:') && markLineCheck) {
            const lineIdx = parseInt(pickerVal.slice(5), 10);
            const item = parseNumberedLines(ch.prayerText).find((it) => it.lineIndex === lineIdx);
            linkedLineIndex = lineIdx;
            linkedLineBody = item ? item.body : title;
            ch.prayerText = markNumberedLineAnswered(ch.prayerText, lineIdx);
          } else if (markChild) {
            ch.isAnswered = true;
            ch.answeredDate = dateAnswered;
            linkedChildWhole = true;
          }
        }
      } else if (!pickerWrap.classList.contains('hidden') && pickerVal && pickerVal.startsWith('line:') && markLineCheck) {
        const lineIdx = parseInt(pickerVal.slice(5), 10);
        const item = parseNumberedLines(prayer.text).find((it) => it.lineIndex === lineIdx);
        linkedLineIndex = lineIdx;
        linkedLineBody = item ? item.body : title;
        prayer.text = markNumberedLineAnswered(prayer.text, lineIdx);
      }

      prayer.answeredPrayers.unshift({
        id: uid(),
        title,
        dateAnswered,
        explanation,
        linkedLineIndex,
        linkedLineBody,
        linkedChildId,
        linkedChildWhole,
        linkedGrandchildId,
        linkedGrandchildWhole,
        linkedAdditionalId
      });
      expandedAnswered.add(prayer.id);

      if (markParent) {
        prayer.isAnswered = true;
        prayer.answeredDate = dateAnswered;
        prayer.isPriority = false;
      }
      showToast('Answered prayer logged!');
    }

    saveState();
    closeModal('modal-answered');
    render();
  });

  // Settings Modal (Updates open at top; all 4 option shelves start collapsed)
  onId('btn-settings', 'click', () => {
    applyThemeAndSettings();
    [
      ['btn-toggle-settings-theme', 'theme-grid'],
      ['btn-toggle-settings-display', 'settings-display-body'],
      ['btn-toggle-settings-import', 'settings-import-body'],
      ['btn-toggle-settings-backup', 'settings-backup-body']
    ].forEach(([btnId, bodyId]) => {
      const btn = document.getElementById(btnId);
      const body = document.getElementById(bodyId);
      if (btn && body) {
        btn.setAttribute('aria-expanded', 'false');
        body.classList.add('hidden');
      }
    });
    openModal('modal-settings');
  });

  onId('setting-motion', 'change', (e) => {
    state.settings.motionEnabled = e.target.checked;
    saveState();
    applyThemeAndSettings();
  });

  onId('setting-show-elapsed', 'change', (e) => {
    state.settings.showElapsedCounter = e.target.checked;
    saveState();
    render();
  });

  onId('setting-neglected-days', 'change', (e) => {
    const val = parseInt(e.target.value, 10);
    const clamped = Number.isFinite(val) ? Math.max(1, Math.min(365, val)) : 14;
    state.settings.neglectedDays = clamped;
    e.target.value = String(clamped);
    saveState();
    render();
    showToast(`Neglected clock set to ${clamped} day${clamped === 1 ? '' : 's'}`);
  });

  onId('btn-reset-all-timers', 'click', () => {
    const activeCount = state.prayers.filter((p) => !p.isAnswered).length;
    if (activeCount === 0) {
      showToast('No active prayers to reset.');
      return;
    }
    if (
      !confirm(
        `Reset elapsed day counters and neglected prayer clocks to today for all ${activeCount} active prayer(s)?

All prayers, groups, original Created dates, and answered history will remain untouched.`
      )
    ) {
      return;
    }
    const today = todayStr();
    state.prayers.forEach((p) => {
      if (!p.isAnswered) {
        p.elapsedStartDate = today;
        p.lastPrayedDate = today;
      }
    });
    saveState();
    render();
    showToast('All active prayer timers reset to today');
  });

  // Spreadsheet Import (.xlsx / .csv)
  onId('btn-download-template', 'click', downloadSampleTemplate);

  onId('input-import-spreadsheet', 'change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;

    try {
      let sheets = [];
      if (file.name.toLowerCase().endsWith('.xlsx')) {
        const buf = await file.arrayBuffer();
        sheets = await parseXlsxBuffer(buf);
      } else {
        const txt = await file.text();
        sheets = [{ name: 'Imported', rows: parseCsvText(txt) }];
      }
      const dataset = buildImportDataset(sheets);
      if (dataset.prayers.length === 0) {
        showToast('No prayer rows found in that file.');
        return;
      }
      pendingImportData = dataset;
      const s = dataset.stats;
      document.getElementById('import-preview-summary').innerHTML = `
        <strong>Ready to import from ${escapeHtml(file.name)}:</strong><br />
        ${s.groups} group(s), ${s.prayers} prayer(s), ${s.additional} additional request(s), ${s.answered} answered record(s).
      `;
      document.getElementById('import-preview-box').classList.remove('hidden');
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Could not read spreadsheet file.');
    }
  });

  onId('btn-cancel-import', 'click', () => {
    pendingImportData = null;
    document.getElementById('import-preview-box').classList.add('hidden');
  });

  onId('btn-confirm-import', 'click', () => {
    if (!pendingImportData) return;
    const mode = document.querySelector('input[name="import-mode"]:checked').value;

    if (mode === 'replace') {
      state.groups = pendingImportData.groups;
      state.prayers = pendingImportData.prayers;
      activeGroupId = null;
    } else {
      // Merge groups by title (case-insensitive)
      const existingByTitle = new Map(state.groups.map((g) => [g.title.trim().toLowerCase(), g]));
      const idRemap = new Map();
      pendingImportData.groups.forEach((g) => {
        const key = g.title.trim().toLowerCase();
        if (existingByTitle.has(key)) {
          idRemap.set(g.id, existingByTitle.get(key).id);
        } else {
          state.groups.push(g);
          existingByTitle.set(key, g);
          idRemap.set(g.id, g.id);
        }
      });
      pendingImportData.prayers.forEach((p) => {
        p.groupId = idRemap.get(p.groupId) || p.groupId;
        state.prayers.push(p);
      });
    }

    const importedCount = pendingImportData.prayers.length;
    pendingImportData = null;
    document.getElementById('import-preview-box').classList.add('hidden');
    saveState();
    render();
    showToast(`Imported ${importedCount} prayer(s)`);
  });

  // JSON Backup & Restore + CSV Export
  onId('btn-export-json', 'click', () => {
    exportFileSmart(
      `The-Intercessor-Backup-${todayStr()}.json`,
      JSON.stringify(state, null, 2),
      'application/json;charset=utf-8',
      true
    );
  });

  onId('input-restore-json', 'change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.groups) || !Array.isArray(parsed.prayers)) {
        throw new Error('This file is not a valid The Intercessor backup.');
      }
      if (!confirm(`Restore ${parsed.groups.length} group(s) and ${parsed.prayers.length} prayer(s)? This replaces your current data.`)) {
        return;
      }
      stateLoadFailed = false;
      state = {
        version: APP_VERSION,
        groups: parsed.groups.map(normalizeGroup),
        prayers: parsed.prayers.map((p, idx) => normalizePrayer(p, idx)),
        thanks: Array.isArray(parsed.thanks) ? parsed.thanks.map(normalizeThanksItem).filter((t) => t.text.length > 0) : [],
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) }
      };
      activeGroupId = null;
      saveState();
      applyThemeAndSettings();
      render();
      showToast('Backup restored');
    } catch (err) {
      showToast(err.message || 'Could not restore JSON backup.');
    }
  });

  onId('btn-export-csv', 'click', exportCsv);

  // Updates (Manual, Wait-for-Approval)
  onId('btn-check-updates', 'click', checkForUpdates);
  onId('btn-apply-update', 'click', applyApprovedUpdate);
  onId('btn-dismiss-update', 'click', () => {
    document.getElementById('update-banner').classList.add('hidden');
    showToast('Update cancelled — staying on v' + APP_VERSION);
  });
}


// ==========================================================================
// Floating Top / Bottom Scroll Jump Arrows (v15)
// ==========================================================================

let floatingJumpRaf = null;

function getActiveScrollTarget() {
  const openModals = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
  if (openModals.length > 0) {
    const topModal = openModals[openModals.length - 1];
    const modalBody = topModal.querySelector('.modal-body');
    if (modalBody) return modalBody;
    const modalCard = topModal.querySelector('.modal-card');
    if (modalCard) return modalCard;
    return topModal;
  }

  const thanksOverlay = document.getElementById('thanks-overlay');
  if (thanksOverlay && !thanksOverlay.classList.contains('hidden')) {
    return document.getElementById('thanks-body') || thanksOverlay;
  }

  const prayOverlay = document.getElementById('pray-now-overlay');
  if (prayOverlay && !prayOverlay.classList.contains('hidden')) {
    return document.getElementById('pray-now-body') || prayOverlay;
  }

  return window;
}

function getScrollMetrics(target) {
  if (!target || target === window) {
    const el = document.scrollingElement || document.documentElement;
    return {
      scrollTop: window.pageYOffset || el.scrollTop || 0,
      clientHeight: window.innerHeight || el.clientHeight || 0,
      scrollHeight: el.scrollHeight || 0
    };
  }
  return {
    scrollTop: target.scrollTop || 0,
    clientHeight: target.clientHeight || 0,
    scrollHeight: target.scrollHeight || 0
  };
}

function updateFloatingScrollJumps() {
  const container = document.getElementById('floating-scroll-jumps');
  const btnTop = document.getElementById('btn-jump-scroll-top');
  const btnBottom = document.getElementById('btn-jump-scroll-bottom');
  if (!container || !btnTop || !btnBottom) return;

  const target = getActiveScrollTarget();
  const { scrollTop, clientHeight, scrollHeight } = getScrollMetrics(target);
  const maxScroll = scrollHeight - clientHeight;

  if (maxScroll < 140) {
    container.classList.add('hidden');
    return;
  }

  const isOverlayTarget = Boolean(
    target && target !== window && (target.id === 'thanks-body' || target.id === 'pray-now-body')
  );
  container.classList.toggle('in-overlay', isOverlayTarget);
  container.classList.remove('hidden');
  const atTop = scrollTop <= 14;
  const atBottom = scrollTop >= maxScroll - 14;
  btnTop.classList.toggle('is-edge', atTop);
  btnBottom.classList.toggle('is-edge', atBottom);
}

function scheduleFloatingScrollJumpsUpdate() {
  if (floatingJumpRaf) return;
  floatingJumpRaf = window.requestAnimationFrame(() => {
    floatingJumpRaf = null;
    updateFloatingScrollJumps();
  });
}

function initFloatingScrollJumps() {
  onId('btn-jump-scroll-top', 'click', () => {
    const target = getActiveScrollTarget();
    if (!target || target === window) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      target.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  onId('btn-jump-scroll-bottom', 'click', () => {
    const target = getActiveScrollTarget();
    if (!target || target === window) {
      const el = document.scrollingElement || document.documentElement;
      window.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      target.scrollTo({ top: target.scrollHeight, behavior: 'smooth' });
    }
  });

  window.addEventListener('scroll', scheduleFloatingScrollJumpsUpdate, { passive: true });
  window.addEventListener('resize', scheduleFloatingScrollJumpsUpdate, { passive: true });
  document.addEventListener('scroll', scheduleFloatingScrollJumpsUpdate, true);

  if (typeof MutationObserver !== 'undefined' && document.body) {
    const observer = new MutationObserver(scheduleFloatingScrollJumpsUpdate);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'style']
    });
  }

  scheduleFloatingScrollJumpsUpdate();
}

// ==========================================================================
// Initialize App
// ==========================================================================

(function init() {
  if (stateLoadFailed) {
    showToast('Could not read saved data — storage was protected from being overwritten.');
  } else if (needsMigrationSave) {
    saveState();
    needsMigrationSave = false;
  }
  try {
    initEventListeners();
  } catch (err) {
    console.error('Event listener setup warning:', err);
  }
  try {
    applyThemeAndSettings();
  } catch (err) {
    console.error('Theme setup warning:', err);
  }

  // Launch default: open Priority tab if active priority prayers exist; otherwise Groups
  try {
    const hasPriority = state.prayers.some((p) => p.isPriority && !p.isAnswered);
    setActiveTab(hasPriority ? 'priority' : 'groups');
  } catch (err) {
    console.error('Initial render warning:', err);
  }

  try {
    initFloatingScrollJumps();
  } catch (err) {
    console.error('Floating scroll jumps setup warning:', err);
  }

  registerServiceWorker();
})();
