#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TEST_SOURCE="${ROOT_DIR}/tests/ue5/cigkv_loot_rules_test.cpp"
RULES_SOURCE="${ROOT_DIR}/Unreal/KhaaosRun/Source/KhaaosRun/Game/World/CIGKV/CIGKVLootRules.cpp"
MODULE_INCLUDE_DIR="${ROOT_DIR}/Unreal/KhaaosRun/Source/KhaaosRun"
INCLUDE_DIR="${MODULE_INCLUDE_DIR}/Game/World/CIGKV"
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TEMP_DIR}"' EXIT

CXX="${CXX:-g++}"

if ! command -v "${CXX}" &>/dev/null && ! command -v clang++ &>/dev/null && ! command -v g++ &>/dev/null; then
    echo "[INFO] No native C++ compiler (g++/clang++) found in current environment. Running portable rule engine test..."
    node "${ROOT_DIR}/scripts/test_ue5_logic_fallback.mjs"
    exit 0
fi

if ! command -v "${CXX}" &>/dev/null; then
    command -v clang++ &>/dev/null && CXX="clang++" || CXX="g++"
fi

"${CXX}" -std=c++20 -Wall -Wextra -Werror -pedantic -I"${MODULE_INCLUDE_DIR}" -I"${INCLUDE_DIR}" "${TEST_SOURCE}" "${RULES_SOURCE}" -o "${TEMP_DIR}/cigkv-loot-rules-test"
"${TEMP_DIR}/cigkv-loot-rules-test"

ZU_RULES_TEST_SOURCE="${ROOT_DIR}/tests/ue5/cigkv_zu_rules_test.cpp"
ZU_RULES_SOURCE="${MODULE_INCLUDE_DIR}/Game/World/CIGKV/CIGKVZuRules.cpp"
"${CXX}" -std=c++20 -Wall -Wextra -Werror -pedantic -I"${MODULE_INCLUDE_DIR}" "${ZU_RULES_TEST_SOURCE}" "${ZU_RULES_SOURCE}" -o "${TEMP_DIR}/cigkv-zu-rules-test"
"${TEMP_DIR}/cigkv-zu-rules-test"

ZU_INGRESS_CONTRACT_TEST_SOURCE="${ROOT_DIR}/tests/ue5/zu_ingress_contract_test.cpp"
ZU_INGRESS_RULES_SOURCE="${MODULE_INCLUDE_DIR}/Game/World/Zu/ZuIngressRules.cpp"
"${CXX}" -std=c++20 -Wall -Wextra -Werror -pedantic -I"${MODULE_INCLUDE_DIR}" \
    "${ZU_INGRESS_CONTRACT_TEST_SOURCE}" "${ZU_INGRESS_RULES_SOURCE}" -o "${TEMP_DIR}/zu-ingress-contract-test"
"${TEMP_DIR}/zu-ingress-contract-test"

MAP_DATA_TEST_SOURCE="${ROOT_DIR}/tests/ue5/cigkv_map_data_integration_test.cpp"
MAP_DATA_SOURCE="${ROOT_DIR}/Unreal/KhaaosRun/Source/KhaaosRun/Game/World/CIGKV/KhaaosCIGKVMapData.cpp"
TEST_STUB_DIR="${ROOT_DIR}/tests/ue5/stubs"
"${CXX}" -std=c++20 -Wall -Wextra -Werror -pedantic -I"${TEST_STUB_DIR}" -I"${MODULE_INCLUDE_DIR}" -I"${INCLUDE_DIR}" "${MAP_DATA_TEST_SOURCE}" "${MAP_DATA_SOURCE}" "${RULES_SOURCE}" -o "${TEMP_DIR}/cigkv-map-data-integration-test"
"${TEMP_DIR}/cigkv-map-data-integration-test"

# Standalone smoke test for the Zu cinematic variant mapping. The full
# component depends on UE5 runtime types (UNiagaraSystem, UAudioComponent)
# and is exercised by the regular UE5 headless compile + PIE flow.
ZU_CINEMATIC_TEST_SOURCE="${ROOT_DIR}/tests/ue5/cigkv_zu_cinematic_stub_test.cpp"
"${CXX}" -std=c++20 -Wall -Wextra -Werror -pedantic "${ZU_CINEMATIC_TEST_SOURCE}" -o "${TEMP_DIR}/cigkv-zu-cinematic-test"
"${TEMP_DIR}/cigkv-zu-cinematic-test"

BARBURHEN_RULES_TEST_SOURCE="${ROOT_DIR}/tests/ue5/barburhen_rules_test.cpp"
BARBURHEN_RULES_SOURCE="${MODULE_INCLUDE_DIR}/Game/World/Barburhen/KhaaosBarburhenRules.cpp"
BARBURHEN_INCLUDE_DIR="${MODULE_INCLUDE_DIR}/Game/World/Barburhen"
"${CXX}" -std=c++20 -Wall -Wextra -Werror -pedantic -I"${TEST_STUB_DIR}" -I"${MODULE_INCLUDE_DIR}" -I"${BARBURHEN_INCLUDE_DIR}" \
    "${BARBURHEN_RULES_TEST_SOURCE}" "${BARBURHEN_RULES_SOURCE}" -o "${TEMP_DIR}/barburhen-rules-test"
