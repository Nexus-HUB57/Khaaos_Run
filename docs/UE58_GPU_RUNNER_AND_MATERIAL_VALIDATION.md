# Runner UE5.8 GPU e validação de materiais no Editor

## Provisionamento

O script `scripts/build/provision_ue58_gpu_runner.sh` é idempotente e separa instalação de registro:

```bash
# diagnóstico sem registrar runner
sudo UE5_INSTALL_DIR=/opt/UnrealEngine \
  GPU_REQUIRED=1 PROVISION_PACKAGES=0 \
  bash scripts/build/provision_ue58_gpu_runner.sh --check

# provisionar pacotes e validar host
sudo UE5_INSTALL_DIR=/opt/UnrealEngine ANDROID_SDK_ROOT=/opt/android-sdk \
  GPU_REQUIRED=1 PROVISION_PACKAGES=1 \
  bash scripts/build/provision_ue58_gpu_runner.sh --install

# registrar com token efêmero; não gravar o token no shell history/repositório
sudo RUNNER_REGISTRATION_TOKEN='TOKEN_EFEMERO' \
  UE5_INSTALL_DIR=/opt/UnrealEngine \
  bash scripts/build/provision_ue58_gpu_runner.sh --register
```

O host precisa de x86_64, UE5.8 em `UE5_INSTALL_DIR`, Blender 4.x, preferencialmente 32 GB RAM e 150 GB livres, além de `nvidia-smi`. `--install` instala compiladores Linux, JDK 21 e bibliotecas Vulkan. Por padrão, o runner também exige SDK Android API 35, Build Tools 35.0.1 e NDK r27c; o instalador não aceita licenças sem opt-in explícito:

```bash
# Leia/revise os termos Android antes de autorizar esta instalação não interativa.
sudo UE5_INSTALL_DIR=/opt/UnrealEngine ANDROID_SDK_ROOT=/opt/android-sdk \
  ACCEPT_ANDROID_SDK_LICENSES=1 GPU_REQUIRED=1 PROVISION_PACKAGES=1 \
  bash scripts/build/provision_ue58_gpu_runner.sh --install
```

Sem `ACCEPT_ANDROID_SDK_LICENSES=1`, o script avisa e o preflight falha se Android for obrigatório. `ANDROID_REQUIRED=0` só deve ser usado para hosts que não executarão o gate Android_ASTC. O registro do runner grava no `.env` os caminhos de SDK/NDK e `JAVA_HOME`; o workflow verifica tudo antes do build/cook. O script usa os labels `self-hosted,linux,x64,ue5.8,ue5,gpu` e cria `.env` com `UE5_ROOT` e `CIGKV_GPU_RUNNER=1`. Tokens não são impressos nem persistidos pelo repositório.

### Aceitar licenças Android no host de CI

