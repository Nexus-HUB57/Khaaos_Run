// Khaaos Run — ZU_OCCURRENCE_ORCHESTRATOR_V1 snapshot adapter.
#include "Game/World/Zu/KhaaosZuOccurrencePlan.h"

#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

namespace
{
const TArray<FString>& States()
{
    static const TArray<FString> Values = { TEXT("planned"), TEXT("warned"), TEXT("active"), TEXT("resolved"), TEXT("cancelled") };
    return Values;
}

const TArray<FString>& Kinds()
{
    static const TArray<FString> Values = { TEXT("acidente"), TEXT("explosao"), TEXT("incendio"), TEXT("colisao"), TEXT("gas") };
    return Values;
}

bool HasValue(const TArray<FString>& Values, const FString& Value)
{
    return Values.Contains(Value);
}

bool ReadString(const TSharedPtr<FJsonObject>& Object, const TCHAR* Field, FString& Out, FString& Error)
{
    if (!Object.IsValid() || !Object->TryGetStringField(Field, Out) || Out.IsEmpty())
    {
        Error = FString::Printf(TEXT("field '%s' must be a non-empty string"), Field);
        return false;
    }
    return true;
}

bool ReadInt64(const TSharedPtr<FJsonObject>& Object, const TCHAR* Field, int64& Out, FString& Error)
{
    double Number = 0.0;
    if (!Object.IsValid() || !Object->TryGetNumberField(Field, Number) || !FMath::IsFinite(Number) || Number < 0.0 || Number > 9223372036854775807.0)
    {
        Error = FString::Printf(TEXT("field '%s' must be a finite non-negative number"), Field);
        return false;
    }
    Out = static_cast<int64>(Number);
    if (static_cast<double>(Out) != Number)
    {
        Error = FString::Printf(TEXT("field '%s' must be an integer"), Field);
        return false;
    }
    return true;
}

bool ReadInt32(const TSharedPtr<FJsonObject>& Object, const TCHAR* Field, int32& Out, FString& Error)
{
    int64 Value = 0;
    if (!ReadInt64(Object, Field, Value, Error) || Value > MAX_int32)
    {
        Error = FString::Printf(TEXT("field '%s' must be a non-negative int32"), Field);
        return false;
    }
    Out = static_cast<int32>(Value);
    return true;
}

bool ReadObject(const TSharedPtr<FJsonObject>& Parent, const TCHAR* Field, TSharedPtr<FJsonObject>& Out, FString& Error)
{
    if (!Parent.IsValid() || !Parent->TryGetObjectField(Field, Out) || !Out.IsValid())
    {
        Error = FString::Printf(TEXT("field '%s' must be an object"), Field);
        return false;
    }
    return true;
}

bool ValidateDestination(const FKhaaosZuOccurrenceDestination& Destination, FString& Error)
{
    static const TArray<FString> Worlds = { TEXT("CIGKV"), TEXT("Barburhen"), TEXT("Priadus"), TEXT("Ckesalth"), TEXT("Arukheea") };
    if (!Worlds.Contains(Destination.World))
    {
        Error = TEXT("destination.world is not a canonical world");
        return false;
    }
    if (Destination.Vehicle != TEXT("train") && Destination.Vehicle != TEXT("truck"))
    {
        Error = TEXT("destination.vehicle must be train or truck");
        return false;
    }
    if (Destination.Zone != TEXT("ring-arrival"))
    {
        Error = TEXT("destination.zone must be ring-arrival");
        return false;
    }
    return true;
}

void SetError(FString& OutError, const TCHAR* Message)
{
    OutError = Message;
}
}

void FReplicatedZuOccurrencePlan::Reset()
{
    *this = FReplicatedZuOccurrencePlan();
}