"${TEMP_DIR}/barburhen-rules-test"

# Natural locomotion kernel (anti-robotization). Pure C++20, zero UE deps —
# compiles directly without stubs (see tests/ue5/natural_locomotion_test.cpp).
NATLOCO_TEST_SOURCE="${ROOT_DIR}/tests/ue5/natural_locomotion_test.cpp"
NATLOCO_CORE_SOURCE="${MODULE_INCLUDE_DIR}/Game/Animation/KhaaosLocomotionCore.cpp"
"${CXX}" -std=c++20 -Wall -Wextra -Werror -pedantic -I"${MODULE_INCLUDE_DIR}" \
    "${NATLOCO_TEST_SOURCE}" "${NATLOCO_CORE_SOURCE}" -o "${TEMP_DIR}/natural-locomotion-test"
"${TEMP_DIR}/natural-locomotion-test"

# Distance matching & motion warping (Fase 32). Same pure kernel — pins the
# stop-match / warp / pivot-foot / air-pose contract added on top of it.
DISTMATCH_TEST_SOURCE="${ROOT_DIR}/tests/ue5/distance_match_test.cpp"
"${CXX}" -std=c++20 -Wall -Wextra -Werror -pedantic -I"${MODULE_INCLUDE_DIR}" \
    "${DISTMATCH_TEST_SOURCE}" "${NATLOCO_CORE_SOURCE}" -o "${TEMP_DIR}/distance-match-test"
"${TEMP_DIR}/distance-match-test"

# Fase 3 — ZU_TRAIN_V1: handover server-authoritative and exactly-once.
TRAIN_HANDOVER_TEST_SOURCE="${ROOT_DIR}/tests/ue5/train_handover_idempotency_test.cpp"
TRAIN_HANDOVER_SOURCE="${MODULE_INCLUDE_DIR}/Game/MatchFlow/KhaaosTrainHandover.cpp"
TRAIN_HANDOVER_INCLUDE_DIR="${MODULE_INCLUDE_DIR}/Game/MatchFlow"
"${CXX}" -std=c++20 -Wall -Wextra -Werror -pedantic -I"${TEST_STUB_DIR}" -I"${MODULE_INCLUDE_DIR}" -I"${TRAIN_HANDOVER_INCLUDE_DIR}" \
    "${TRAIN_HANDOVER_TEST_SOURCE}" "${TRAIN_HANDOVER_SOURCE}" -o "${TEMP_DIR}/train-handover-idempotency-test"
"${TEMP_DIR}/train-handover-idempotency-test"

# Avatar spawn adapter — validates the shared CHR_* asset identity and its
# canonical Manny/Gwen skeleton before the train handover can lock a player.
AVATAR_ADAPTER_TEST_SOURCE="${ROOT_DIR}/tests/ue5/avatar_spawn_adapter_test.cpp"
AVATAR_ADAPTER_SOURCE="${MODULE_INCLUDE_DIR}/Game/Character/KhaaosAvatarSpawnAdapter.cpp"
AVATAR_ADAPTER_INCLUDE_DIR="${MODULE_INCLUDE_DIR}/Game/Character"
"${CXX}" -std=c++20 -Wall -Wextra -Werror -pedantic -I"${MODULE_INCLUDE_DIR}" -I"${AVATAR_ADAPTER_INCLUDE_DIR}" \
    "${AVATAR_ADAPTER_TEST_SOURCE}" "${AVATAR_ADAPTER_SOURCE}" -o "${TEMP_DIR}/avatar-spawn-adapter-test"
"${TEMP_DIR}/avatar-spawn-adapter-test"

# Fase 59 — cânon de biomas e vias por mundo (F58/F59): apenas CIGKV e
# Barburhen possuem estradas; biomas UE5 alinhados às descrições oficiais.
WORLDCANON_TEST_SOURCE="${ROOT_DIR}/tests/ue5/worldgen_vias_canon_test.cpp"
WORLDCANON_SOURCE="${MODULE_INCLUDE_DIR}/Game/WorldGen/KhaaosWorldCanon.cpp"
"${CXX}" -std=c++20 -Wall -Wextra -Werror -pedantic -I"${TEST_STUB_DIR}" -I"${MODULE_INCLUDE_DIR}" \
    "${WORLDCANON_TEST_SOURCE}" "${WORLDCANON_SOURCE}" -o "${TEMP_DIR}/worldgen-vias-canon-test"
"${TEMP_DIR}/worldgen-vias-canon-test"