A licença do Android SDK é um contrato entre Google e a pessoa ou organização que usa o SDK. Antes da instalação, um representante com autoridade para vincular a organização deve revisar [os termos oficiais do Android SDK](https://developer.android.com/studio/terms) e autorizar seu uso. A documentação do Google explica o aceite headless pelo [`sdkmanager --licenses`](https://developer.android.com/tools/sdkmanager#accept_licenses). O instalador abaixo executa essa etapa somente quando `ACCEPT_ANDROID_SDK_LICENSES=1` foi informado explicitamente.

O aceite deve ocorrer uma vez no host Linux x86_64 persistente e autorizado que executará os jobs Android. Não configure esse opt-in como secret/variable geral do repositório nem o exponha a jobs de pull request. O script de provisionamento lê a variável apenas durante `--install`; ela não é gravada no `.env` do runner. A aceitação fica registrada pelo próprio SDK Manager no SDK instalado.

Após a autorização responsável, um administrador do host executa:

```bash
sudo env \
  ACCEPT_ANDROID_SDK_LICENSES=1 \
  ANDROID_REQUIRED=1 \
  ANDROID_SDK_ROOT=/opt/android-sdk \
  UE5_INSTALL_DIR=/opt/UnrealEngine \
  PROVISION_PACKAGES=1 \
  bash scripts/build/provision_ue58_gpu_runner.sh --install
```

Esse comando instala as ferramentas e aceita os termos apresentados pelo `sdkmanager`. O script então instala API 35, Build Tools 35.0.1 e NDK r27c. Se os termos ou requisitos mudarem, interrompa o provisionamento, revise novamente a licença e só repita após nova autorização.

Antes do registro, valide o host com:

```bash
sudo ANDROID_SDK_ROOT=/opt/android-sdk \
  ANDROID_REQUIRED=1 \
  UE5_INSTALL_DIR=/opt/UnrealEngine \
  bash scripts/build/provision_ue58_gpu_runner.sh --check
```

O resultado esperado inclui `ANDROID_TOOLCHAIN_OK` e passa também pelas verificações de UE5.8, JDK 21, GPU e Blender. Depois, registre o runner com token efêmero conforme o procedimento acima. Confirme no GitHub que o runner aparece online com os labels `self-hosted,linux,x64,ue5.8,ue5,gpu`; o gate Android_ASTC só pode executar nesse runner após essa validação. O preflight `--check` não aceita licenças nem instala pacotes.

### Registro e tags obrigatórias do pipeline gráfico

Depois do `--check`/`--install`, o registro exige um token efêmero de Actions ou um PAT administrativo somente no host. O comando completo é:

```bash
sudo RUNNER_REGISTRATION_TOKEN='TOKEN_EFEMERO' \
  RUNNER_LABELS='self-hosted,linux,x64,ue5.8,ue5,gpu' \
  UE5_INSTALL_DIR=/opt/UnrealEngine \
  bash scripts/build/provision_ue58_gpu_runner.sh --register
```

Valide o registro com `bash scripts/build/finish_ue58_runner.sh`. O script agora exige explicitamente `self-hosted,linux,x64,ue5.8,ue5,gpu`, exatamente o conjunto usado por `graphics_soak`; ele também grava `UE58_ENABLED`, `UE5_ROOT` e `UE5_WORLD_STRESS_COMMAND` como variáveis do repositório. O token nunca deve ser colocado em workflow, commit ou URL.

O runner precisa manter um diretório persistente para comparação, por exemplo `/opt/khaaos-baselines/ue58-fixed-replay`, com permissão de escrita para o usuário do serviço. Na primeira captura nativa, configure temporariamente `UE5_REPLAY_WRITE_BASELINE=1`; nas capturas seguintes mantenha `0`. O workflow usa ainda `UE5_REPLAY_MAX_REGRESSION_PERCENT=5` e `UE5_REPLAY_BASELINE_DIR`.

Fluxo de baseline:

```bash
sudo install -d -o runner -g runner /opt/khaaos-baselines/ue58-fixed-replay
gh variable set UE5_REPLAY_BASELINE_DIR --repo Nexus-HUB57/Khaaos_Run --body /opt/khaaos-baselines/ue58-fixed-replay
gh variable set UE5_REPLAY_MAX_REGRESSION_PERCENT --repo Nexus-HUB57/Khaaos_Run --body 5
gh variable set UE5_REPLAY_WRITE_BASELINE --repo Nexus-HUB57/Khaaos_Run --body 1
# execute uma captura nativa; depois de revisar baseline-metrics.json:
gh variable set UE5_REPLAY_WRITE_BASELINE --repo Nexus-HUB57/Khaaos_Run --body 0
```

O replay grava `replay-result.json`, `baseline-metrics.json` (quando solicitado) e deltas de média, p50, p95 e máximo para Game Thread, Render Thread, GPU, Lumen, Nanite, Server Tick, Client Render, memória e hitches. Um delta positivo representa regressão; acima de 5% falha o gate comparativo. A primeira captura pode ter `baselineStatus=NOT_PROVISIONED`, mas não é um aceite de otimização comparativa até o baseline ser preservado.

A instalação automática do driver NVIDIA é opt-in (`INSTALL_NVIDIA_DRIVER=1`) porque pode exigir reboot e depende da imagem Ubuntu/GPU. O script falha com mensagem explícita quando `GPU_REQUIRED=1` e não há `nvidia-smi`; não simula GPU.

O diagnóstico reproduzível é:

```bash
python3 scripts/build/ue58_gpu_diagnostic.py \
  --ue-root /opt/UnrealEngine \
  --require-gpu \
  --output artifacts/cigkv-vertical-slice/ue58-gpu-diagnostic.json
```

O relatório usa o schema `khaaos.ue58.gpu-runner-diagnostic/v2` e nunca lê
segredos. O campo `status` é o gate oficial: `PASS` significa que UE5.8,
GPU NVIDIA com pelo menos 8192 MiB, Vulkan e Blender 4.x foram detectados;
`BLOCKED_NO_ENGINE` significa que o Editor licenciado não está instalado;
`BLOCKED_NO_GPU` significa que o Editor existe, mas a GPU/VRAM não atende ao
contrato; e `BLOCKED_INCOMPLETE_HOST` identifica dependências restantes, como
Vulkan ou Blender. O exit code 2 acompanha qualquer estado não pronto. O
limite de VRAM pode ser ajustado somente no host com `--min-vram-mib`.

O stress de cinco mundos tem dois modos deliberadamente distintos. Sem
`--run-engine`, `ue58_all_world_stress.mjs` mede apenas o proxy determinístico
do runtime. Com `--run-engine`, a ausência de `UE5_WORLD_STRESS_COMMAND` ou do
Editor produz `BLOCKED_NOT_CONFIGURED`/`BLOCKED_NO_ENGINE` e exit code não-zero;
isso impede que uma execução solicitada como nativa seja reportada como PASS.
O job hospedado usa somente o proxy, enquanto os jobs self-hosted são os
responsáveis por cook, AutomationTest e captura gráfica real.

## Validação dentro do Unreal Editor

No runner, o workflow executa `scripts/ue5_editor/validate_cigkv_materials.py` antes das capturas. O script:

1. carrega `M_CIGKV_Character_Master`;
2. verifica as instâncias `MI_CIGKV_*` e o parent do master;
3. verifica parâmetros `SubsurfaceStrength`/`SubsurfaceRadius` para pele;
4. verifica `HairAnisotropy`/`HairFlowStrength` para cabelo;
5. compara valores reais das instâncias com a receita, tolerância de 0,02;
6. registra a presença dos `SSP_CIGKV_Human_Skin` e `SSP_CIGKV_Zheers_Skin`;
7. grava `artifacts/cigkv-vertical-slice/material-validation-report.json`.

A validação inicial não declara qualidade visual final. SSS e anisotropia só são aceitos após as screenshots e métricas da matriz visual UE5.8; ausência de perfil gera warning, enquanto material/parameter ausente ou valor fora da tolerância falha o job.

## Estado no sandbox

Os scripts, workflow e validação sintática podem ser testados aqui. O diagnóstico real com `--require-gpu` e a execução do Editor continuam dependentes de host licenciado com GPU NVIDIA e Blender 4.x.
