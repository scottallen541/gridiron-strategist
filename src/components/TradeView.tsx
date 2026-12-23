import React, { useState } from 'react';
import { Team } from '../types/team';
import { Player } from '../types/player';
import { DraftPick, TradeOfferItem } from '../types/draft';
import { CoachProfile } from '../types/coach';
import { evaluateTrade, calculatePlayerTradeValue, calculatePickTradeValue } from '../engine/tradeEngine';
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
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2">
            <ArrowRightLeft className="w-6 h-6 text-blue-400" />
            <span>NFL Trade Machine & Asset Center</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Negotiate trades for proven superstars and future draft capital with opposing front offices.
          </p>
        </div>

        {coach.skills['lead_t2'] && (
          <div className="bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>Trade Guru Active: 10% AI Discount</span>
          </div>
        )}
      </div>

      {/* Target Team Selector */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <label className="text-xs font-bold text-slate-300">Select Trading Partner:</label>
        <select
          value={selectedTargetTeamId}
          onChange={(e) => {
            setSelectedTargetTeamId(e.target.value);
            setTargetOffers([]);
            setTradeStatusMessage(null);
          }}
          className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-bold min-w-[240px]"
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
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <span className="text-[10px] uppercase font-bold text-blue-400">YOUR ASSETS</span>
              <h3 className="text-base font-extrabold text-white">{userTeam.name}</h3>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-slate-400">Offer Value</div>
              <div className="text-base font-black text-blue-400">{evaluation.userValue} PTS</div>
            </div>
          </div>

          {/* User Players List */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Players Available:</div>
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
                        ? 'bg-blue-950/60 border-blue-500 text-white shadow'
                        : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <span className="font-black text-blue-400 mr-2">{p.position}</span>
                      <strong className="text-white">{p.name}</strong>
                      <span className="text-slate-400 ml-1.5 font-semibold">{p.overall} OVR • Age {p.age}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">{val} pts</span>
                      {isSelected ? <Trash2 className="w-3.5 h-3.5 text-rose-400" /> : <Plus className="w-3.5 h-3.5 text-blue-400" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* User Draft Picks */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Draft Picks:</div>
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
                        ? 'bg-blue-600 border-blue-400 text-white shadow'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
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
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <span className="text-[10px] uppercase font-bold text-amber-400">TARGET ACQUISITION</span>
              <h3 className="text-base font-extrabold text-white">{targetTeam.name}</h3>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-slate-400">Target Value</div>
              <div className="text-base font-black text-amber-400">{evaluation.targetValue} PTS</div>
            </div>
          </div>

          {/* Target Players List */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Players Wanted:</div>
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
                        ? 'bg-amber-950/60 border-amber-500 text-white shadow'
                        : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <span className="font-black text-amber-400 mr-2">{p.position}</span>
                      <strong className="text-white">{p.name}</strong>
                      <span className="text-slate-400 ml-1.5 font-semibold">{p.overall} OVR • Age {p.age}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">{val} pts</span>
                      {isSelected ? <Trash2 className="w-3.5 h-3.5 text-rose-400" /> : <Plus className="w-3.5 h-3.5 text-amber-400" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Target Draft Picks */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Draft Picks Wanted:</div>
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
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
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
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-slate-400">Trade Negotiation Status:</div>
          <div className={`text-sm font-extrabold mt-0.5 ${
            evaluation.accepted ? 'text-emerald-400' : 'text-amber-400'
          }`}>
            {tradeStatusMessage || evaluation.feedback}
          </div>
        </div>

        <button
          onClick={handleProposeTrade}
          disabled={userOffers.length === 0 || targetOffers.length === 0}
          className={`font-black text-sm px-6 py-3.5 rounded-xl transition-all shadow-lg flex items-center gap-2 ${
            evaluation.accepted
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer hover:scale-[1.02]'
              : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
          }`}
        >
          <Repeat className="w-4 h-4" />
          <span>Confirm & Execute Trade</span>
        </button>
      </div>

    </div>
  );
};
