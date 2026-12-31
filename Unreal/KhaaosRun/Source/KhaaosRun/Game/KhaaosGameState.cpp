// Khaaos Run - Devs Ph.D | UE5.8 | Copyright Nexus-HUB57

#include "Game/KhaaosGameState.h"
#include "KhaaosRun.h"

#include "Net/UnrealNetwork.h"

// ─── Constructor ────────────────────────────────────────────────────────────────

AKhaaosGameState::AKhaaosGameState()
{
        // ── Default replicated state ──
        MatchPhase      = EMatchPhase::Lobby;
        RemainingTime   = 0.0f;
        PlayersAlive    = 0;
        TotalPlayers    = 0;
        WinnerId        = TEXT("");

        ZoneCenter      = FVector2D::ZeroVector;
        ZoneRadius      = 100.0f;
        TargetRadius    = 100.0f;
        bIsShrinking    = false;
        ZonePhase       = 0;
        TotalZonePhases = 5;
        ZoneDamagePerTick = 0.0f;
        ZuOccurrencePlan.Reset();
        bHasZuOccurrencePlan = false;
}

// ─── RepNotify Callbacks ────────────────────────────────────────────────────────

void AKhaaosGameState::OnRep_RemainingTime()
{
        // Client-side: sync countdown/timer UI
        // Blueprint widgets bind to GameState::RemainingTime directly
        UE_LOG(LogKhaaosRun, Verbose, TEXT("GameState::OnRep_RemainingTime - %.1f"), RemainingTime);
}

void AKhaaosGameState::OnRep_PlayersAlive()
{
        // Client-side: sync alive count for HUD + minimap markers
        UE_LOG(LogKhaaosRun, Verbose, TEXT("GameState::OnRep_PlayersAlive - %d"), PlayersAlive);
}

void AKhaaosGameState::OnRep_WinnerId()
{
        // Client-side: trigger victory/defeat screen
        if (!WinnerId.IsEmpty())
        {
                UE_LOG(LogKhaaosRun, Log, TEXT("GameState::OnRep_WinnerId - Winner: %s"), *WinnerId);
                OnMatchPhaseChanged.Broadcast(EMatchPhase::InProgress, EMatchPhase::Finished);
        }
}

void AKhaaosGameState::OnRep_ZoneCenter()
{
        // Client-side zone ring visual update
        OnZoneUpdated.Broadcast();
}

void AKhaaosGameState::OnRep_ZoneRadius()
{
        // Client-side zone ring visual update
        OnZoneUpdated.Broadcast();
}

void AKhaaosGameState::OnRep_ZuOccurrencePlan()
{
        // Client-side consumers bind this event to VFX, audio, HUD and counterplay.
        // No policy selection or authoritative damage is performed here.
        UE_LOG(LogKhaaosRun, Verbose, TEXT("GameState::OnRep_ZuOccurrencePlan - id=%s state=%s kind=%s"),
                *ZuOccurrencePlan.Id, *ZuOccurrencePlan.State, *ZuOccurrencePlan.Kind);
        OnZuOccurrencePlanUpdated.Broadcast();
}

// ─── Server Authority ───────────────────────────────────────────────────────────

void AKhaaosGameState::SetMatchPhase(EMatchPhase NewPhase)
{
        if (GetLocalRole() != ROLE_Authority)
        {
                return;
        }

        EMatchPhase OldPhase = MatchPhase;
        MatchPhase = NewPhase;

        if (OldPhase != NewPhase)
        {
                OnMatchPhaseChanged.Broadcast(OldPhase, NewPhase);
                UE_LOG(LogKhaaosRun, Log, TEXT("KhaaosGameState: Match phase changed %d → %d"),
                        static_cast<int32>(OldPhase), static_cast<int32>(NewPhase));
        }
}

void AKhaaosGameState::SetRemainingTime(float NewTime)
{
        if (GetLocalRole() != ROLE_Authority)
        {
                return;
        }

        RemainingTime = FMath::Max(0.0f, NewTime);
}

