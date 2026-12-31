// Khaaos Run — automation coverage for ZU_OCCURRENCE_ORCHESTRATOR_V1 UE bridge.
#if WITH_DEV_AUTOMATION_TESTS
#include "CoreMinimal.h"
#include "AutomationTest.h"
#include "Game/World/Zu/KhaaosZuOccurrencePlan.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

namespace
{
TSharedPtr<FJsonObject> MakeValidSnapshot()
{
    const TCHAR* Json = TEXT(R"JSON({
        "protocol":"ZU_OCCURRENCE_ORCHESTRATOR_V1",
        "id":"E2E-UE:7:2",
        "seed":"E2E-UE",
        "nonce":7,
        "ringIndex":2,
        "world":"Priadus",
        "vehicle":"truck",
        "state":"active",
        "kind":"gas",
        "legacyKind":"gas",
        "destination":{"world":"Priadus","vehicle":"truck","zone":"ring-arrival"},
        "plannedAtMs":0,
        "warnAtMs":8300,
        "occurrenceAtMs":9500,
        "destinationAtMs":16000,
        "resolveAtMs":22000,
        "weights":{"acidente":21.6,"explosao":15.2,"incendio":25.2,"colisao":19,"gas":14.4},
        "event":{
            "kind":"gas",
            "label":"VAZAMENTO DE GÁS",
            "warnText":"Vazamento de gás a bordo — pegue a máscara de gás.",
            "text":"Gás vazando no comboio — dano leve por exposição.",
            "damageVL":0,
            "dotDps":2,
            "dotS":4,
            "visualMs":6000,
            "atMs":9500,
            "warnAtMs":8300,
            "counterplay":"mask",
            "smoke":true,
            "fire":false
        }
    })JSON");

    TSharedPtr<FJsonObject> Root;
    const TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(Json);
    FJsonSerializer::Deserialize(Reader, Root);
    return Root;
}
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(
    FKhaaosZu_OccurrenceSnapshot_RoundTrip,
    "Khaaos.Zu.OccurrenceSnapshot.RoundTrip",
    EAutomationTestFlags::ApplicationContext | EAutomationTestFlags::ProductFilter)

