#!/usr/bin/env python3
"""Benchmark independente do runtime Three.js em WebGL software ou GPU opcional."""
import json
import os
import signal
import subprocess
import sys
import time
import urllib.request
import atexit

import websocket

ROOT = os.getenv("BENCHMARK_ROOT", "/app/game-runtime")
PORT = int(os.getenv("PORT", "4173"))
CDP_PORT = int(os.getenv("CDP_PORT", "9333"))
SECONDS = float(os.getenv("BENCHMARK_SECONDS", "10"))
QUALITY = os.getenv("QUALITY", "low")
SCENARIO = os.getenv("SCENARIO", "CIGKV")
URL = os.getenv("BENCHMARK_URL", f"http://127.0.0.1:{PORT}/?scenario={SCENARIO}&q={QUALITY}&perf=1")
OUTPUT = os.getenv("BENCHMARK_OUTPUT", "")
children = []


def start(command, env=None):
    process = subprocess.Popen(command, cwd=ROOT, env=env or os.environ.copy(), stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
    children.append(process)
    return process


def wait_http(url, timeout=30):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1) as response:
                if response.status < 500:
                    return
        except Exception:
            time.sleep(.25)
    raise RuntimeError(f"serviço não respondeu: {url}")


def cdp_call(ws, seq, method, params=None):
    ws.send(json.dumps({"id": seq, "method": method, "params": params or {}}))
    while True:
        message = json.loads(ws.recv())
        if message.get("id") == seq:
            return message


def evaluate(ws, expression):
    result = cdp_call(ws, 3, "Runtime.evaluate", {
        "expression": expression,
        "awaitPromise": True,
        "returnByValue": True,
    })
    remote = result.get("result", {}).get("result", {})
    if remote.get("subtype") == "error" or "exceptionDetails" in result.get("result", {}):
        raise RuntimeError(json.dumps(result, ensure_ascii=False))
    return remote.get("value", remote)


def cleanup():
    for process in reversed(children):
        if process.poll() is None:
            process.terminate()
    for process in reversed(children):
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()


def write_report(report):
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if OUTPUT:
        with open(OUTPUT, "w", encoding="utf-8") as handle:
            json.dump(report, handle, ensure_ascii=False, indent=2)


atexit.register(cleanup)


def stop_all(*_args):
    cleanup()
    raise SystemExit(0)


signal.signal(signal.SIGTERM, stop_all)
signal.signal(signal.SIGINT, stop_all)

xvfb = start(["Xvfb", os.getenv("DISPLAY", ":99"), "-screen", "0", "1280x720x24", "-ac", "-nolisten", "tcp"])
time.sleep(.5)
vite = start(["npm", "run", "dev", "--", "--host", "127.0.0.1", "--port", str(PORT)])
wait_http(f"http://127.0.0.1:{PORT}/")

use_host_gpu = os.getenv("USE_HOST_GPU", "0") == "1"
chrome_args = [
    os.getenv("CHROME_BIN", "/usr/bin/chromium"),
    "--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu-sandbox",
    "--remote-debugging-address=127.0.0.1", f"--remote-debugging-port={CDP_PORT}",
    "--user-data-dir=/tmp/khaaos-chromium-profile", "--window-size=1280,720",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
    "--ignore-gpu-blocklist", URL,
]
if not use_host_gpu:
    chrome_args[8:8] = ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]
chrome = start(chrome_args, {**os.environ, "DISPLAY": os.getenv("DISPLAY", ":99")})
wait_http(f"http://127.0.0.1:{CDP_PORT}/json/version")
deadline = time.time() + 20
page = None
while time.time() < deadline:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{CDP_PORT}/json", timeout=1) as response:
            page = next((item for item in json.load(response) if item.get("type") == "page"), None)
        if page:
            break
    except Exception:
        pass
    if chrome.poll() is not None:
        raise RuntimeError(f"Chromium encerrou antes de criar uma página (exit={chrome.returncode})")
    time.sleep(.25)
if not page:
    raise RuntimeError("Chromium não criou uma página DevTools dentro do timeout")

ws = websocket.create_connection(page["webSocketDebuggerUrl"], timeout=max(30, int(SECONDS) + 30))
cdp_call(ws, 1, "Runtime.enable")
cdp_call(ws, 2, "Page.enable")
expression = f'''(async()=>{{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const started=performance.now();
  while(!window.__kr?.renderer||!window.__kr?.scene){{
    if(performance.now()-started>20000){{
      const c=document.createElement('canvas'), gl=c.getContext('webgl2')||c.getContext('webgl');
      return {{error:'runtime não inicializou', body:document.body?.innerText?.slice(0,500), webgl:!!gl}};
    }}
    await sleep(100);
  }}
  const k=window.__kr, gl=k.renderer.getContext(), dbg=gl.getExtension('WEBGL_debug_renderer_info');
  const windows=[], begin=performance.now();
  await new Promise(resolve=>{{let last=begin, frames=0;function tick(now){{frames++;if(now-last>=1000){{windows.push({{elapsedMs:Number((now-begin).toFixed(1)),fps:Number((frames/((now-begin)/1000)).toFixed(2)),phase:k.framePhases.snapshot(),render:{{calls:k.renderer.info.render.calls,triangles:k.renderer.info.render.triangles}}}});last=now;}}if(now-begin<{SECONDS*1000})requestAnimationFrame(tick);else resolve();}}requestAnimationFrame(tick);}});
  return {{schemaVersion:1,scenario:'{SCENARIO}',quality:'{QUALITY}',seconds:{SECONDS},webgl:{{version:gl.getParameter(gl.VERSION),renderer:gl.getParameter(gl.RENDERER),vendor:gl.getParameter(gl.VENDOR),unmaskedRenderer:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):null,unmaskedVendor:dbg?gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL):null,contextLost:gl.isContextLost()}},memory:{{geometries:k.renderer.info.memory.geometries,textures:k.renderer.info.memory.textures}},windows,finalPhase:k.framePhases.snapshot(),finalRender:{{calls:k.renderer.info.render.calls,triangles:k.renderer.info.render.triangles}}}};
}})()'''
try:
    report = evaluate(ws, expression)
except Exception as error:
    report = {
        "schemaVersion": 1,
        "scenario": SCENARIO,
        "quality": QUALITY,
        "seconds": SECONDS,
        "valid": False,
        "error": type(error).__name__,
        "message": str(error),
        "diagnostic": "O renderer Three.js não respondeu à avaliação CDP dentro do timeout; nenhum FPS válido foi produzido.",
    }
    write_report(report)
    ws.close()
    cleanup()
    raise SystemExit(2)
else:
    report["valid"] = True
    write_report(report)
    ws.close()
    cleanup()
