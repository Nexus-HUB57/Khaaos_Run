// Khaaos Run — UE5.8 bridge for ZU_OCCURRENCE_ORCHESTRATOR_V1.
// This file consumes an authoritative Node snapshot; it never re-runs policy selection.
#pragma once

#include "CoreMinimal.h"
#include "KhaaosZuOccurrencePlan.generated.h"

class FJsonObject;

UENUM(BlueprintType)
enum class EKhaaosZuOccurrenceState : uint8
{
    Planned   UMETA(DisplayName = "Planned"),
    Warned    UMETA(DisplayName = "Warned"),
    Active    UMETA(DisplayName = "Active"),
    Resolved  UMETA(DisplayName = "Resolved"),
    Cancelled UMETA(DisplayName = "Cancelled")
};

UENUM(BlueprintType)
enum class EKhaaosZuOccurrenceKind : uint8
{
    Acidente UMETA(DisplayName = "Acidente"),
    Explosao  UMETA(DisplayName = "Explosao"),
    Incendio  UMETA(DisplayName = "Incendio"),
    Colisao   UMETA(DisplayName = "Colisao"),
    Gas       UMETA(DisplayName = "Gas")
};

UENUM(BlueprintType)
enum class EKhaaosZuVehicle : uint8
{
    Train UMETA(DisplayName = "Train"),
    Truck UMETA(DisplayName = "Truck")
};

USTRUCT(BlueprintType)
struct FKhaaosZuOccurrenceDestination
{
    GENERATED_BODY()

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString World;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString Vehicle;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString Zone;
};

USTRUCT(BlueprintType)
struct FKhaaosZuOccurrenceEvent
{
    GENERATED_BODY()

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString Kind;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString Label;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString WarnText;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString Text;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int32 DamageVL = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int32 DotDps = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int32 DotSeconds = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int32 VisualMilliseconds = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int32 AtMilliseconds = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int32 WarnAtMilliseconds = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString Counterplay;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    bool bSmoke = false;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    bool bFire = false;
};

/**
 * Authoritative plan mirrored from the Node snapshot.
 * Weights use the fixed V1 order: acidente, explosao, incendio, colisao, gas.
 */
USTRUCT(BlueprintType)
struct FReplicatedZuOccurrencePlan
{
    GENERATED_BODY()

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString Protocol;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString Id;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString Seed;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int32 Nonce = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int32 RingIndex = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString World;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString Vehicle;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString State;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString Kind;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FString LegacyKind;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FKhaaosZuOccurrenceDestination Destination;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int64 PlannedAtMs = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int64 WarnAtMs = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int64 OccurrenceAtMs = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int64 DestinationAtMs = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    int64 ResolveAtMs = 0;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    TArray<float> Weights;

    UPROPERTY(BlueprintReadOnly, Category = "Khaaos|Zu|Occurrence")
    FKhaaosZuOccurrenceEvent Event;

    bool IsValid(FString* OutError = nullptr) const;
    void Reset();
};

namespace KhaaosZuOccurrenceSnapshot
{
    static constexpr TCHAR Protocol[] = TEXT("ZU_OCCURRENCE_ORCHESTRATOR_V1");

    /** Parse and validate without mutating a GameState or advancing time. */
    bool ParseAndValidate(const TSharedPtr<FJsonObject>& Snapshot, FReplicatedZuOccurrencePlan& OutPlan, FString& OutError);

    /** Build the exact JSON object expected by ParseAndValidate. */
    TSharedPtr<FJsonObject> ToJsonObject(const FReplicatedZuOccurrencePlan& Plan);
}