bool FReplicatedZuOccurrencePlan::IsValid(FString* OutError) const
{
    FString Error;
    if (Protocol != KhaaosZuOccurrenceSnapshot::Protocol) SetError(Error, TEXT("invalid protocol"));
    else if (Seed.IsEmpty() || Id.IsEmpty()) SetError(Error, TEXT("seed and id are required"));
    else if (Id != FString::Printf(TEXT("%s:%d:%d"), *Seed, Nonce, RingIndex)) SetError(Error, TEXT("id does not match seed:nonce:ringIndex"));
    else if (Nonce < 0 || RingIndex < 0) SetError(Error, TEXT("nonce and ringIndex must be non-negative"));
    else if (!HasValue(States(), State)) SetError(Error, TEXT("invalid state"));
    else if (!HasValue(Kinds(), Kind)) SetError(Error, TEXT("invalid kind"));
    else if (Vehicle != TEXT("train") && Vehicle != TEXT("truck")) SetError(Error, TEXT("invalid vehicle"));
    else if (Destination.World != World || Destination.Vehicle != Vehicle) SetError(Error, TEXT("destination does not match plan"));
    else if (PlannedAtMs > WarnAtMs || WarnAtMs > OccurrenceAtMs || OccurrenceAtMs > DestinationAtMs || DestinationAtMs > ResolveAtMs)
        SetError(Error, TEXT("timestamps are not monotonic"));
    else if (Weights.Num() != 5) SetError(Error, TEXT("weights must contain exactly five entries"));
    else if (Weights.ContainsByPredicate([](float Weight) { return !FMath::IsFinite(Weight) || Weight <= 0.0f; }))
        SetError(Error, TEXT("weights must be finite and positive"));
    else if (!ValidateDestination(Destination, Error)) {}
    else if (Event.Kind != Kind || Event.AtMilliseconds != OccurrenceAtMs || Event.WarnAtMilliseconds != WarnAtMs)
        SetError(Error, TEXT("event timing/kind does not match plan"));
    else if (Event.VisualMilliseconds < 0 || Event.DamageVL < 0 || Event.DotDps < 0 || Event.DotSeconds < 0)
        SetError(Error, TEXT("event numeric fields must be non-negative"));

    if (Error.IsEmpty()) return true;
    if (OutError) *OutError = Error;
    return false;
}

