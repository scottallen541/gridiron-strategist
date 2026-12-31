import { CoachProfile, GameDifficulty } from '../types/coach';
import { Team } from '../types/team';
import { Gameplan } from '../types/gameplan';
import { DraftClassInfo, DraftProspect, DraftPick } from '../types/draft';
import { ScheduledGame } from '../types/game';
import { Player } from '../types/player';
import { LeagueNewsItem } from '../types/league';
import { SimResult, HalftimeState } from './simulationEngine';
import {
  BatchSimSummary,
  PlayoffBracket,
  SeasonPhase,
  SeasonRecapData,
} from './seasonRecapEngine';
import { NavTab } from '../components/Navigation';
import { MADDEN_OFFENSIVE_PLAYBOOKS } from '../data/maddenPlaybooks';

const DB_NAME = 'gridiron_strategist_db';
const DB_VERSION = 1;
const STORE_NAME = 'careers';
const INDEX_KEY = 'gs_career_index_v1';
const LAST_ACTIVE_KEY = 'gs_last_active_career_id_v1';

export interface CareerSaveMetadata {
  id: string;
  saveName: string;
  coachName: string;
  coachArchetype: string;
  coachLevel: number;
  coachRating: number;
  difficulty: GameDifficulty;
  teamId: string;
  teamName: string;
  teamAbbreviation: string;
  teamPrimaryColor: string;
  wins: number;
  losses: number;
  ties: number;
  seasonYear: number;
  currentWeek: number;
  offensivePlaybookName: string;
  createdAt: string;
  savedAt: string;
}

export interface CareerSnapshot {
  allTeams: Team[];
  userTeamId: string;
  currentWeek: number;
  seasonYear: number;
  seasonPhase?: SeasonPhase;
  playoffBracket?: PlayoffBracket | null;
  seasonRecap?: SeasonRecapData | null;
  lastBatchSimSummary?: BatchSimSummary | null;
  activeTab: NavTab;
  scoutingPoints: number;
  coach: CoachProfile;
  prospects: DraftProspect[];
  draftClasses?: Record<number, DraftClassInfo>;
  favoriteProspectIds?: string[];
  allPicks: DraftPick[];
  freeAgents: Player[];
  schedule: ScheduledGame[];
  gameplan: Gameplan;
  completedWeekResults: Record<string, SimResult>;
  weekHalftimeStates: Record<string, HalftimeState>;
  leagueNews?: LeagueNewsItem[];
}

export interface CareerSaveRecord {
  id: string;
  meta: CareerSaveMetadata;
  state: CareerSnapshot;
}