void AKhaaosGameState::UpdateZoneState(const FVector2D& NewCenter, float NewRadius, float NewTargetRadius, bool bShrinking, int32 Phase, float DamagePerTick)
{
        if (GetLocalRole() != ROLE_Authority)
        {
                return;
        }

        ZoneCenter = NewCenter;
        ZoneRadius = NewRadius;
        TargetRadius = NewTargetRadius;
        bIsShrinking = bShrinking ? 1 : 0;
        ZonePhase = Phase;
        ZoneDamagePerTick = DamagePerTick;

        OnZoneUpdated.Broadcast();
}

bool AKhaaosGameState::SetZuOccurrencePlan(const FReplicatedZuOccurrencePlan& ValidatedPlan)
{
	if (GetLocalRole() != ROLE_Authority)
	{
		return false;
	}

	FString Error;
	if (!ValidatedPlan.IsValid(&Error))
	{
		UE_LOG(LogKhaaosRun, Warning, TEXT("KhaaosGameState: rejected invalid Zu occurrence plan: %s"), *Error);
		return false;
	}

	ZuOccurrencePlan = ValidatedPlan;
	bHasZuOccurrencePlan = true;
	OnZuOccurrencePlanUpdated.Broadcast();
	return true;
}

void AKhaaosGameState::ClearZuOccurrencePlan()
{
	if (GetLocalRole() != ROLE_Authority)
	{
		return;
	}

	ZuOccurrencePlan.Reset();
	bHasZuOccurrencePlan = false;
	OnZuOccurrencePlanUpdated.Broadcast();
}

bool AKhaaosGameState::ApplyZuOccurrenceSnapshot(const TSharedPtr<FJsonObject>& Snapshot, FString& OutError)
{
	if (GetLocalRole() != ROLE_Authority)
	{
		OutError = TEXT("snapshot commit must run on the authoritative GameState");
		return false;
	}

	FReplicatedZuOccurrencePlan Candidate;
	if (!KhaaosZuOccurrenceSnapshot::ParseAndValidate(Snapshot, Candidate, OutError))
	{
		return false;
	}

	return SetZuOccurrencePlan(Candidate);
}

// ─── Replication ────────────────────────────────────────────────────────────────

void AKhaaosGameState::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
        Super::GetLifetimeReplicatedProps(OutLifetimeProps);

        DOREPLIFETIME_CONDITION_NOTIFY(AKhaaosGameState, MatchPhase, COND_None, REPNOTIFY_Always);
        DOREPLIFETIME_CONDITION_NOTIFY(AKhaaosGameState, RemainingTime, COND_None, REPNOTIFY_Always);
        DOREPLIFETIME_CONDITION_NOTIFY(AKhaaosGameState, PlayersAlive, COND_None, REPNOTIFY_Always);
        DOREPLIFETIME(AKhaaosGameState, TotalPlayers);
        DOREPLIFETIME_CONDITION_NOTIFY(AKhaaosGameState, WinnerId, COND_None, REPNOTIFY_Always);

        DOREPLIFETIME_CONDITION_NOTIFY(AKhaaosGameState, ZoneCenter, COND_None, REPNOTIFY_Always);
        DOREPLIFETIME_CONDITION_NOTIFY(AKhaaosGameState, ZoneRadius, COND_None, REPNOTIFY_Always);
        DOREPLIFETIME(AKhaaosGameState, TargetRadius);
        DOREPLIFETIME(AKhaaosGameState, bIsShrinking);
        DOREPLIFETIME(AKhaaosGameState, ZonePhase);
        DOREPLIFETIME(AKhaaosGameState, TotalZonePhases);
        DOREPLIFETIME(AKhaaosGameState, ZoneDamagePerTick);

        DOREPLIFETIME_CONDITION_NOTIFY(AKhaaosGameState, ZuOccurrencePlan, COND_None, REPNOTIFY_Always);
        DOREPLIFETIME(AKhaaosGameState, bHasZuOccurrencePlan);
}