bool KhaaosZuOccurrenceSnapshot::ParseAndValidate(const TSharedPtr<FJsonObject>& Snapshot, FReplicatedZuOccurrencePlan& OutPlan, FString& OutError)
{
    OutPlan.Reset();
    OutError.Reset();

    if (!Snapshot.IsValid())
    {
        OutError = TEXT("snapshot is null");
        return false;
    }

    if (!ReadString(Snapshot, TEXT("protocol"), OutPlan.Protocol, OutError) || OutPlan.Protocol != Protocol)
    {
        if (OutError.IsEmpty()) OutError = TEXT("invalid protocol");
        OutPlan.Reset();
        return false;
    }
    if (!ReadString(Snapshot, TEXT("id"), OutPlan.Id, OutError) ||
        !ReadString(Snapshot, TEXT("seed"), OutPlan.Seed, OutError) ||
        !ReadInt32(Snapshot, TEXT("nonce"), OutPlan.Nonce, OutError) ||
        !ReadInt32(Snapshot, TEXT("ringIndex"), OutPlan.RingIndex, OutError) ||
        !ReadString(Snapshot, TEXT("world"), OutPlan.World, OutError) ||
        !ReadString(Snapshot, TEXT("vehicle"), OutPlan.Vehicle, OutError) ||
        !ReadString(Snapshot, TEXT("state"), OutPlan.State, OutError) ||
        !ReadString(Snapshot, TEXT("kind"), OutPlan.Kind, OutError) ||
        !ReadString(Snapshot, TEXT("legacyKind"), OutPlan.LegacyKind, OutError) ||
        !ReadInt64(Snapshot, TEXT("plannedAtMs"), OutPlan.PlannedAtMs, OutError) ||
        !ReadInt64(Snapshot, TEXT("warnAtMs"), OutPlan.WarnAtMs, OutError) ||
        !ReadInt64(Snapshot, TEXT("occurrenceAtMs"), OutPlan.OccurrenceAtMs, OutError) ||
        !ReadInt64(Snapshot, TEXT("destinationAtMs"), OutPlan.DestinationAtMs, OutError) ||
        !ReadInt64(Snapshot, TEXT("resolveAtMs"), OutPlan.ResolveAtMs, OutError))
    {
        OutPlan.Reset();
        return false;
    }

    TSharedPtr<FJsonObject> DestinationObject;
    if (!ReadObject(Snapshot, TEXT("destination"), DestinationObject, OutError) ||
        !ReadString(DestinationObject, TEXT("world"), OutPlan.Destination.World, OutError) ||
        !ReadString(DestinationObject, TEXT("vehicle"), OutPlan.Destination.Vehicle, OutError) ||
        !ReadString(DestinationObject, TEXT("zone"), OutPlan.Destination.Zone, OutError))
    {
        OutPlan.Reset();
        return false;
    }

    TSharedPtr<FJsonObject> WeightsObject;
    if (!ReadObject(Snapshot, TEXT("weights"), WeightsObject, OutError))
    {
        OutPlan.Reset();
        return false;
    }
    static const TCHAR* WeightNames[] = { TEXT("acidente"), TEXT("explosao"), TEXT("incendio"), TEXT("colisao"), TEXT("gas") };
    if (WeightsObject->Values.Num() != UE_ARRAY_COUNT(WeightNames))
    {
        OutError = TEXT("weights must contain exactly the five canonical keys");
        OutPlan.Reset();
        return false;
    }
    for (const TCHAR* WeightName : WeightNames)
    {
        double Number = 0.0;
        if (!WeightsObject->TryGetNumberField(WeightName, Number))
        {
            OutError = FString::Printf(TEXT("weights.%s must be a number"), WeightName);
            OutPlan.Reset();
            return false;
        }
        if (!FMath::IsFinite(Number) || Number <= 0.0 || Number > MAX_flt)
        {
            OutError = FString::Printf(TEXT("weights.%s must be finite and positive"), WeightName);
            OutPlan.Reset();
            return false;
        }
        OutPlan.Weights.Add(static_cast<float>(Number));
    }

    TSharedPtr<FJsonObject> EventObject;
    if (!ReadObject(Snapshot, TEXT("event"), EventObject, OutError) ||
        !ReadString(EventObject, TEXT("kind"), OutPlan.Event.Kind, OutError) ||
        !ReadString(EventObject, TEXT("label"), OutPlan.Event.Label, OutError) ||
        !ReadString(EventObject, TEXT("warnText"), OutPlan.Event.WarnText, OutError) ||
        !ReadString(EventObject, TEXT("text"), OutPlan.Event.Text, OutError) ||
        !ReadInt32(EventObject, TEXT("damageVL"), OutPlan.Event.DamageVL, OutError) ||
        !ReadInt32(EventObject, TEXT("dotDps"), OutPlan.Event.DotDps, OutError) ||
        !ReadInt32(EventObject, TEXT("dotS"), OutPlan.Event.DotSeconds, OutError) ||
        !ReadInt32(EventObject, TEXT("visualMs"), OutPlan.Event.VisualMilliseconds, OutError) ||
        !ReadInt32(EventObject, TEXT("atMs"), OutPlan.Event.AtMilliseconds, OutError) ||
        !ReadInt32(EventObject, TEXT("warnAtMs"), OutPlan.Event.WarnAtMilliseconds, OutError) ||
        !ReadString(EventObject, TEXT("counterplay"), OutPlan.Event.Counterplay, OutError))
    {
        OutPlan.Reset();
        return false;
    }

    EventObject->TryGetBoolField(TEXT("smoke"), OutPlan.Event.bSmoke);
    EventObject->TryGetBoolField(TEXT("fire"), OutPlan.Event.bFire);

    if (!OutPlan.IsValid(&OutError))
    {
        OutPlan.Reset();
        return false;
    }
    return true;
}

