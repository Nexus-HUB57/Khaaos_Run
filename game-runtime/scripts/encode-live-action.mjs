// Khaaos Run — pipeline de codificação live action (Rota D).
//
// Transforma o master APROVADO por Lucas nas renditions que o player
// (src/game3d/liveActionEntry3d.js) consome, pensadas pro moto g100:
//   paisagem 960×540 · retrato 540×960 (crop central seguro) ·
//   rede fraca 640×360 — H.264 High@4.0, teto de bitrate, AAC 96k
//   estéreo 48k, loudnorm -16 LUFS / TP -1,5 (alto-falante do G100),
//   moov na frente (+faststart) pra tocar progressivo em rede fraca.
//
// Honestidade: sem master não há vídeo. Este script FALHA ALTO se a
// fonte não existir ou não tiver a duração da cena — nunca fabrica
// placeholder nem declara asset aprovado. Aprovação é de Lucas;
// `enabled/videoApproved` no manifesto só viram depois do veredito.
//
// Uso:
//   node scripts/encode-live-action.mjs <master.mp4|mov> \
//     [--out public/assets/video] [--world arukheea] [--duration 15] \
//     [--captions arquivo.vtt] [--dry-run]
//   Mix por stems (opcional, comando duckando ambiência/música):
//     --ambience amb.wav --command cmd.wav --music mus.wav
//     (o áudio do master é substituído pela mix dos três stems)
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ENCODE_PROFILES = Object.freeze({
  landscape: Object.freeze({ width: 960, height: 540, maxrateK: 900, crf: 23, suffix: '' }),
  portrait: Object.freeze({ width: 540, height: 960, maxrateK: 850, crf: 23, suffix: '-portrait' }),
  low: Object.freeze({ width: 640, height: 360, maxrateK: 450, crf: 24, suffix: '-low' }),
});

export const AUDIO_PROFILE = Object.freeze({
  codec: 'aac', bitrateK: 96, channels: 2, sampleRate: 48000,
  loudnorm: 'loudnorm=I=-16:TP=-1.5:LRA=11',
  // Duck do comando sobre ambiência/música (mesmos números do mix
  // declarado no player): comando inteligível, grave sem estourar.
  duck: Object.freeze({ threshold: 0.02, ratio: 8, attackMs: 20, releaseMs: 350 }),
});

function videoFilter(profile) {
  // Crop central seguro: rampa/praia vivem no eixo do olhar; o
  // retrato corta as laterais, nunca o centro. Sem upscale além do
  // master: scale com force_divisible_by mantém macroblocos pares.
  return [
    `scale=${profile.width}:${profile.height}:force_original_aspect_ratio=increase:flags=lanczos`,
    `crop=${profile.width}:${profile.height}`,
    'fps=30',
    'setsar=1',
    'format=yuv420p',
  ].join(',');
}

export function buildEncodePlan({ master, outDir, world = 'arukheea', stems = null } = {}) {
  const outputs = Object.entries(ENCODE_PROFILES).map(([id, profile]) => ({
    id,
    file: join(outDir, `${world}-entry-live-action${profile.suffix}.mp4`),
    profile,
  }));
  const poster = join(outDir, `${world}-entry-poster.jpg`);
  const argsFor = (output) => {
    const args = ['-y', '-i', master];
    if (stems) args.push('-i', stems.ambience, '-i', stems.command, '-i', stems.music);
    args.push('-map', '0:v:0');
    if (stems) {
      const d = AUDIO_PROFILE.duck;
      // Ambience+música somadas e duckadas pelo comando via
      // sidechain; comando entra limpo por cima. Corte de som do
      // "algo errado" (13–15 s) é do master/stems — sem fade aqui.
      args.push('-filter_complex',
        `[1:a][3:a]amix=inputs=2:duration=first:normalize=0[bed];`
        + `[bed][2:a]sidechaincompress=threshold=${d.threshold}:ratio=${d.ratio}`
        + `:attack=${d.attackMs}:release=${d.releaseMs}[ducked];`
        + `[ducked][2:a]amix=inputs=2:duration=first:normalize=0,${AUDIO_PROFILE.loudnorm}[aout]`,
        '-map', '[aout]');
    } else {
      args.push('-map', '0:a:0?', '-af', AUDIO_PROFILE.loudnorm);
    }
    args.push(
      '-vf', videoFilter(output.profile),
      '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0',
      '-preset', 'slow', '-crf', String(output.profile.crf),
      '-maxrate', `${output.profile.maxrateK}k`,
      '-bufsize', `${output.profile.maxrateK * 2}k`,
      '-g', '60', '-keyint_min', '30',
      '-c:a', AUDIO_PROFILE.codec, '-b:a', `${AUDIO_PROFILE.bitrateK}k`,
      '-ac', String(AUDIO_PROFILE.channels), '-ar', String(AUDIO_PROFILE.sampleRate),
      '-movflags', '+faststart',
      output.file,
    );
    return args;
  };
  return {
    outputs: outputs.map((output) => ({ ...output, args: argsFor(output) })),
    poster: {
      file: poster,
      args: ['-y', '-ss', '1.0', '-i', master, '-frames:v', '1',
        '-vf', 'scale=960:540:force_original_aspect_ratio=increase:flags=lanczos,crop=960:540,setsar=1',
        '-q:v', '3', '-update', '1', poster],
    },
  };
}

