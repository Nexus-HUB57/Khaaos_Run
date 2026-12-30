import { useAuth } from "@/hooks/use-auth";
import { usePlayer, useSelectSpecialization, useSelectOperative } from "@/hooks/use-player";
import { CyberCard } from "@/components/cyber-card";
import { Button } from "@/components/ui/button";
import { User, Activity, Shield, Hash, Star, Swords, HeartPulse, Trophy, TrendingUp } from "lucide-react";
import { useMyRanking, winRate, kdRatio } from "@/hooks/use-ranking";
import { useToast } from "@/hooks/use-toast";
import { FIGURES, figureSrc } from "@shared/figures";
import { FigureGlbViewer } from "@/components/FigureGlbViewer";
import { Link } from "wouter";
import {
  canUnlockSpecialization,
  EP555_RANKS,
  EP555_SPECIALIZATIONS,
  getRankProgress,
} from "@shared/schema";
import {
  DEFAULT_OPERATIVE_AVATAR_ID,
  getOperativeAvatarOption,
  isOperativeAvatarId,
  OPERATIVE_AVATAR_OPTIONS,
} from "@shared/operative-avatar-catalog";

export default function Profile() {
  const { user } = useAuth();
  const { data: playerData } = usePlayer();
  const { data: ranking } = useMyRanking();
  const { mutate: selectSpecialization, isPending: isSelecting } = useSelectSpecialization();
  const { mutate: selectOperative, isPending: isSelectingOperative } = useSelectOperative();
  const { toast } = useToast();

  if (!playerData) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const { stats } = playerData;
  const progression = getRankProgress(stats.xp ?? 0);
  const rankIdx = EP555_RANKS.findIndex(({ id }) => id === progression.rank);
  const currentRank = EP555_RANKS[rankIdx];
  const activeSpecialization = EP555_SPECIALIZATIONS.find(({ id }) => id === stats.specializationId);
  const savedSelectedOperativeId = stats.selectedOperativeId;
  const hasLegacyOperativeSelection = Boolean(savedSelectedOperativeId && !isOperativeAvatarId(savedSelectedOperativeId));
  const selectedOperativeId = isOperativeAvatarId(savedSelectedOperativeId)
    ? savedSelectedOperativeId
    : DEFAULT_OPERATIVE_AVATAR_ID;
  const selectedAvatar = getOperativeAvatarOption(selectedOperativeId);

  const handleSelectSpecialization = (specializationId: string) => {
    selectSpecialization(specializationId, {
      onSuccess: () => toast({ title: "CERTIFICAÇÃO REGISTRADA", description: "Especialidade atualizada no seu QG-WAR'I." }),
      onError: (error) => toast({ title: "REQUISITOS NÃO ATINGIDOS", description: error.message, variant: "destructive" }),
    });
  };

  const handleSelectOperative = (operativeId: string) => {
    selectOperative(operativeId, {
      onSuccess: () => toast({ title: "AVATAR DE OPERAÇÃO ATUALIZADO", description: "Preferência salva. Lobby local aberto atualizado; countdown/partida ou sala de outro nó aplicam a escolha na próxima entrada." }),
      onError: (error) => toast({ title: "NÃO FOI POSSÍVEL SALVAR", description: error.message, variant: "destructive" }),
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Hero Card */}
      <CyberCard className="relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: "radial-gradient(circle at 70% 50%, hsl(25 95% 55%) 0%, transparent 60%)" }}
        />
        <div className="absolute top-0 right-0 p-8 opacity-5">
          <User className="w-64 h-64" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row gap-8 items-center md:items-start">
          {/* Avatar de jogo confiável, resolvido pelo catálogo local */}
          <div className="w-32 h-32 border-2 border-accent/60 bg-black/50 flex flex-col items-center justify-center shrink-0 relative"
            style={{ boxShadow: "0 0 20px -5px hsla(45,90%,55%,0.3)" }}
          >
            <div className="absolute top-0 left-0 w-3 h-3 border-l-2 border-t-2 border-accent/60" />
            <div className="absolute bottom-0 right-0 w-3 h-3 border-r-2 border-b-2 border-accent/60" />
            <img
              src={selectedAvatar.realisticAvatarPath ?? selectedAvatar.avatarPath}
              onError={(event) => {
                if (selectedAvatar.realisticAvatarPath) event.currentTarget.src = selectedAvatar.avatarPath;
              }}
              alt={`Avatar de ${selectedAvatar.codename}`}
              className="h-full w-full object-cover"
            />
            <span className="absolute bottom-0 w-full bg-black/80 px-1 py-1 text-center text-[9px] font-mono text-accent tracking-widest">
              {selectedAvatar.codename}
            </span>
          </div>

          <div className="flex-1 text-center md:text-left">
            <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-1">
              {user?.firstName} {user?.lastName}
            </h1>
            <div className="flex flex-wrap justify-center md:justify-start gap-2 mb-5">
              <span className="font-mono text-primary bg-primary/10 border border-primary/20 px-3 py-1 text-xs tracking-widest">
                ID: {user?.id?.split('-')[0].toUpperCase()}
              </span>
              <span className="font-mono text-accent bg-accent/10 border border-accent/20 px-3 py-1 text-xs tracking-widest">
                POSTO: {progression.rank}
              </span>
              {ranking && (
                <span className="font-mono text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1 text-xs tracking-widest">
                  ELO: {ranking.rating}
                </span>
              )}
            </div>

            {/* Rank Progress */}
            <div className="mb-5 max-w-md mx-auto md:mx-0">
              <div className="flex justify-between text-[10px] font-mono text-muted-foreground tracking-widest mb-1.5">
                <span>PROGRESSÃO DE POSTO</span>
                <span className="text-accent">{rankIdx + 1} / {EP555_RANKS.length}</span>
              </div>
              <div className="h-1.5 bg-black/60 rounded-none overflow-hidden">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${progression.progressPct}%`,
                    background: "linear-gradient(90deg, hsl(25 95% 55%), hsl(45 90% 55%))"
                  }}
                />
              </div>
              <p className="text-xs text-muted-foreground font-mono mt-2 leading-relaxed tracking-wide">
                {currentRank.designation}
                {progression.nextRank
                  ? ` · ${progression.currentXp.toLocaleString("pt-BR")} / ${progression.nextThreshold?.toLocaleString("pt-BR")} XP · faltam ${progression.xpToNext.toLocaleString("pt-BR")} XP para ${progression.nextRank}`
                  : ` · ${progression.currentXp.toLocaleString("pt-BR")} XP · patente máxima`}
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatBox label="POSTO" value={progression.rank} icon={Hash} color="text-primary" />
              <StatBox label="XP (Accur)" value={`${stats.xp}`} icon={Star} color="text-accent" />
              <StatBox label="VL (Life)" value={stats.maxHealth} icon={HeartPulse} color="text-red-400" />
              <StatBox label="NRG" value={stats.maxEnergy} icon={Swords} color="text-amber-400" />
            </div>
          </div>
        </div>
      </CyberCard>

      <CyberCard title="OPERATIVO & AVATAR" subtitle="SELEÇÃO PERSISTENTE · IDENTIDADE SINCRONIZADA COM O LOBBY">
        <p className="mb-4 text-xs font-mono leading-relaxed text-muted-foreground">
          Escolha entre 32 identidades: 16 militares (8M/8F) e 16 não-militares (8 milicianos + 8
          membros de gangues, também 8M/8F). TALON permanece como asset legado, fora do seletor; as
          três insígnias OCE do runtime são funções especiais, não avatares adicionais.
          O servidor grava apenas um ID do catálogo; a imagem do provedor de login continua independente.
        </p>
        {hasLegacyOperativeSelection && (
          <p role="status" className="mb-4 border border-amber-500/30 bg-amber-950/20 p-3 text-xs font-mono leading-relaxed text-amber-200">
            A seleção salva ({savedSelectedOperativeId}) não pertence ao roster jogável atual. Exibimos {selectedAvatar.codename} como fallback; selecione um avatar para atualizar sua preferência.
          </p>
        )}
        <p className="mb-4 text-[10px] font-mono text-muted-foreground">
          A identidade fica travada durante countdown/partida para não mudar no meio do combate.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {OPERATIVE_AVATAR_OPTIONS.map((operative) => {
            const isSelected = operative.id === selectedOperativeId;
            const branchLabel = operative.branch === "MILICIA_URBANA"
              ? "MILÍCIA"
              : operative.branch === "GANGUE_URBANA"
                ? "GANGUE"
                : operative.canonical ? "MILITAR" : "SUPLEMENTAR";
            return (
              <button
                key={operative.id}
                type="button"
                data-testid={`select-operative-avatar-${operative.id}`}
                aria-pressed={isSelected}
                disabled={(isSelected && !hasLegacyOperativeSelection) || isSelectingOperative}
                onClick={() => handleSelectOperative(operative.id)}
                className={`flex min-w-0 items-center gap-2 border p-2 text-left transition-colors ${
                  isSelected
                    ? "border-cyan-400/70 bg-cyan-950/30 ring-1 ring-cyan-400/30"
                    : "border-border/40 bg-black/30 hover:border-primary/60"
                }`}
              >
                <img
                  src={operative.realisticAvatarPath ?? operative.avatarPath}
                  onError={(event) => {
                    if (operative.realisticAvatarPath) event.currentTarget.src = operative.avatarPath;
                  }}
                  alt=""
                  loading="lazy"
                  className="h-12 w-12 shrink-0 rounded border border-white/10 object-cover"
                />
                <span className="min-w-0">
                  <span className="block truncate font-display text-xs font-bold">{operative.codename}</span>
                  <span className="block truncate font-mono text-[9px] text-muted-foreground">{operative.rank} · {branchLabel}</span>
                </span>
              </button>
            );
          })}
        </div>
      </CyberCard>

      <CyberCard title="FIGURAS DE ALISTAMENTO" subtitle="RENDER 3D · A TABELA EP555 NÃO MUDA">
        <p className="mb-4 text-xs font-mono leading-relaxed tracking-wide text-muted-foreground">
          Seis corpos. Três masculinos, três femininos. Origem e marca são do rosto, não do dano.
          As seis malhas GLB (A-pose, cores por vértice da ficha) estão no ar — arraste para girar.
          Placeholder de alistamento: a substituição por scan/retopo real mantém o mesmo nome de asset.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FIGURES.map((figure) => (
            <article key={figure.id} className="border border-border/40 bg-black/30">
              <FigureGlbViewer figureId={figure.id} figureName={figure.name} className="aspect-[3/4] w-full border-b border-border/30" />
              <div className="p-3">
                <div className="flex items-center gap-2">
                  <img
                    src={figureSrc(figure.id)}
                    alt={`Placa de rosto de ${figure.name}`}
                    loading="lazy"
                    className="h-10 w-8 shrink-0 border border-white/10 object-cover object-top"
                  />
                  <h3 className="font-display text-lg">{figure.name}</h3>
                </div>
                <p className="font-mono text-[10px] tracking-widest text-primary">
                  {figure.sexLabel} · {figure.origin} · {figure.age}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">{figure.build}</p>
                <p className="mt-1 text-xs">{figure.mark}</p>
              </div>
            </article>
          ))}
        </div>
      </CyberCard>

      {/* Rank Ladder */}
      <CyberCard title="POSTOS DE COMANDO" subtitle="HIERARQUIA DO KHAAOS RUN">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {EP555_RANKS.map((rank, i) => {
            const isCurrentRank = rank.id === progression.rank;
            const isPast = i < rankIdx;
            return (
              <div
                key={rank.id}
                className={`p-3 border text-center transition-all ${
                  isCurrentRank
                    ? "border-primary/60 bg-primary/10 shadow-[0_0_12px_-3px_hsla(25,95%,55%,0.3)]"
                    : isPast
                    ? "border-border/40 bg-black/20 opacity-60"
                    : "border-border/20 bg-black/10 opacity-40"
                }`}
              >
                <div className={`text-lg font-display font-bold mb-0.5 ${isCurrentRank ? "text-primary text-glow-primary" : isPast ? "text-muted-foreground" : "text-muted-foreground/40"}`}>
                  {rank.id.substring(0, 2)}
                </div>
                <div className={`text-[10px] font-mono tracking-widest ${isCurrentRank ? "text-primary" : "text-muted-foreground"}`}>{rank.id}</div>
                <div className="mt-1 text-[9px] font-mono text-muted-foreground">{rank.xpRequired.toLocaleString("pt-BR")} XP</div>
                {isCurrentRank && <div className="mt-1 text-[9px] font-mono text-primary/60 tracking-widest">← ATUAL</div>}
              </div>
            );
          })}
        </div>
      </CyberCard>

      <CyberCard title="CERTIFICAÇÕES DE COMBATE" subtitle="ESPECIALIZAÇÕES EP555 · REQUISITOS DE PATENTE + MORTH">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-muted-foreground">
          <span>MORTH REGISTRADO: {stats.kills ?? 0}</span>
          <span>
            ESPECIALIDADE ATIVA: {activeSpecialization
              ? `${activeSpecialization.name} · ${activeSpecialization.callsign}`
              : "NENHUMA"}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EP555_SPECIALIZATIONS.map((specialization) => {
            const eligible = canUnlockSpecialization(specialization, stats.xp ?? 0, stats.kills ?? 0);
            const isActive = specialization.id === stats.specializationId;
            return (
              <div
                key={specialization.id}
                className={`flex min-h-36 flex-col justify-between border p-3 ${
                  isActive ? "border-cyan-400/60 bg-cyan-950/20" : eligible ? "border-primary/40 bg-primary/5" : "border-border/30 bg-black/20"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-foreground">{specialization.name}</h3>
                      <p className="mt-0.5 text-[10px] font-mono tracking-widest text-cyan-300">{specialization.callsign}</p>
                    </div>
                    <Shield className={`h-4 w-4 shrink-0 ${eligible ? "text-primary" : "text-muted-foreground/50"}`} />
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{specialization.focus}</p>
                  <p className="mt-2 text-[10px] font-mono text-muted-foreground">
                    PATENTE {specialization.rank} · {specialization.morthRequired.toLocaleString("pt-BR")} MORTH
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={isActive ? "outline" : "default"}
                  className="mt-3 w-full font-mono text-[10px] tracking-widest"
                  disabled={!eligible || isActive || isSelecting}
                  onClick={() => handleSelectSpecialization(specialization.id)}
                >
                  {isActive ? "EM SERVIÇO" : eligible ? "ASSUMIR ESPECIALIDADE" : "REQUISITOS PENDENTES"}
                </Button>
              </div>
            );
          })}
        </div>
      </CyberCard>

      {/* Competitive ranking summary */}
      {ranking && (
        <CyberCard className="border-amber-500/20">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display tracking-widest text-xs text-amber-300 flex items-center gap-2">
              <Trophy className="w-4 h-4" /> RANKING COMPETITIVO
            </h2>
            <Link href="/ranking">
              <span className="text-[10px] font-mono text-cyan-400 hover:underline cursor-pointer">
                VER LEADERBOARD →
              </span>
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
            <div>
              <div className="text-xl font-display font-bold text-amber-300">{ranking.rating}</div>
              <div className="text-[10px] font-mono text-muted-foreground">ELO</div>
            </div>
            <div>
              <div className="text-xl font-display font-bold text-emerald-400">{winRate(ranking.wins, ranking.matchesPlayed)}</div>
              <div className="text-[10px] font-mono text-muted-foreground">{ranking.wins}W / {ranking.matchesPlayed}P</div>
            </div>
            <div>
              <div className="text-xl font-display font-bold">{kdRatio(ranking.kills, ranking.deaths)}</div>
              <div className="text-[10px] font-mono text-muted-foreground">K/D</div>
            </div>
            <div>
              <div className="text-xl font-display font-bold text-cyan-400">{ranking.top5}</div>
              <div className="text-[10px] font-mono text-muted-foreground">TOP 5</div>
            </div>
          </div>
        </CyberCard>
      )}
    </div>
  );
}

function StatBox({ label, value, icon: Icon, color }: any) {
  return (
    <div className="bg-black/30 p-3 border border-border/40 flex flex-col items-center justify-center gap-1">
      <Icon className={`w-4 h-4 ${color}`} />
      <span className="text-sm font-bold font-display text-foreground">{value}</span>
      <span className="text-[9px] text-muted-foreground font-mono uppercase tracking-widest">{label}</span>

    </div>
  );
}