export function createCareerId(): string {
  return `career_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function buildCareerMetadata(
  id: string,
  saveName: string,
  createdAt: string,
  state: CareerSnapshot
): CareerSaveMetadata {
  const userTeam = state.allTeams.find(t => t.id === state.userTeamId) || state.allTeams[0];
  const offPb =
    MADDEN_OFFENSIVE_PLAYBOOKS.find(p => p.id === state.gameplan.offensivePlaybookId) ||
    MADDEN_OFFENSIVE_PLAYBOOKS[0];

  return {
    id,
    saveName: saveName.trim() || `${state.coach.name} — ${userTeam?.name || 'Franchise'}`,
    coachName: state.coach.name,
    coachArchetype: state.coach.archetype,
    coachLevel: state.coach.level,
    coachRating: state.coach.skillRating,
    difficulty: state.coach.difficulty || 'Medium',
    teamId: state.userTeamId,
    teamName: userTeam?.name || 'NFL Franchise',
    teamAbbreviation: userTeam?.abbreviation || 'NFL',
    teamPrimaryColor: userTeam?.colors?.primary || '#1C2127',
    wins: userTeam?.record?.wins ?? 0,
    losses: userTeam?.record?.losses ?? 0,
    ties: userTeam?.record?.ties ?? 0,
    seasonYear: state.seasonYear,
    currentWeek: state.currentWeek,
    offensivePlaybookName: offPb.teamName,
    createdAt,
    savedAt: new Date().toISOString(),
  };
}

/**
 * Keeps only the active week's SimResult & HalftimeState so multi-season saves stay lean and fast,
 * while preserving exact post-game debrief or halftime state across refreshes.
 */
export function compactSnapshotForStorage(state: CareerSnapshot): CareerSnapshot {
  const currentKey = `${state.seasonYear}_W${state.currentWeek}`;
  const compactedResults: Record<string, SimResult> = {};
  if (state.completedWeekResults[currentKey]) {
    compactedResults[currentKey] = state.completedWeekResults[currentKey];
  }
  const compactedHalftime: Record<string, HalftimeState> = {};
  if (state.weekHalftimeStates[currentKey]) {
    compactedHalftime[currentKey] = state.weekHalftimeStates[currentKey];
  }
  return {
    ...state,
    completedWeekResults: compactedResults,
    weekHalftimeStates: compactedHalftime,
  };
}

function readCachedIndex(): CareerSaveMetadata[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCachedIndex(list: CareerSaveMetadata[]): void {
  try {
    const sorted = [...list].sort(
      (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
    );
    localStorage.setItem(INDEX_KEY, JSON.stringify(sorted));
  } catch {
    // ignore storage errors
  }
}

export function getCachedCareerIndex(): CareerSaveMetadata[] {
  return readCachedIndex().sort(
    (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
  );
}

export function getLastActiveCareerId(): string | null {
  try {
    return localStorage.getItem(LAST_ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function setLastActiveCareerId(id: string | null): void {
  try {
    if (id) localStorage.setItem(LAST_ACTIVE_KEY, id);
    else localStorage.removeItem(LAST_ACTIVE_KEY);
  } catch {
    // ignore storage errors
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function saveCareer(record: CareerSaveRecord): Promise<void> {
  const toStore: CareerSaveRecord = {
    id: record.id,
    meta: record.meta,
    state: compactSnapshotForStorage(record.state),
  };

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(toStore);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
    });
    db.close();
  } catch (err) {
    console.warn('IndexedDB save failed, attempting localStorage fallback:', err);
    try {
      localStorage.setItem(`gs_career_blob_${toStore.id}`, JSON.stringify(toStore));
    } catch {
      throw err;
    }
  }

  // Update lightweight synchronous metadata index
  const current = readCachedIndex().filter(m => m.id !== toStore.id);
  current.unshift(toStore.meta);
  writeCachedIndex(current);
  setLastActiveCareerId(toStore.id);
}

export async function listSavedCareers(): Promise<CareerSaveMetadata[]> {
  try {
    const db = await openDatabase();
    const records = await new Promise<CareerSaveRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as CareerSaveRecord[]) || []);
      req.onerror = () => reject(req.error || new Error('IndexedDB read failed'));
    });
    db.close();

    const metas = records
      .map(r => r.meta)
      .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
    writeCachedIndex(metas);
    return metas;
  } catch {
    return getCachedCareerIndex();
  }
}

export async function loadCareer(id: string): Promise<CareerSaveRecord | null> {
  try {
    const db = await openDatabase();
    const record = await new Promise<CareerSaveRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as CareerSaveRecord | undefined);
      req.onerror = () => reject(req.error || new Error('IndexedDB get failed'));
    });
    db.close();
    if (record) return record;
  } catch {
    // fall through to localStorage fallback
  }

  try {
    const fallback = localStorage.getItem(`gs_career_blob_${id}`);
    if (fallback) return JSON.parse(fallback) as CareerSaveRecord;
  } catch {
    // ignore
  }
  return null;
}

export async function deleteCareer(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB delete failed'));
    });
    db.close();
  } catch {
    // ignore
  }

  try {
    localStorage.removeItem(`gs_career_blob_${id}`);
  } catch {
    // ignore
  }

  const remaining = readCachedIndex().filter(m => m.id !== id);
  writeCachedIndex(remaining);

  if (getLastActiveCareerId() === id) {
    setLastActiveCareerId(remaining[0]?.id || null);
  }
}

export async function renameCareer(id: string, newName: string): Promise<CareerSaveMetadata | null> {
  const record = await loadCareer(id);
  if (!record) return null;
  const trimmed = newName.trim();
  if (!trimmed) return record.meta;

  const updated: CareerSaveRecord = {
    ...record,
    meta: {
      ...record.meta,
      saveName: trimmed,
      savedAt: new Date().toISOString(),
    },
  };
  await saveCareer(updated);
  return updated.meta;
}

export async function duplicateCareer(id: string, copyName?: string): Promise<CareerSaveMetadata | null> {
  const record = await loadCareer(id);
  if (!record) return null;

  const newId = createCareerId();
  const now = new Date().toISOString();
  const nextName = copyName?.trim() || `${record.meta.saveName} (Copy)`;
  const clonedState: CareerSnapshot = JSON.parse(JSON.stringify(record.state));
  const newRecord: CareerSaveRecord = {
    id: newId,
    meta: {
      ...record.meta,
      id: newId,
      saveName: nextName,
      createdAt: now,
      savedAt: now,
    },
    state: clonedState,
  };
  await saveCareer(newRecord);
  return newRecord.meta;
}

export async function exportCareerToJson(id: string): Promise<string | null> {
  const record = await loadCareer(id);
  if (!record) return null;
  return JSON.stringify(record, null, 2);
}

export async function importCareerFromJson(jsonText: string): Promise<CareerSaveRecord> {
  const parsed = JSON.parse(jsonText) as Partial<CareerSaveRecord>;
  if (!parsed || !parsed.state || !Array.isArray(parsed.state.allTeams) || !parsed.state.coach) {
    throw new Error('Invalid Gridiron Strategist career save file.');
  }
  const newId = createCareerId();
  const now = new Date().toISOString();
  const saveName = parsed.meta?.saveName
    ? `${parsed.meta.saveName} (Imported)`
    : `${parsed.state.coach.name} (Imported)`;
  const meta = buildCareerMetadata(newId, saveName, now, parsed.state);
  const record: CareerSaveRecord = {
    id: newId,
    meta,
    state: parsed.state,
  };
  await saveCareer(record);
  return record;
}
