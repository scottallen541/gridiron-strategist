import React, { useRef, useState } from 'react';
import { CareerSaveMetadata } from '../engine/careerStorage';
import { Team } from '../types/team';
import { TeamLogo, TeamWatermark } from './TeamLogo';
import { YardLineRail } from './PlayDiagramSvg';
import {
  Play,
  Plus,
  Trash2,
  Copy,
  Pencil,
  Check,
  X,
  Download,
  Upload,
  FolderOpen,
  Clock,
  Trophy,
  BookOpen,
  Users,
  Shield,
  ArrowRight,
  Loader2,
} from 'lucide-react';

interface HomeScreenViewProps {
  savedCareers: CareerSaveMetadata[];
  teams: Team[];
  loadingCareerId: string | null;
  activeCareerId: string | null;
  onLoadCareer: (id: string) => void;
  onStartNewCareer: () => void;
  onDeleteCareer: (id: string) => void;
  onRenameCareer: (id: string, newName: string) => void;
  onDuplicateCareer: (id: string) => void;
  onExportCareer: (id: string) => void;
  onImportCareerFile: (file: File) => void;
  onReturnToActiveCareer?: () => void;
}

function formatSavedTime(iso: string): string {
  try {
    const date = new Date(iso);
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Saved';
  }
}

