# Benchmark WebGL independente do Khaaos Run.
# Sem /dev/dri usa Mesa llvmpipe/SwiftShader; com /dev/dri pode usar GPU do host.
FROM node:22-bookworm

ENV DEBIAN_FRONTEND=noninteractive \
    DISPLAY=:99 \
    LIBGL_ALWAYS_SOFTWARE=1 \
    MESA_GL_VERSION_OVERRIDE=4.5 \
    MESA_GLSL_VERSION_OVERRIDE=450 \
    CHROME_BIN=/usr/bin/chromium

RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    mesa-utils \
    libgl1-mesa-dri \
    libglx-mesa0 \
    mesa-vulkan-drivers \
    xvfb \
    python3 \
    python3-websocket \
    ca-certificates \
    curl \
    procps \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app/game-runtime
COPY package.json package-lock.json* ./
RUN npm ci
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
COPY server ./server
COPY benchmark ./benchmark

ENTRYPOINT ["python3", "benchmark/entrypoint.py"]