bool FKhaaosZu_OccurrenceSnapshot_RoundTrip::RunTest(const FString& Parameters)
{
    (void)Parameters;
    FReplicatedZuOccurrencePlan Plan;
    FString Error;
    TestTrue(TEXT("snapshot V1 valida"), KhaaosZuOccurrenceSnapshot::ParseAndValidate(MakeValidSnapshot(), Plan, Error));
    TestTrue(*FString::Printf(TEXT("sem erro de validação: %s"), *Error), Error.IsEmpty());
    TestEqual(TEXT("id preserva seed/nonce/ring"), Plan.Id, FString(TEXT("E2E-UE:7:2")));
    TestEqual(TEXT("veículo truck preservado"), Plan.Vehicle, FString(TEXT("truck")));
    TestEqual(TEXT("kind gas preservado"), Plan.Kind, FString(TEXT("gas")));
    TestEqual(TEXT("estado active preservado"), Plan.State, FString(TEXT("active")));
    TestEqual(TEXT("pesos V1 possuem cinco posições"), Plan.Weights.Num(), 5);

    const TSharedPtr<FJsonObject> Reencoded = KhaaosZuOccurrenceSnapshot::ToJsonObject(Plan);
    FReplicatedZuOccurrencePlan RoundTrip;
    Error.Reset();
    TestNotNull(TEXT("plano válido serializa novamente"), Reencoded.Get());
    TestTrue(TEXT("round-trip permanece válido"), KhaaosZuOccurrenceSnapshot::ParseAndValidate(Reencoded, RoundTrip, Error));
    TestEqual(TEXT("round-trip preserva identidade"), RoundTrip.Id, Plan.Id);
    TestEqual(TEXT("round-trip preserva instante"), RoundTrip.OccurrenceAtMs, Plan.OccurrenceAtMs);
    TestEqual(TEXT("round-trip preserva evento legado"), RoundTrip.Event.Counterplay, Plan.Event.Counterplay);
    return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(
    FKhaaosZu_OccurrenceSnapshot_FailClosed,
    "Khaaos.Zu.OccurrenceSnapshot.FailClosed",
    EAutomationTestFlags::ApplicationContext | EAutomationTestFlags::ProductFilter)

bool FKhaaosZu_OccurrenceSnapshot_FailClosed::RunTest(const FString& Parameters)
{
    (void)Parameters;
    const TArray<FString> InvalidFields = {
        TEXT("protocol"), TEXT("kind"), TEXT("state"), TEXT("timestamps"), TEXT("destination"),
        TEXT("weights-extra"), TEXT("weights-missing"), TEXT("weights-string"), TEXT("weights-zero"),
        TEXT("weights-negative"), TEXT("event-kind")
    };
    for (const FString& Field : InvalidFields)
    {
        TSharedPtr<FJsonObject> Candidate = MakeValidSnapshot();
        if (Field == TEXT("protocol")) Candidate->SetStringField(TEXT("protocol"), TEXT("ZU_OCCURRENCE_ORCHESTRATOR_V0"));
        if (Field == TEXT("kind")) Candidate->SetStringField(TEXT("kind"), TEXT("portal"));
        if (Field == TEXT("state")) Candidate->SetStringField(TEXT("state"), TEXT("unknown"));
        if (Field == TEXT("timestamps")) Candidate->SetNumberField(TEXT("resolveAtMs"), 100);
        if (Field == TEXT("destination")) Candidate->SetStringField(TEXT("vehicle"), TEXT("portal"));
        if (Field == TEXT("weights-extra"))
        {
            TSharedPtr<FJsonObject> Weights;
            Candidate->TryGetObjectField(TEXT("weights"), Weights);
            Weights->SetNumberField(TEXT("portal"), 1.0);
        }
        if (Field == TEXT("weights-missing"))
        {
            TSharedPtr<FJsonObject> Weights;
            Candidate->TryGetObjectField(TEXT("weights"), Weights);
            Weights->RemoveField(TEXT("gas"));
        }
        if (Field == TEXT("weights-string"))
        {
            TSharedPtr<FJsonObject> Weights;
            Candidate->TryGetObjectField(TEXT("weights"), Weights);
            Weights->SetStringField(TEXT("gas"), TEXT("14.4"));
        }
        if (Field == TEXT("weights-zero"))
        {
            TSharedPtr<FJsonObject> Weights;
            Candidate->TryGetObjectField(TEXT("weights"), Weights);
            Weights->SetNumberField(TEXT("gas"), 0.0);
        }
        if (Field == TEXT("weights-negative"))
        {
            TSharedPtr<FJsonObject> Weights;
            Candidate->TryGetObjectField(TEXT("weights"), Weights);
            Weights->SetNumberField(TEXT("gas"), -1.0);
        }
        if (Field == TEXT("event-kind"))
        {
            TSharedPtr<FJsonObject> Event;
            Candidate->TryGetObjectField(TEXT("event"), Event);
            Event->SetStringField(TEXT("kind"), TEXT("acidente"));
        }

        FReplicatedZuOccurrencePlan Plan;
        Plan.Id = TEXT("stale-plan-must-be-cleared");
        FString Error;
        TestFalse(*FString::Printf(TEXT("payload inválido por %s é rejeitado"), *Field),
            KhaaosZuOccurrenceSnapshot::ParseAndValidate(Candidate, Plan, Error));
        TestTrue(*FString::Printf(TEXT("payload inválido por %s retorna erro"), *Field), !Error.IsEmpty());
        TestTrue(*FString::Printf(TEXT("payload inválido por %s não deixa plano parcial"), *Field), Plan.Id.IsEmpty());
    }
    return true;
}
#endif
