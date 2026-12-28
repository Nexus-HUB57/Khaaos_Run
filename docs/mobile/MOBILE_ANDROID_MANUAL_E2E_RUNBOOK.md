# Roteiro manual end-to-end Android — Khaaos Run UE 5.8

**Estado atual: BLOCKED para execução de gameplay.** O projeto ainda não contém mapas/recursos Unreal binários `.umap`/`.uasset`, HUD touch visual integrado nem APK Android instalável. Os passos abaixo separam verificações que já podem ser executadas localmente dos gates que dependem desses entregáveis. Não registre FPS de um proxy ou de emulador como desempenho do jogo em aparelho.

## 1. O que pode ser validado hoje

Em qualquer checkout com Node.js, Python 3 e compilador C++:

```bash
node scripts/build/mobile-render-touch-selftest.mjs
node scripts/build/mobile-foliage-profile-selftest.mjs
bash scripts/build/mobile-netcode-chaos-selftest.sh
python3 scripts/build/audit_mobile_environment_assets.py --self-test
python3 scripts/build/audit_mobile_environment_assets.py
```

Os quatro primeiros comandos verificam contratos declarativos de render/touch, perfis de folhagem e casos determinísticos de rede. A auditoria final lista fontes presentes e identifica bloqueios; ela não importa assets, executa o editor, cozinha o jogo ou mede FPS. Resultado esperado neste checkout: `mobile-render-touch-selftest` e o teste da auditoria passam; o inventário relata ausência de assets Unreal nativos. Registre os códigos de saída e a saída integral junto ao commit testado.

O preflight Android real deve continuar explicitamente bloqueado até os pré-requisitos existirem:

```bash
node scripts/build/mobile-cook-smoke.mjs --platform=Android_ASTC
node scripts/build/mobile-cook-smoke.mjs --platform=Android_ETC2
```

Um resultado `BLOCKED` por engine, SDK, mapa ou asset ausente é um bloqueio válido, não um teste passado. Não converta esse estado em sucesso.

## 2. Pré-requisitos para iniciar o E2E de gameplay

Prepare um host Linux x86_64 com Unreal Engine 5.8 licenciada e `UnrealEditor-Cmd`; Android Studio/SDK com API 35, Build Tools 35.0.1 e NDK 27.2.12479018 (r27c); JDK 21 completo; `adb`; e espaço para cook e símbolos. Confira as versões com `scripts/build/setup_android_ue58.sh --check` depois de exportar as variáveis do SDK. Use `source <(scripts/build/setup_android_ue58.sh --emit-env)` para montar o ambiente quando necessário.

