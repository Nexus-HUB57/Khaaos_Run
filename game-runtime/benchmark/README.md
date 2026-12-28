# Benchmark FPS WebGL containerizado

Este benchmark executa o runtime Three.js em uma unidade independente do servidor de aplicação. O contêiner sobe Vite, Xvfb, Chromium e coleta `requestAnimationFrame`, `FramePhaseMonitor`, renderer WebGL e contadores `renderer.info` via Chrome DevTools Protocol.

## Modo padrão: sem GPU física

O caminho padrão usa Mesa/llvmpipe no sistema gráfico e SwiftShader no Chromium. Ele não depende de `/dev/dri`, GPU física, runner UE5.8 ou navegador gerenciado.

```bash
cd game-runtime
docker compose -f docker-compose.fps.yml build
docker compose -f docker-compose.fps.yml run --rm fps-benchmark
cat benchmark-results/fps-CIGKV-low.json
```

Parâmetros independentes podem ser alterados por ambiente:

```bash
BENCHMARK_SECONDS=20 QUALITY=medium SCENARIO=Barburhen \
  docker compose -f docker-compose.fps.yml run --rm fps-benchmark
```

O relatório contém o renderer identificado, janelas de FPS, média de fases, p95, draw calls e memória estrutural. O FPS medido nesse modo é FPS de renderização por software e deve ser comparado apenas com outra execução do mesmo contêiner, imagem, resolução e carga.

## Modo opcional: GPU do host

Quando um host autorizado possui `/dev/dri`, o mesmo runner pode usar renderização do host. O benchmark registra o renderer real; não se deve comparar diretamente esse resultado com SwiftShader.

```bash
docker run --rm --device=/dev/dri:/dev/dri \
  -e USE_HOST_GPU=1 -e LIBGL_ALWAYS_SOFTWARE=0 \
  -e BENCHMARK_SECONDS=20 \
  khaaos-run-fps
```

O `Dockerfile` não incorpora a GPU no contêiner nem inventa aceleração: o dispositivo precisa ser explicitamente passado pelo host.

## Independência e reprodução

Cada execução é autocontida e emite JSON. Para comparar duas versões do runtime, construa duas imagens a partir de commits distintos e execute ambas com os mesmos `SCENARIO`, `QUALITY`, `BENCHMARK_SECONDS`, tamanho de janela e flags do renderer. O relatório não usa `renderer.info` como FPS de GPU; essa estrutura é registrada apenas como diagnóstico.

O benchmark é adequado para medir tendência de CPU, software WebGL e regressões do loop. Ele não substitui uma validação de GPU física.