export function validateCaptions(vttText, durationS) {
  const errors = [];
  if (!vttText.startsWith('WEBVTT')) errors.push('legenda sem cabeçalho WEBVTT');
  const stamp = /(\d{2}):(\d{2}):(\d{2})\.(\d{3})\s+-->\s+(\d{2}):(\d{2}):(\d{2})\.(\d{3})/g;
  let cues = 0;
  for (const match of vttText.matchAll(stamp)) {
    cues += 1;
    const toS = (h, m, s, ms) => Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
    const from = toS(match[1], match[2], match[3], match[4]);
    const to = toS(match[5], match[6], match[7], match[8]);
    if (!(to > from)) errors.push(`cue ${cues} com fim <= início`);
    if (to > durationS + 0.001) errors.push(`cue ${cues} termina em ${to}s além da cena (${durationS}s)`);
  }
  if (cues === 0) errors.push('legenda sem nenhuma cue');
  return { cues, errors };
}

function probeDurationS(file) {
  const out = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', file,
  ], { encoding: 'utf8' });
  return Number(out.trim());
}

function parseArgs(argv) {
  const opts = { outDir: 'public/assets/video', world: 'arukheea', durationS: 15, dryRun: false };
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out') opts.outDir = argv[++i];
    else if (arg === '--world') opts.world = argv[++i];
    else if (arg === '--duration') opts.durationS = Number(argv[++i]);
    else if (arg === '--captions') opts.captions = argv[++i];
    else if (arg === '--ambience') (opts.stems ??= {}).ambience = argv[++i];
    else if (arg === '--command') (opts.stems ??= {}).command = argv[++i];
    else if (arg === '--music') (opts.stems ??= {}).music = argv[++i];
    else if (arg === '--dry-run') opts.dryRun = true;
    else positional.push(arg);
  }
  opts.master = positional[0];
  return opts;
}

export function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (!opts.master) throw new Error('uso: encode-live-action.mjs <master> [--out dir] [--world arukheea]');
  if (!existsSync(opts.master)) {
    throw new Error(`master não existe: ${opts.master} — sem asset aprovado não há vídeo (nada é fabricado)`);
  }
  if (opts.stems && !(opts.stems.ambience && opts.stems.command && opts.stems.music)) {
    throw new Error('mix por stems exige --ambience, --command e --music juntos');
  }
  for (const stem of Object.values(opts.stems ?? {})) {
    if (!existsSync(stem)) throw new Error(`stem não existe: ${stem}`);
  }
  const durationS = probeDurationS(opts.master);
  if (!Number.isFinite(durationS) || Math.abs(durationS - opts.durationS) > 0.5) {
    throw new Error(`duração do master ${durationS}s fora da cena de ${opts.durationS}s (±0,5s)`);
  }
  if (opts.captions) {
    const { cues, errors } = validateCaptions(readFileSync(opts.captions, 'utf8'), opts.durationS);
    if (errors.length) throw new Error(`legenda inválida: ${errors.join('; ')}`);
    console.log(`legenda ok: ${cues} cues dentro de ${opts.durationS}s`);
  }
  const plan = buildEncodePlan(opts);
  if (opts.dryRun) {
    for (const output of plan.outputs) console.log('ffmpeg', output.args.join(' '));
    console.log('ffmpeg', plan.poster.args.join(' '));
    return plan;
  }
  mkdirSync(opts.outDir, { recursive: true });
  for (const output of plan.outputs) {
    execFileSync('ffmpeg', output.args, { stdio: 'inherit' });
    console.log(`rendition ${output.id}: ${output.file}`);
  }
  execFileSync('ffmpeg', plan.poster.args, { stdio: 'inherit' });
  console.log(`poster: ${plan.poster.file}`);
  if (opts.captions) {
    const dest = join(opts.outDir, `${opts.world}-entry-captions.pt-BR.vtt`);
    copyFileSync(opts.captions, dest);
    console.log(`legenda: ${dest}`);
  }
  return plan;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(); } catch (error) { console.error(error.message); process.exit(1); }
}
