import React, { useState } from 'react';
import { Team } from '../types/team';
import { Player } from '../types/player';
import { DraftPick, TradeOfferItem } from '../types/draft';
import { CoachProfile } from '../types/coach';
import { evaluateTrade, calculatePlayerTradeValue, calculatePickTradeValue } from '../engine/tradeEngine';
import { TeamLogo } from './TeamLogo';
import confetti from 'canvas-confetti';
import { 
  Repeat, 
  Plus, 
  Trash2, 
  ShieldCheck, 
  DollarSign, 
  Sparkles, 
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';

interface TradeViewProps {
  userTeam: Team;
  allTeams: Team[];
  allPicks: DraftPick[];
  coach: CoachProfile;
  onExecuteTrade: (
    userAcquiredPlayers: Player[],
    userLostPlayers: Player[],
    targetTeam: Team,
    updatedPicks: DraftPick[]
  ) => void;
}

export const TradeView: React.FC<TradeViewProps> = ({
  userTeam,
  allTeams,
  allPicks,
  coach,
  onExecuteTrade,
}) => {
  const otherTeams = allTeams.filter(t => t.id !== userTeam.id);
  const [selectedTargetTeamId, setSelectedTargetTeamId] = useState<string>(otherTeams[0].id);

  const targetTeam = otherTeams.find(t => t.id === selectedTargetTeamId) || otherTeams[0];

  const [userOffers, setUserOffers] = useState<TradeOfferItem[]>([]);
  const [targetOffers, setTargetOffers] = useState<TradeOfferItem[]>([]);
  const [tradeStatusMessage, setTradeStatusMessage] = useState<string | null>(null);

  // Available picks for each team
  const userPicks = allPicks.filter(p => p.currentTeamId === userTeam.id);
  const targetPicks = allPicks.filter(p => p.currentTeamId === targetTeam.id);

  const evaluation = evaluateTrade(userTeam, targetTeam, userOffers, targetOffers, allPicks, coach);

  const handleToggleUserPlayer = (playerId: string) => {
    const exists = userOffers.some(o => o.type === 'player' && o.playerId === playerId);
    if (exists) {
      setUserOffers(userOffers.filter(o => !(o.type === 'player' && o.playerId === playerId)));
    } else {
      setUserOffers([...userOffers, { type: 'player', playerId }]);
    }
    setTradeStatusMessage(null);
  };

  const handleToggleUserPick = (pickId: string) => {
    const exists = userOffers.some(o => o.type === 'pick' && o.pickId === pickId);
    if (exists) {
      setUserOffers(userOffers.filter(o => !(o.type === 'pick' && o.pickId === pickId)));
    } else {
      setUserOffers([...userOffers, { type: 'pick', pickId }]);
    }
    setTradeStatusMessage(null);
  };

  const handleToggleTargetPlayer = (playerId: string) => {
    const exists = targetOffers.some(o => o.type === 'player' && o.playerId === playerId);
    if (exists) {
      setTargetOffers(targetOffers.filter(o => !(o.type === 'player' && o.playerId === playerId)));
    } else {
      setTargetOffers([...targetOffers, { type: 'player', playerId }]);
    }
    setTradeStatusMessage(null);
  };

  const handleToggleTargetPick = (pickId: string) => {
    const exists = targetOffers.some(o => o.type === 'pick' && o.pickId === pickId);
    if (exists) {
      setTargetOffers(targetOffers.filter(o => !(o.type === 'pick' && o.pickId === pickId)));
    } else {
      setTargetOffers([...targetOffers, { type: 'pick', pickId }]);
    }
    setTradeStatusMessage(null);
  };

  const handleProposeTrade = () => {
    if (!evaluation.accepted) {
      setTradeStatusMessage(evaluation.feedback);
      return;
    }

    // Execute trade
    const userLostPlayers = userTeam.roster.filter(p => userOffers.some(o => o.type === 'player' && o.playerId === p.id));
    const userAcquiredPlayers = targetTeam.roster.filter(p => targetOffers.some(o => o.type === 'player' && o.playerId === p.id));

    const updatedPicks = allPicks.map(pick => {
      if (userOffers.some(o => o.type === 'pick' && o.pickId === pick.id)) {
        return { ...pick, currentTeamId: targetTeam.id };
      }
      if (targetOffers.some(o => o.type === 'pick' && o.pickId === pick.id)) {
        return { ...pick, currentTeamId: userTeam.id };
      }
      return pick;
    });

    onExecuteTrade(userAcquiredPlayers, userLostPlayers, targetTeam, updatedPicks);
    confetti({ particleCount: 80, spread: 60 });
    setUserOffers([]);
    setTargetOffers([]);
    setTradeStatusMessage(`TRADE COMPLETED! ${userAcquiredPlayers.length} player(s) joined your roster.`);
  };

  return (
    <div className="space-y-6 pb-12">
      
      {/* Trade Center Banner */}
      <div className="draft-panel reg-corners p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <TeamLogo team={userTeam} size="lg" />
          <ArrowRightLeft className="w-5 h-5 text-[#1D4ED8]" />
          <TeamLogo team={targetTeam} size="lg" />
          <div>
            <span className="font-tech text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8]">
              FRONT OFFICE // ASSET EXCHANGE
            </span>
            <h2 className="font-display text-3xl font-bold text-[#14171A] leading-none mt-0.5">
              NFL TRADE MACHINE
            </h2>
            <p className="text-xs text-[#4E565E] mt-1">
              Negotiate trades for proven starters and draft capital across all 32 franchises.
            </p>
          </div>
        </div>

        {coach.skills['lead_t2'] && (
          <div className="bg-[#15803D]/10 border border-[#15803D] text-[#15803D] px-3 py-1.5 rounded-[2px] font-tech text-xs font-bold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#15803D]" />
            <span>TRADE GURU ACTIVE: 10% AI DISCOUNT</span>
          </div>
        )}
      </div>

      {/* Target Team Selector */}
      <div className="draft-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <TeamLogo team={targetTeam} size="sm" />
          <label className="font-heading text-xs font-bold uppercase text-[#14171A]">Trading Partner:</label>
        </div>
        <select
          value={selectedTargetTeamId}
          onChange={(e) => {
            setSelectedTargetTeamId(e.target.value);
            setTargetOffers([]);
            setTradeStatusMessage(null);
          }}
          className="bg-[#FAFBF9] border-[1.5px] border-[#1C2127] rounded-[2px] px-3 py-2 font-tech text-xs text-[#14171A] font-bold min-w-[260px]"
        >
          {otherTeams.map(t => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.record.wins}-{t.record.losses} • {t.overallRating} OVR)
            </option>
          ))}
        </select>
      </div>

      {/* 2-Column Trade Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* LEFT: USER TEAM ASSETS */}
        <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4 shadow-[3px_3px_0_rgba(20,23,26,0.07)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#1C2127]">
            <div>
              <span className="text-[10px] uppercase font-bold text-[#1D4ED8]">YOUR ASSETS</span>
              <h3 className="text-base font-extrabold text-[#14171A]">{userTeam.name}</h3>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-[#4E565E]">Offer Value</div>
              <div className="text-base font-black text-[#1D4ED8]">{evaluation.userValue} PTS</div>
            </div>
          </div>

          {/* User Players List */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#4E565E] uppercase tracking-wider">Players Available:</div>
            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
              {userTeam.roster.map(p => {
                const isSelected = userOffers.some(o => o.type === 'player' && o.playerId === p.id);
                const val = calculatePlayerTradeValue(p);
                return (
                  <div
                    key={p.id}
                    onClick={() => handleToggleUserPlayer(p.id)}
                    className={`p-2.5 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#1D4ED8]/8 border-blue-500 text-[#14171A] shadow'
                        : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#14171A] hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <span className="font-black text-[#1D4ED8] mr-2">{p.position}</span>
                      <strong className="text-[#14171A]">{p.name}</strong>
                      <span className="text-[#4E565E] ml-1.5 font-semibold">{p.overall} OVR • Age {p.age}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[#4E565E]">{val} pts</span>
                      {isSelected ? <Trash2 className="w-3.5 h-3.5 text-[#C81E35]" /> : <Plus className="w-3.5 h-3.5 text-[#1D4ED8]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* User Draft Picks */}
          <div className="space-y-2 pt-2 border-t border-[#1C2127]">
            <div className="text-xs font-bold text-[#4E565E] uppercase tracking-wider">Draft Picks:</div>
            <div className="flex flex-wrap gap-2">
              {userPicks.slice(0, 7).map(pick => {
                const isSelected = userOffers.some(o => o.type === 'pick' && o.pickId === pick.id);
                const val = calculatePickTradeValue(pick.round);
                return (
                  <button
                    key={pick.id}
                    onClick={() => handleToggleUserPick(pick.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                      isSelected
                        ? 'bg-blue-600 border-blue-400 text-[#FAFBF9] shadow'
                        : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#FAFBF9] hover:border-slate-600'
                    }`}
                  >
                    {pick.year} R{pick.round} ({val} pts)
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT: TARGET TEAM ASSETS */}
        <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-4 shadow-[3px_3px_0_rgba(20,23,26,0.07)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#1C2127]">
            <div>
              <span className="text-[10px] uppercase font-bold text-[#B45309]">TARGET ACQUISITION</span>
              <h3 className="text-base font-extrabold text-[#14171A]">{targetTeam.name}</h3>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-[#4E565E]">Target Value</div>
              <div className="text-base font-black text-[#B45309]">{evaluation.targetValue} PTS</div>
            </div>
          </div>

          {/* Target Players List */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#4E565E] uppercase tracking-wider">Players Wanted:</div>
            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
              {targetTeam.roster.map(p => {
                const isSelected = targetOffers.some(o => o.type === 'player' && o.playerId === p.id);
                const val = calculatePlayerTradeValue(p);
                return (
                  <div
                    key={p.id}
                    onClick={() => handleToggleTargetPlayer(p.id)}
                    className={`p-2.5 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#B45309]/8 border-amber-500 text-[#14171A] shadow'
                        : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#14171A] hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <span className="font-black text-[#B45309] mr-2">{p.position}</span>
                      <strong className="text-[#14171A]">{p.name}</strong>
                      <span className="text-[#4E565E] ml-1.5 font-semibold">{p.overall} OVR • Age {p.age}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[#4E565E]">{val} pts</span>
                      {isSelected ? <Trash2 className="w-3.5 h-3.5 text-[#C81E35]" /> : <Plus className="w-3.5 h-3.5 text-[#B45309]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Target Draft Picks */}
          <div className="space-y-2 pt-2 border-t border-[#1C2127]">
            <div className="text-xs font-bold text-[#4E565E] uppercase tracking-wider">Draft Picks Wanted:</div>
            <div className="flex flex-wrap gap-2">
              {targetPicks.slice(0, 7).map(pick => {
                const isSelected = targetOffers.some(o => o.type === 'pick' && o.pickId === pick.id);
                const val = calculatePickTradeValue(pick.round);
                return (
                  <button
                    key={pick.id}
                    onClick={() => handleToggleTargetPick(pick.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                      isSelected
                        ? 'bg-amber-500 border-amber-400 text-slate-950 shadow'
                        : 'bg-[#F2F4F0] border-[#C8D0C5] text-[#14171A] hover:border-slate-600'
                    }`}
                  >
                    {pick.year} R{pick.round} ({val} pts)
                  </button>
                );
              })}
            </div>
          </div>
        </div>

      </div>

      {/* Trade Proposal Status & Action */}
      <div className="bg-[#FAFBF9] border border-[#1C2127] rounded-[2px] p-5 shadow-[3px_3px_0_rgba(20,23,26,0.07)] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-[#4E565E]">Trade Negotiation Status:</div>
          <div className={`text-sm font-extrabold mt-0.5 ${
            evaluation.accepted ? 'text-[#15803D]' : 'text-[#B45309]'
          }`}>
            {tradeStatusMessage || evaluation.feedback}
          </div>
        </div>

        <button
          onClick={handleProposeTrade}
          disabled={userOffers.length === 0 || targetOffers.length === 0}
          className={`font-black text-sm px-6 py-3.5 rounded-[2px] transition-all shadow-[3px_3px_0_rgba(20,23,26,0.07)] flex items-center gap-2 ${
            evaluation.accepted
              ? 'bg-emerald-600 hover:bg-emerald-500 text-[#FAFBF9] cursor-pointer hover:scale-[1.02]'
              : 'bg-[#F2F4F0] text-[#737D87] border border-[#C8D0C5] cursor-not-allowed'
          }`}
        >
          <Repeat className="w-4 h-4" />
          <span>Confirm & Execute Trade</span>
        </button>
      </div>

    </div>
  );
};