A aceitação dos termos Android SDK deve ser feita por uma pessoa autorizada, após ler os [termos Android SDK](https://developer.android.com/studio/terms). Para instalar no host, use o modo explícito `scripts/build/setup_android_ue58.sh --install --accept-licenses` somente após essa aceitação. Não habilite essa opção em workflow de PR nem compartilhe o estado de licença entre jobs não confiáveis.

Antes de cookar, importe os modelos-fonte aprovados para o projeto Unreal, crie/importa o mapa do vertical slice e integre uma classe UMG de controles touch ao PlayerController. Confirme que o mapa está definido em `GameDefaultMap` e que o projeto contém `.umap` e `.uasset` reais. Revise suporte Android dos plugins habilitados. EAC mobile é stub sem SDK de proteção e não deve ser reportado como anti-cheat ativo.

Para o primeiro pacote, execute:

```bash
node scripts/build/mobile-cook-smoke.mjs --platform=Android_ASTC
node scripts/build/mobile-cook-smoke.mjs --platform=Android_ETC2
```

Registre o SHA do commit, plataforma de compressão, versão UE/SDK/NDK/JDK, logs completos e caminho/hash do pacote. ASTC e ETC2 são variantes de compatibilidade distintas. Não compare resultados se os artefatos vierem de commits diferentes.

## 3. Preparação do aparelho e evidências

Use ao menos um Android intermediário representativo do público-alvo, com modelo, SoC/GPU, RAM, versão do Android, resolução e espaço livre registrados. Faça uma rodada de referência em aparelho físico. Emulador é útil para instalação, inicialização e smoke de API; não substitui FPS, temperatura, bateria, latência de toque nem comportamento de GPU física.

Ative depuração USB por procedimento aprovado e confirme o dispositivo:

```bash
adb devices -l
adb shell getprop ro.product.model
adb shell getprop ro.build.version.release
adb shell getprop ro.build.version.sdk
```

Guarde em uma pasta por execução o SHA, APK e hash, variante ASTC/ETC2, dispositivo, configurações, data, vídeos/screen captures, logs, relatórios de rede e métricas. Remova tokens, dados de conta e informações pessoais dos logs antes de anexá-los à PR.

Instale a build de desenvolvimento assinada para teste. Substitua os valores pelos caminhos e identificador extraídos da build:

```bash
export APK="$PWD/path/to/KhaaosRun-Android-Development.apk"
export PACKAGE_ID="com.nexus.khaaosrun"
sha256sum "$APK"
adb install -r "$APK"
adb shell monkey -p "$PACKAGE_ID" 1
```

Se a instalação falhar, salve a saída de `adb install` e `adb logcat -d`; não prossiga para os critérios de jogo. Ao final de cada rodada, recolha diagnóstico:

```bash
mkdir -p artifacts/android-e2e
adb logcat -d -v threadtime > artifacts/android-e2e/logcat.txt
adb shell dumpsys meminfo "$PACKAGE_ID" > artifacts/android-e2e/meminfo.txt
adb shell dumpsys thermalservice > artifacts/android-e2e/thermalservice.txt
adb shell dumpsys battery > artifacts/android-e2e/battery.txt
adb shell dumpsys gfxinfo "$PACKAGE_ID" framestats > artifacts/android-e2e/gfxinfo-framestats.txt
adb bugreport artifacts/android-e2e/bugreport.zip
```

`dumpsys gfxinfo` é evidência auxiliar e pode não refletir corretamente a superfície de renderização Unreal. Para o gate gráfico, capture `stat unit`/`stat unitgraph`, Unreal Insights ou CSV Profiler no aparelho. Inclua frame time p50/p95/p99 por mundo, configuração gráfica e duração. O alvo do projeto é 60 FPS; use 16,67 ms como orçamento de frame. Informe quedas, stutter e shader hitch, não apenas a média.

## 4. Sequência end-to-end por build

Execute cada caso em ASTC e ETC2 quando o dispositivo suportar ambas. Anote `PASS`, `FAIL` ou `BLOCKED`, versão/commit e evidência associada. Um gate bloqueado por conteúdo ou integração ausente não conta como aprovado.

| Caso | Procedimento | Aprovação observável |
|---|---|---|
| Instalação e inicialização | Instalar APK limpo, iniciar, aguardar 60 s e encerrar/reabrir | Instala, abre sem crash, carrega o mapa e mantém o processo estável; logs sem crash/fatal |
| Permissões e ciclo de vida | Recusar permissões não essenciais; minimizar, bloquear tela por 60 s, retomar e alternar rede | Sem tela travada; input analógico volta ao estado neutro; ações mantidas são liberadas após perda de foco/suspensão |
| Movimento e câmera | Percorrer trecho fixo em cada mundo; mover joystick e câmera em direções opostas e nos limites | Eixos normalizados contínuos, sem inversão, salto persistente ou input preso |
| Multitoque e ações | Manter joystick enquanto dispara; pressionar dois botões, soltar um, cancelar gesto e fechar HUD | Movimento e ações coexistem; liberar um pointer não cancela o outro; nenhum botão fica ativo depois de release, foco perdido ou destruição do HUD |
| Tiro sob latência | Disparar e soltar repetidamente; repetir com atraso e perda controlados | Cadência validada no servidor; duplicatas não aumentam tiros; release/suspensão encerra o disparo. A lease documentada é 2 s e o heartbeat do cliente é 4 Hz |
| Sessão e persistência | Entrar, alterar loadout/progresso permitido, sair, reconectar e consultar outra réplica quando disponível | Identidade e estado autoritativos persistem; repetir a mesma operação não duplica recompensa/inventário; conflito de atualização tem resposta definida |
| Cinco mundos | Repetir fluxo de entrada, movimento, combate básico, transição e retorno em CIGKV, Barburhen, Priadus, Ckesalth e Arukheea | Cada mundo carrega e executa o mesmo roteiro; registrar separadamente erros de conteúdo, colisão, streaming e regressão visual |
| Rede 4G/5G | Fazer uma rodada em rede móvel estável; repetir com RTT/perda controlados por gateway de laboratório; desligar rede por 10 s e restaurar | UI mostra desconexão/retomada; nenhuma operação econômica é duplicada; sessão se recupera ou falha de modo explícito; registrar RTT, perda e tempo de reconexão |
| Soak e desempenho | Rodar 10 min por mundo com percurso/replay fixo; registrar métricas no início, 5 min e fim | Alvo 60 FPS; frame time reportado p50/p95/p99; sem crash, OOM ou degradação térmica severa. Qualquer desvio precisa ser ligado a log/trace e configuração |
| ASTC/ETC2 | Instalar cada variante em hardware compatível, limpar cache entre instalações e visitar materiais/efeitos representativos | Sem textura ausente, material rosa, artefato ou falha de carregamento; registrar tamanho do pacote e avisos de shader |

Para testes de perda/latência em aparelho físico, use um roteador/gateway controlado ou uma ferramenta de laboratório aprovada e registre a regra aplicada. Não dependa de `tc` dentro do Android nem de root no aparelho. Faça o cenário de interrupção usando controles de rede do sistema ou o gateway, não desative a proteção do servidor.

## 5. Resultado e critérios de bloqueio

Marque `PASS` somente se a build testada corresponder ao SHA registrado, o cenário tiver sido realmente executado e as evidências estiverem anexadas. Marque `FAIL` para crash, input preso, duplicação autoritativa, regressão reproduzível ou gate de desempenho violado. Marque `BLOCKED` quando faltar mapa/asset, build instalável, aparelho, integração touch, serviço de backend ou ferramenta de perfilagem.

Aprovação do E2E Android não libera por si só o gate de release UE5.8. O gate nativo continua exigindo build/cook/smoke no runner licenciado; o teste em aparelho continua exigindo APK gerado do mesmo commit. Emulador hosted pode automatizar smoke com APK existente, mas não é evidência de FPS em hardware intermediário nem substitui o cook Unreal.

## 6. Formato de registro para PR

```text
Commit SHA:
Variante (ASTC/ETC2):
UE / SDK / NDK / JDK:
Aparelho / Android / GPU / RAM:
Rede e perfil de latência/perda:
Mundo e caso:
Resultado (PASS/FAIL/BLOCKED):
FPS e frame time p50/p95/p99:
Memória / thermal status / bateria:
Crash, hitch ou divergências:
Links/caminhos das evidências:
Executante e data:
```

## Referências de CI Android

O [GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) oferece aceleração Android Emulator em Linux. A action [Android Emulator Runner](https://github.com/ReactiveCircus/android-emulator-runner) inicializa AVD e executa scripts de teste. Ela exige uma aplicação Android já construível/instalável; o projeto atual não fornece APK nem projeto Gradle Android. O workflow `android-mobile-engine-less.yml` valida apenas contratos estáticos/determinísticos e reporta o estado dos assets sem promover isso a cook ou teste emulador.