TSharedPtr<FJsonObject> KhaaosZuOccurrenceSnapshot::ToJsonObject(const FReplicatedZuOccurrencePlan& Plan)
{
    if (!Plan.IsValid()) return nullptr;

    TSharedPtr<FJsonObject> Root = MakeShared<FJsonObject>();
    Root->SetStringField(TEXT("protocol"), Plan.Protocol);
    Root->SetStringField(TEXT("id"), Plan.Id);
    Root->SetStringField(TEXT("seed"), Plan.Seed);
    Root->SetNumberField(TEXT("nonce"), Plan.Nonce);
    Root->SetNumberField(TEXT("ringIndex"), Plan.RingIndex);
    Root->SetStringField(TEXT("world"), Plan.World);
    Root->SetStringField(TEXT("vehicle"), Plan.Vehicle);
    Root->SetStringField(TEXT("state"), Plan.State);
    Root->SetStringField(TEXT("kind"), Plan.Kind);
    Root->SetStringField(TEXT("legacyKind"), Plan.LegacyKind);
    Root->SetNumberField(TEXT("plannedAtMs"), static_cast<double>(Plan.PlannedAtMs));
    Root->SetNumberField(TEXT("warnAtMs"), static_cast<double>(Plan.WarnAtMs));
    Root->SetNumberField(TEXT("occurrenceAtMs"), static_cast<double>(Plan.OccurrenceAtMs));
    Root->SetNumberField(TEXT("destinationAtMs"), static_cast<double>(Plan.DestinationAtMs));
    Root->SetNumberField(TEXT("resolveAtMs"), static_cast<double>(Plan.ResolveAtMs));

    TSharedPtr<FJsonObject> Destination = MakeShared<FJsonObject>();
    Destination->SetStringField(TEXT("world"), Plan.Destination.World);
    Destination->SetStringField(TEXT("vehicle"), Plan.Destination.Vehicle);
    Destination->SetStringField(TEXT("zone"), Plan.Destination.Zone);
    Root->SetObjectField(TEXT("destination"), Destination);

    TSharedPtr<FJsonObject> Weights = MakeShared<FJsonObject>();
    static const TCHAR* WeightNames[] = { TEXT("acidente"), TEXT("explosao"), TEXT("incendio"), TEXT("colisao"), TEXT("gas") };
    for (int32 Index = 0; Index < 5; ++Index) Weights->SetNumberField(WeightNames[Index], Plan.Weights[Index]);
    Root->SetObjectField(TEXT("weights"), Weights);

    TSharedPtr<FJsonObject> Event = MakeShared<FJsonObject>();
    Event->SetStringField(TEXT("kind"), Plan.Event.Kind);
    Event->SetStringField(TEXT("label"), Plan.Event.Label);
    Event->SetStringField(TEXT("warnText"), Plan.Event.WarnText);
    Event->SetStringField(TEXT("text"), Plan.Event.Text);
    Event->SetNumberField(TEXT("damageVL"), Plan.Event.DamageVL);
    Event->SetNumberField(TEXT("dotDps"), Plan.Event.DotDps);
    Event->SetNumberField(TEXT("dotS"), Plan.Event.DotSeconds);
    Event->SetNumberField(TEXT("visualMs"), Plan.Event.VisualMilliseconds);
    Event->SetNumberField(TEXT("atMs"), Plan.Event.AtMilliseconds);
    Event->SetNumberField(TEXT("warnAtMs"), Plan.Event.WarnAtMilliseconds);
    Event->SetStringField(TEXT("counterplay"), Plan.Event.Counterplay);
    Event->SetBoolField(TEXT("smoke"), Plan.Event.bSmoke);
    Event->SetBoolField(TEXT("fire"), Plan.Event.bFire);
    Root->SetObjectField(TEXT("event"), Event);
    return Root;
}