export const HomeScreenView: React.FC<HomeScreenViewProps> = ({
  savedCareers,
  teams,
  loadingCareerId,
  activeCareerId,
  onLoadCareer,
  onStartNewCareer,
  onDeleteCareer,
  onRenameCareer,
  onDuplicateCareer,
  onExportCareer,
  onImportCareerFile,
  onReturnToActiveCareer,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNameValue, setEditNameValue] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const latestCareer = savedCareers[0] || null;
  const latestTeam = latestCareer
    ? teams.find(t => t.id === latestCareer.teamId) || teams[0]
    : null;

  const getTeamById = (teamId: string) => teams.find(t => t.id === teamId) || teams[0];

  const getDifficultyBadge = (diff: string) => {
    if (diff === 'Easy') return 'border-[#15803D] text-[#15803D] bg-[#15803D]/10';
    if (diff === 'Hard') return 'border-[#C81E35] text-[#C81E35] bg-[#C81E35]/10';
    return 'border-[#B45309] text-[#B45309] bg-[#B45309]/10';
  };

  const startRename = (meta: CareerSaveMetadata) => {
    setEditingId(meta.id);
    setEditNameValue(meta.saveName);
    setConfirmDeleteId(null);
  };

  const commitRename = (id: string) => {
    if (editNameValue.trim()) {
      onRenameCareer(id, editNameValue.trim());
    }
    setEditingId(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      onImportCareerFile(file);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Unable to import save file.');
    }
    e.target.value = '';
  };

  return (
    <div className="min-h-screen text-[#14171A] flex flex-col font-sans selection:bg-[#1D4ED8] selection:text-white xl:pl-9 relative overflow-x-hidden">
      <YardLineRail />

      {/* Top Accent Bar */}
      <div
        className="h-1.5 w-full"
        style={{ backgroundColor: latestTeam ? latestTeam.colors.primary : '#C81E35' }}
      />

      {/* Masthead */}
      <header className="bg-[#FAFBF9] border-b-[1.5px] border-[#1C2127] relative overflow-hidden">
        {latestTeam && (
          <TeamWatermark team={latestTeam} className="absolute z-0 w-[300px] h-[300px] -right-8 -top-16" opacity={0.055} />
        )}

        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-9 relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 font-tech text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 bg-[#14171A] text-[#FAFBF9] rounded-[2px] mb-3">
              <span>NFL HEAD COACH &amp; GM SIMULATOR</span>
              <span className="text-[#C81E35]">//</span>
              <span>MADDEN 27 ROSTERS</span>
            </div>
            <h1 className="font-display text-5xl sm:text-6xl font-bold uppercase tracking-tight leading-[0.95] text-[#14171A]">
              GRIDIRON STRATEGIST
            </h1>
            <p className="font-heading text-sm sm:text-base font-semibold text-[#4E565E] uppercase tracking-wider mt-2">
              Film Room Scouting • Matchup-Weighted Playbooks • Full 53-Man Franchise Control
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeCareerId && onReturnToActiveCareer && (
              <button
                type="button"
                onClick={onReturnToActiveCareer}
                className="font-heading text-xs font-bold uppercase tracking-wider bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] border-[1.5px] border-[#1C2127] px-4 py-2.5 rounded-[2px] transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>Back to Active Career</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="font-tech text-[11px] font-bold uppercase tracking-wider bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#14171A] border-[1.5px] border-[#1C2127] px-3.5 py-2.5 rounded-[2px] transition-colors cursor-pointer flex items-center gap-1.5"
              title="Import a previously exported .json career save"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Save</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={onStartNewCareer}
              className="font-heading text-xs font-bold uppercase tracking-wider bg-[#C81E35] hover:bg-[#A51629] text-[#FAFBF9] border-[1.5px] border-[#1C2127] px-5 py-2.5 rounded-[2px] transition-colors cursor-pointer flex items-center gap-2 shadow-[2px_2px_0px_#14171A]"
            >
              <Plus className="w-4 h-4" />
              <span>Start New Career</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-7 space-y-7 relative z-10">
        {importError && (
          <div className="bg-[#C81E35]/10 border-[1.5px] border-[#C81E35] text-[#C81E35] px-4 py-2.5 rounded-[2px] font-tech text-xs font-semibold flex items-center justify-between">
            <span>Import Error: {importError}</span>
            <button type="button" onClick={() => setImportError(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* HERO: CONTINUE MOST RECENT CAREER */}
        {latestCareer && latestTeam ? (
          <section className="draft-panel overflow-hidden relative">
            <div className="h-1.5 w-full relative z-10" style={{ backgroundColor: latestTeam.colors.primary }} />
            <TeamWatermark team={latestTeam} className="absolute z-0 w-[260px] h-[260px] right-4 -bottom-14" opacity={0.06} />

            <div className="draft-band px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 relative z-10">
              <div className="flex items-center gap-2">
                <Play className="w-3.5 h-3.5 text-[#C81E35] fill-current" />
                <span className="font-heading text-xs font-bold uppercase tracking-wider text-[#14171A]">
                  01 // Continue Last Active Franchise
                </span>
              </div>
              <span className="font-tech text-[10px] font-bold uppercase text-[#4E565E] flex items-center gap-1.5">
                <Clock className="w-3 h-3" />
                <span>Last Saved {formatSavedTime(latestCareer.savedAt)}</span>
              </span>
            </div>

            <div className="p-5 sm:p-6 relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex items-start sm:items-center gap-4">
                <div className="p-2.5 bg-[#FAFBF9] border-[1.5px] border-[#1C2127] rounded-[2px] shrink-0">
                  <TeamLogo team={latestTeam} size="xl" />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-tech text-[10px] font-bold uppercase px-2 py-0.5 bg-[#14171A] text-[#FAFBF9] rounded-[2px]">
                      {latestCareer.seasonYear} SEASON • WK {String(latestCareer.currentWeek).padStart(2, '0')}
                    </span>
                    <span className="font-tech text-[11px] font-bold px-2 py-0.5 bg-[#E7EBE4] border border-[#1C2127] rounded-[2px] text-[#14171A]">
                      {latestCareer.wins}-{latestCareer.losses}
                      {latestCareer.ties > 0 ? `-${latestCareer.ties}` : ''}
                    </span>
                    <span
                      className={`font-tech text-[10px] font-bold uppercase px-2 py-0.5 rounded-[2px] border ${getDifficultyBadge(
                        latestCareer.difficulty
                      )}`}
                    >
                      {latestCareer.difficulty}
                    </span>
                  </div>

                  <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#14171A] leading-none">
                    {latestCareer.saveName}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-tech text-xs text-[#4E565E]">
                    <span>
                      <strong className="text-[#14171A]">{latestCareer.coachName}</strong> ({latestCareer.coachArchetype})
                    </span>
                    <span>
                      LVL <strong className="text-[#1D4ED8]">{latestCareer.coachLevel}</strong> • RTG{' '}
                      <strong className="text-[#14171A]">{latestCareer.coachRating}</strong>
                    </span>
                    <span>
                      Playbook: <strong className="text-[#14171A]">{latestCareer.offensivePlaybookName}</strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  disabled={loadingCareerId !== null}
                  onClick={() => onLoadCareer(latestCareer.id)}
                  className="font-heading text-sm font-bold uppercase tracking-wider bg-[#14171A] hover:bg-[#1D4ED8] disabled:opacity-60 text-[#FAFBF9] px-7 py-3.5 rounded-[2px] border-[1.5px] border-[#1C2127] transition-colors cursor-pointer flex items-center gap-2 shadow-[3px_3px_0px_#C81E35]"
                >
                  {loadingCareerId === latestCareer.id ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading Franchise...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>Resume Career</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>
        ) : (
          /* FIRST-TIME WELCOME HERO WHEN NO SAVED CAREERS EXIST */
          <section className="draft-panel overflow-hidden">
            <div className="draft-band px-5 py-3 flex items-center justify-between">
              <span className="font-heading text-xs font-bold uppercase tracking-wider text-[#14171A]">
                01 // Head Coach Career Briefing
              </span>
              <span className="font-tech text-[10px] font-bold uppercase text-[#15803D]">
                AUTO-SAVE VAULT READY
              </span>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="max-w-2xl">
                <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#14171A]">
                  TAKE COMMAND OF AN NFL FRANCHISE
                </h2>
                <p className="text-sm text-[#4E565E] mt-2 leading-relaxed">
                  Scout weekly opponents in the Film Room, build matchup-driven offensive &amp; defensive gameplans, dial in QB runs, screens, deep shots, and sub rotations, manage a full 53-man roster, and grow your Coach Skill Tree across multiple seasons. Every career auto-saves locally so you can manage multiple franchises anytime.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="draft-subpanel p-4 space-y-1.5">
                  <div className="flex items-center gap-2 font-heading text-xs font-bold uppercase text-[#14171A]">
                    <BookOpen className="w-4 h-4 text-[#1D4ED8]" />
                    <span>Matchup-Weighted Playbooks</span>
                  </div>
                  <p className="font-tech text-[11px] text-[#4E565E] leading-snug">
                    Every snap resolves on granular player attributes, height/weight, coverage shells, tempo traps, and weekly installs.
                  </p>
                </div>

                <div className="draft-subpanel p-4 space-y-1.5">
                  <div className="flex items-center gap-2 font-heading text-xs font-bold uppercase text-[#14171A]">
                    <Users className="w-4 h-4 text-[#C81E35]" />
                    <span>Full 53-Man GM &amp; Depth Chart</span>
                  </div>
                  <p className="font-tech text-[11px] text-[#4E565E] leading-snug">
                    32 authentic NFL rosters, 317 free agents, editable depth charts, trade finder, weekly player XP progression, and off-season drafts.
                  </p>
                </div>

                <div className="draft-subpanel p-4 space-y-1.5">
                  <div className="flex items-center gap-2 font-heading text-xs font-bold uppercase text-[#14171A]">
                    <Shield className="w-4 h-4 text-[#15803D]" />
                    <span>Multi-Slot Career Vault</span>
                  </div>
                  <p className="font-tech text-[11px] text-[#4E565E] leading-snug">
                    Auto-saves your week, roster, depth chart, and gameplan automatically. Run multiple franchises side-by-side.
                  </p>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={onStartNewCareer}
                  className="font-heading text-sm font-bold uppercase tracking-wider bg-[#C81E35] hover:bg-[#A51629] text-[#FAFBF9] px-7 py-3.5 rounded-[2px] border-[1.5px] border-[#1C2127] transition-colors cursor-pointer inline-flex items-center gap-2 shadow-[3px_3px_0px_#14171A]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Your First Head Coach Career</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* SAVED CAREERS VAULT */}
        <section className="draft-panel overflow-hidden">
          <div className="draft-band px-5 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#1D4ED8]" />
              <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-[#14171A]">
                02 // Saved Careers Vault
              </h3>
              <span className="font-tech text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#14171A] text-[#FAFBF9]">
                {savedCareers.length} {savedCareers.length === 1 ? 'SAVE' : 'SAVES'}
              </span>
            </div>
            <span className="font-tech text-[10px] text-[#4E565E] uppercase">
              Stored Locally in Browser Vault • Auto-Saved on Every Move
            </span>
          </div>

          {savedCareers.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Trophy className="w-8 h-8 text-[#C8D0C5] mx-auto" />
              <div className="font-heading text-sm font-bold uppercase text-[#4E565E]">
                No Saved Careers Yet
              </div>
              <p className="font-tech text-xs text-[#4E565E]">
                Start a new career above — your progress will appear here and persist across refreshes.
              </p>
            </div>
          ) : (
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedCareers.map((meta) => {
                const team = getTeamById(meta.teamId);
                const isEditing = editingId === meta.id;
                const isConfirmDelete = confirmDeleteId === meta.id;
                const isLoading = loadingCareerId === meta.id;
                const isCurrentActive = activeCareerId === meta.id;

                return (
                  <div
                    key={meta.id}
                    className={`bg-[#FAFBF9] border-[1.5px] rounded-[2px] overflow-hidden flex flex-col justify-between transition-colors ${
                      isCurrentActive ? 'border-[#1D4ED8]' : 'border-[#1C2127]'
                    }`}
                  >
                    <div>
                      <div className="h-1 w-full" style={{ backgroundColor: team.colors.primary }} />
                      <div className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <TeamLogo team={team} size="lg" />
                            <div className="min-w-0">
                              {isEditing ? (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={editNameValue}
                                    onChange={(e) => setEditNameValue(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') commitRename(meta.id);
                                      if (e.key === 'Escape') setEditingId(null);
                                    }}
                                    autoFocus
                                    className="font-heading text-sm font-bold text-[#14171A] bg-[#F2F4F0] border border-[#1D4ED8] rounded-[2px] px-2 py-0.5 w-full"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => commitRename(meta.id)}
                                    className="p-1 bg-[#15803D] text-[#FAFBF9] rounded-[2px] cursor-pointer"
                                    title="Save name"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="p-1 bg-[#E7EBE4] text-[#14171A] rounded-[2px] cursor-pointer"
                                    title="Cancel"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <h4 className="font-heading text-base font-bold uppercase text-[#14171A] truncate">
                                    {meta.saveName}
                                  </h4>
                                  {isCurrentActive && (
                                    <span className="font-tech text-[9px] font-bold uppercase px-1.5 py-0.5 bg-[#1D4ED8]/10 text-[#1D4ED8] border border-[#1D4ED8] rounded-[2px] shrink-0">
                                      OPEN
                                    </span>
                                  )}
                                </div>
                              )}

                              <div className="font-tech text-[11px] text-[#4E565E] flex items-center gap-2 flex-wrap mt-0.5">
                                <span className="font-bold text-[#14171A]">{meta.teamName}</span>
                                <span>•</span>
                                <span>{meta.coachName}</span>
                              </div>
                            </div>
                          </div>

                          <span className="font-tech text-xs font-bold px-2 py-0.5 bg-[#E7EBE4] border border-[#1C2127] rounded-[2px] text-[#14171A] shrink-0">
                            {meta.wins}-{meta.losses}
                            {meta.ties > 0 ? `-${meta.ties}` : ''}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 bg-[#F2F4F0] border border-[#C8D0C5] rounded-[2px] p-2 font-tech text-[10px]">
                          <div>
                            <div className="text-[#4E565E] uppercase">Timeline</div>
                            <div className="font-bold text-[#14171A]">
                              {meta.seasonYear} • WK {String(meta.currentWeek).padStart(2, '0')}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#4E565E] uppercase">Coach</div>
                            <div className="font-bold text-[#14171A]">
                              LVL {meta.coachLevel} • {meta.coachRating} RTG
                            </div>
                          </div>
                          <div>
                            <div className="text-[#4E565E] uppercase">Difficulty</div>
                            <div className="font-bold text-[#14171A] uppercase">{meta.difficulty}</div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between font-tech text-[10px] text-[#4E565E]">
                          <span className="truncate">Playbook: {meta.offensivePlaybookName}</span>
                          <span className="shrink-0 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatSavedTime(meta.savedAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 py-2.5 bg-[#F2F4F0] border-t border-[#C8D0C5] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={loadingCareerId !== null}
                        onClick={() => onLoadCareer(meta.id)}
                        className="font-heading text-xs font-bold uppercase tracking-wider bg-[#14171A] hover:bg-[#1D4ED8] disabled:opacity-60 text-[#FAFBF9] px-3.5 py-1.5 rounded-[2px] transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        {isLoading ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Loading...</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 fill-current" />
                            <span>Load Career</span>
                          </>
                        )}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startRename(meta)}
                          className="p-1.5 bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#4E565E] hover:text-[#14171A] border border-[#C8D0C5] rounded-[2px] transition-colors cursor-pointer"
                          title="Rename save"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateCareer(meta.id)}
                          className="p-1.5 bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#4E565E] hover:text-[#14171A] border border-[#C8D0C5] rounded-[2px] transition-colors cursor-pointer"
                          title="Duplicate save (create branch copy)"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportCareer(meta.id)}
                          className="p-1.5 bg-[#FAFBF9] hover:bg-[#E7EBE4] text-[#4E565E] hover:text-[#14171A] border border-[#C8D0C5] rounded-[2px] transition-colors cursor-pointer"
                          title="Export save backup (.json)"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        {isConfirmDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCareer(meta.id);
                                setConfirmDeleteId(null);
                              }}
                              className="font-tech text-[10px] font-bold uppercase px-2 py-1 bg-[#C81E35] text-[#FAFBF9] rounded-[2px] cursor-pointer"
                            >
                              Delete?
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="p-1 bg-[#FAFBF9] border border-[#C8D0C5] text-[#4E565E] rounded-[2px] cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(meta.id);
                              setEditingId(null);
                            }}
                            className="p-1.5 bg-[#FAFBF9] hover:bg-[#C81E35]/10 text-[#4E565E] hover:text-[#C81E35] border border-[#C8D0C5] hover:border-[#C81E35] rounded-[2px] transition-colors cursor-pointer"
                            title="Delete saved career"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
