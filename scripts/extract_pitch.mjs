#!/usr/bin/env node
/**
 * Reference Pitch Extraction Script (Zero-dependency Node.js DSP)
 *
 * Extracts the vocal F0 (fundamental frequency) contour from a reference WAV file,
 * filters to the human voice band, isolates the main voiced utterance, converts
 * frequency to semitones (MIDI-equivalent logarithmic scale), normalizes the mean
 * to 0, resamples to 64 evenly spaced points, and writes src/data/referencePitch.json.
 *
 * Usage:
 *   node scripts/extract_pitch.mjs <path/to/reference.wav> [--out src/data/referencePitch.json] [--start 1.1] [--end 4.4] [--inspect]
 *
 * Note: Only the extracted numeric curve is saved to JSON. Never commit raw audio files.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TARGET_POINTS = 64;
const MIN_VOICE_HZ = 95;
const MAX_VOICE_HZ = 720;
const YIN_THRESHOLD = 0.24;

// =========================================================
// 1. WAV PCM / Float Decoder
// =========================================================
function decodeWav(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`Not a valid RIFF/WAVE file: ${filePath}`);
  }

  let offset = 12;
  let audioFormat = 1;
  let channels = 1;
  let sampleRate = 44100;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset < buf.length - 8) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === 'fmt ') {
      audioFormat = buf.readUInt16LE(offset + 8);
      channels = buf.readUInt16LE(offset + 10);
      sampleRate = buf.readUInt32LE(offset + 12);
      bitsPerSample = buf.readUInt16LE(offset + 22);
    } else if (chunkId === 'data') {
      dataOffset = offset + 8;
      dataSize = chunkSize;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || dataSize === 0) {
    throw new Error('WAV file has no data chunk');
  }

  const bytesPerSample = bitsPerSample / 8;
  const frameStride = bytesPerSample * channels;
  const totalFrames = Math.floor(dataSize / frameStride);
  const mono = new Float32Array(totalFrames);

  for (let i = 0; i < totalFrames; i++) {
    let sum = 0;
    const base = dataOffset + i * frameStride;
    for (let ch = 0; ch < channels; ch++) {
      const pos = base + ch * bytesPerSample;
      let sample = 0;
      if (audioFormat === 3 && bitsPerSample === 32) {
        sample = buf.readFloatLE(pos);
      } else if (audioFormat === 1 && bitsPerSample === 16) {
        sample = buf.readInt16LE(pos) / 32768;
      } else if (audioFormat === 1 && bitsPerSample === 24) {
        const b0 = buf[pos];
        const b1 = buf[pos + 1];
        const b2 = buf[pos + 2];
        let val = b0 | (b1 << 8) | (b2 << 16);
        if (val & 0x800000) val |= ~0xffffff;
        sample = val / 8388608;
      } else if (audioFormat === 1 && bitsPerSample === 32) {
        sample = buf.readInt32LE(pos) / 2147483648;
      } else {
        throw new Error(`Unsupported WAV format=${audioFormat}, bits=${bitsPerSample}`);
      }
      sum += sample;
    }
    mono[i] = sum / channels;
  }

  return { samples: mono, sampleRate, channels, bitsPerSample, durationSec: totalFrames / sampleRate };
}

// =========================================================
// 2. Zero-Phase Biquad Bandpass Filter (Voice Band 90Hz - 1150Hz)
// =========================================================
function makeBiquadCoeffs(type, freq, sampleRate, q = Math.SQRT1_2) {
  const w0 = (2 * Math.PI * freq) / sampleRate;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * q);

  let b0, b1, b2, a0, a1, a2;
  if (type === 'highpass') {
    b0 = (1 + cosW0) / 2;
    b1 = -(1 + cosW0);
    b2 = (1 + cosW0) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else {
    // lowpass
    b0 = (1 - cosW0) / 2;
    b1 = 1 - cosW0;
    b2 = (1 - cosW0) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  }
  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: a1 / a0,
    a2: a2 / a0,
  };
}

function applyBiquadForward(input, c) {
  const out = new Float32Array(input.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

function filtfilt(input, coeffs) {
  const fwd = applyBiquadForward(input, coeffs);
  const rev = new Float32Array(fwd.length);
  for (let i = 0; i < fwd.length; i++) rev[i] = fwd[fwd.length - 1 - i];
  const bwd = applyBiquadForward(rev, coeffs);
  const out = new Float32Array(bwd.length);
  for (let i = 0; i < bwd.length; i++) out[i] = bwd[bwd.length - 1 - i];
  return out;
}

function bandpassVoice(samples, sampleRate) {
  const hp = makeBiquadCoeffs('highpass', 95, sampleRate, Math.SQRT1_2);
  const lp = makeBiquadCoeffs('lowpass', 1200, sampleRate, Math.SQRT1_2);
  const afterHp = filtfilt(samples, hp);
  return filtfilt(afterHp, lp);
}

// =========================================================
// 3. YIN Fundamental Frequency Estimator
// =========================================================
function detectPitchYin(frame, sampleRate, minHz = MIN_VOICE_HZ, maxHz = MAX_VOICE_HZ, threshold = YIN_THRESHOLD) {
  const halfLen = Math.floor(frame.length / 2);
  const minTau = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxTau = Math.min(halfLen - 1, Math.ceil(sampleRate / minHz));

  if (maxTau <= minTau) return { hz: null, cmnd: 1 };

  const diff = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < halfLen; i++) {
      const d = frame[i] - frame[i + tau];
      sum += d * d;
    }
    diff[tau] = sum;
  }

  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    runningSum += diff[tau];
    cmnd[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  let bestTau = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 <= maxTau && cmnd[tau + 1] < cmnd[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  if (bestTau < 0) {
    // Fallback: locate global minimum within range to report its aperiodicity
    let minVal = 1;
    let minIdx = -1;
    for (let tau = minTau; tau <= maxTau; tau++) {
      if (cmnd[tau] < minVal) {
        minVal = cmnd[tau];
        minIdx = tau;
      }
    }
    return { hz: null, cmnd: minVal, candidateHz: minIdx > 0 ? sampleRate / minIdx : null };
  }

  // Guard against scream/rasp period-doubling (subharmonic lock at tau = 2*T0 or 3*T0):
  // If half-period (or third-period) also has a strong local minimum in CMND, prefer the true vocal F0.
  let effectiveCmnd = cmnd[bestTau];
  for (const divisor of [2, 3]) {
    const approxSub = Math.round(bestTau / divisor);
    if (approxSub >= minTau + 1 && approxSub <= maxTau - 1) {
      let localBest = approxSub;
      for (let t = Math.max(minTau, approxSub - 3); t <= Math.min(maxTau, approxSub + 3); t++) {
        if (cmnd[t] < cmnd[localBest]) localBest = t;
      }
      if (cmnd[localBest] < 0.35) {
        bestTau = localBest;
        // Retain confidence from the verified periodic waveform
        effectiveCmnd = Math.min(effectiveCmnd, cmnd[localBest]);
        break;
      }
    }
  }

  // Parabolic interpolation around bestTau
  let refinedTau = bestTau;
  if (bestTau > minTau && bestTau < maxTau) {
    const s0 = cmnd[bestTau - 1];
    const s1 = cmnd[bestTau];
    const s2 = cmnd[bestTau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-9) {
      refinedTau = bestTau + (s2 - s0) / denom;
    }
  }

  return {
    hz: sampleRate / refinedTau,
    cmnd: effectiveCmnd,
  };
}

function hzToMidi(hz) {
  return 69 + 12 * Math.log2(hz / 440);
}

function median(arr) {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

// =========================================================
// 4. Utterance Segmentation, Octave Fixing, Smoothing & Resampling
// =========================================================
function extractPitchCurve(wavData, options = {}) {
  const { sampleRate } = wavData;
  const filtered = bandpassVoice(wavData.samples, sampleRate);

  const frameSize = 2048;
  const hopSize = Math.round(sampleRate * 0.01); // 10ms hop
  const frames = [];

  for (let start = 0; start + frameSize <= filtered.length; start += hopSize) {
    const frame = filtered.subarray(start, start + frameSize);
    let sq = 0;
    for (let i = 0; i < frame.length; i++) sq += frame[i] * frame[i];
    const rms = Math.sqrt(sq / frame.length);

    // High-frequency energy check from unfiltered signal (helps separate metallic bells/clicks)
    const rawFrame = wavData.samples.subarray(start, start + frameSize);
    let rawSq = 0;
    for (let i = 0; i < rawFrame.length; i++) rawSq += rawFrame[i] * rawFrame[i];
    const rawRms = Math.sqrt(rawSq / rawFrame.length);

    const yin = detectPitchYin(frame, sampleRate);
    const timeSec = (start + frameSize / 2) / sampleRate;
    frames.push({
      timeSec,
      rms,
      rawRms,
      hz: yin.hz,
      midi: yin.hz ? hzToMidi(yin.hz) : null,
      cmnd: yin.cmnd,
    });
  }

  const maxRms = Math.max(...frames.map((f) => f.rms), 1e-6);
  const rmsThreshold = maxRms * 0.14;

  // Mark voiced frames (above vocal energy threshold + good periodicity)
  for (const f of frames) {
    f.voiced = Boolean(f.hz !== null && f.rms >= rmsThreshold && f.cmnd <= YIN_THRESHOLD);
  }

  // Group contiguous voiced regions (allowing voiceless consonant clusters like "しく" up to 380ms)
  const maxGapFrames = 38;
  const regions = [];
  let curStart = -1;
  let curEnd = -1;
  let gapCount = 0;

  for (let i = 0; i < frames.length; i++) {
    const inUserRange =
      (options.startSec == null || frames[i].timeSec >= options.startSec) &&
      (options.endSec == null || frames[i].timeSec <= options.endSec);

    if (inUserRange && frames[i].voiced) {
      if (curStart < 0) curStart = i;
      curEnd = i;
      gapCount = 0;
    } else if (curStart >= 0) {
      gapCount++;
      if (gapCount > maxGapFrames) {
        regions.push({ start: curStart, end: curEnd });
        curStart = -1;
        curEnd = -1;
        gapCount = 0;
      }
    }
  }
  if (curStart >= 0) {
    regions.push({ start: curStart, end: curEnd });
  }

  if (regions.length === 0) {
    throw new Error('No voiced speech segment detected in audio file.');
  }

  // Pick the dominant speech region (longest weighted by voiced frame count & average energy)
  const scoredRegions = regions.map((r) => {
    const slice = frames.slice(r.start, r.end + 1);
    const voicedFrames = slice.filter((f) => f.voiced);
    const totalEnergy = voicedFrames.reduce((acc, f) => acc + f.rms, 0);
    return {
      ...r,
      durationSec: frames[r.end].timeSec - frames[r.start].timeSec,
      voicedCount: voicedFrames.length,
      score: voicedFrames.length * (0.4 + totalEnergy / Math.max(1, voicedFrames.length) / maxRms),
    };
  });

  scoredRegions.sort((a, b) => b.score - a.score);
  const bestRegion = scoredRegions[0];
  const utteranceFrames = frames.slice(bestRegion.start, bestRegion.end + 1);

  // Compute robust median MIDI of utterance for octave-jump guard
  const voicedMidis = utteranceFrames.filter((f) => f.voiced && f.midi !== null).map((f) => f.midi);
  const baseMedianMidi = median(voicedMidis);

  // Correct obvious subharmonic/octave jumps (+/- 12st) relative to utterance median
  const octaveCorrected = utteranceFrames.map((f) => {
    if (!f.voiced || f.midi === null) return null;
    let m = f.midi;
    while (m - baseMedianMidi > 8.0) m -= 12;
    while (m - baseMedianMidi < -8.0) m += 12;
    if (Math.abs(m - baseMedianMidi) > 9.0) return null;
    return m;
  });

  // Reject brief harmonic-confusion bursts (> 2.6 st away from surrounding 310ms local median,
  // preserving legitimate rapid pitch sweeps at the very start of the utterance)
  const despiked = octaveCorrected.map((val, idx) => {
    if (val === null) return null;
    if (idx < 14) return val; // preserve initial rising attack ("よ〜ろ")
    const neighbors = [];
    for (let k = Math.max(0, idx - 15); k <= Math.min(octaveCorrected.length - 1, idx + 15); k++) {
      if (octaveCorrected[k] !== null) neighbors.push(octaveCorrected[k]);
    }
    if (neighbors.length >= 6) {
      const localMed = median(neighbors);
      if (Math.abs(val - localMed) > 2.6) return null;
    }
    return val;
  });

  // 7-frame median filter on non-null samples to eliminate residual jitter
  const medianSmoothed = despiked.map((val, idx) => {
    if (val === null) return null;
    const windowVals = [];
    for (let k = Math.max(0, idx - 3); k <= Math.min(despiked.length - 1, idx + 3); k++) {
      if (despiked[k] !== null) windowVals.push(despiked[k]);
    }
    return windowVals.length >= 2 ? median(windowVals) : val;
  });

  // Linear interpolation across brief unvoiced consonants inside the utterance
  const interp = new Float64Array(medianSmoothed.length);
  const validIndices = [];
  for (let i = 0; i < medianSmoothed.length; i++) {
    if (medianSmoothed[i] !== null) validIndices.push(i);
  }
  if (validIndices.length < 5) {
    throw new Error('Too few valid voiced pitch frames in dominant utterance.');
  }

  // Trim leading/trailing unvoiced frames
  const firstValid = validIndices[0];
  const lastValid = validIndices[validIndices.length - 1];
  for (let i = firstValid; i <= lastValid; i++) {
    if (medianSmoothed[i] !== null) {
      interp[i] = medianSmoothed[i];
    } else {
      let prev = i - 1;
      while (prev >= firstValid && medianSmoothed[prev] === null) prev--;
      let next = i + 1;
      while (next <= lastValid && medianSmoothed[next] === null) next++;
      const t = (i - prev) / (next - prev);
      interp[i] = medianSmoothed[prev] * (1 - t) + medianSmoothed[next] * t;
    }
  }

  const trimmed = Array.from(interp.subarray(firstValid, lastValid + 1));

  // Two-pass Gaussian-like smoothing [0.25, 0.5, 0.25] for a clean melodic contour
  const smoothPass = (arr) =>
    arr.map((_, i) => {
      const a = arr[Math.max(0, i - 1)];
      const b = arr[i];
      const c = arr[Math.min(arr.length - 1, i + 1)];
      return 0.25 * a + 0.5 * b + 0.25 * c;
    });
  const smoothed = smoothPass(smoothPass(trimmed));

  // Resample to TARGET_POINTS (64) using linear interpolation
  const resampled = [];
  for (let i = 0; i < TARGET_POINTS; i++) {
    const pos = (i / (TARGET_POINTS - 1)) * (smoothed.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(smoothed.length - 1, lo + 1);
    const frac = pos - lo;
    resampled.push(smoothed[lo] * (1 - frac) + smoothed[hi] * frac);
  }

  // Mean-zero relative pitch curve (in semitones)
  const meanMidi = resampled.reduce((acc, v) => acc + v, 0) / resampled.length;
  const relativeSemitones = resampled.map((v) => Number((v - meanMidi).toFixed(3)));

  const segStartSec = utteranceFrames[firstValid].timeSec;
  const segEndSec = utteranceFrames[lastValid].timeSec;

  return {
    frames,
    scoredRegions,
    bestRegion,
    segmentStartSec: Number(segStartSec.toFixed(3)),
    segmentEndSec: Number(segEndSec.toFixed(3)),
    utteranceDurationSec: Number((segEndSec - segStartSec).toFixed(3)),
    meanMidi: Number(meanMidi.toFixed(2)),
    meanHz: Number((440 * Math.pow(2, (meanMidi - 69) / 12)).toFixed(1)),
    voicedFrameRatio: Number((voicedMidis.length / utteranceFrames.length).toFixed(3)),
    minSemitone: Number(Math.min(...relativeSemitones).toFixed(3)),
    maxSemitone: Number(Math.max(...relativeSemitones).toFixed(3)),
    curve: relativeSemitones,
  };
}

// =========================================================
// 5. CLI Entry Point
// =========================================================
function parseArgs(argv) {
  const args = { input: null, out: path.resolve(__dirname, '../src/data/referencePitch.json'), startSec: null, endSec: null, inspect: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') args.out = path.resolve(argv[++i]);
    else if (a === '--start') args.startSec = Number(argv[++i]);
    else if (a === '--end') args.endSec = Number(argv[++i]);
    else if (a === '--inspect') args.inspect = true;
    else if (!args.input) args.input = a;
  }
  return args;
}

function renderAsciiPlot(curve) {
  const min = Math.min(...curve);
  const max = Math.max(...curve);
  const rows = 11;
  const lines = [];
  for (let r = rows - 1; r >= 0; r--) {
    const threshold = min + ((max - min) * r) / (rows - 1);
    const label = threshold.toFixed(1).padStart(5, ' ');
    let rowStr = `${label} | `;
    for (let i = 0; i < curve.length; i++) {
      const nearestRow = Math.round(((curve[i] - min) / Math.max(1e-6, max - min)) * (rows - 1));
      if (nearestRow === r) rowStr += '*';
      else if (Math.abs(threshold) < (max - min) / (rows * 1.4)) rowStr += '-';
      else rowStr += ' ';
    }
    lines.push(rowStr);
  }
  return lines.join('\n');
}

const cli = parseArgs(process.argv.slice(2));
if (!cli.input) {
  console.error('Usage: node scripts/extract_pitch.mjs <input.wav> [--out src/data/referencePitch.json] [--start sec] [--end sec] [--inspect]');
  process.exit(1);
}

const wav = decodeWav(cli.input);
console.log(`Loaded WAV: ${wav.sampleRate}Hz, ${wav.channels}ch, ${wav.bitsPerSample}-bit, ${wav.durationSec.toFixed(3)}s`);

const result = extractPitchCurve(wav, { startSec: cli.startSec, endSec: cli.endSec });

if (cli.inspect) {
  console.log('\n--- Detected Voiced Regions ---');
  result.scoredRegions.forEach((r, idx) => {
    const s = result.frames[r.start].timeSec.toFixed(2);
    const e = result.frames[r.end].timeSec.toFixed(2);
    console.log(`  #${idx + 1}: ${s}s - ${e}s (dur=${r.durationSec.toFixed(2)}s, voicedFrames=${r.voicedCount}, score=${r.score.toFixed(1)})`);
  });

  console.log('\n--- Frame Timeline (every 50ms) ---');
  for (let i = 0; i < result.frames.length; i += 5) {
    const f = result.frames[i];
    const barLen = Math.min(20, Math.round((f.rms / Math.max(...result.frames.map((x) => x.rms))) * 20));
    const hzStr = f.hz ? `${f.hz.toFixed(1).padStart(6)}Hz` : '   ---  ';
    console.log(
      `${f.timeSec.toFixed(2)}s | rms=${f.rms.toFixed(3)} ${'#'.repeat(barLen).padEnd(20)} | ${hzStr} | cmnd=${f.cmnd.toFixed(2)} | ${f.voiced ? 'VOICED' : '      '}`
    );
  }
}

console.log('\n--- Extracted Reference Pitch Summary ---');
console.log(`Utterance window : ${result.segmentStartSec}s -> ${result.segmentEndSec}s (${result.utteranceDurationSec}s)`);
console.log(`Mean pitch       : ${result.meanHz} Hz (MIDI ${result.meanMidi})`);
console.log(`Voiced ratio     : ${(result.voicedFrameRatio * 100).toFixed(1)}%`);
console.log(`Semitone range   : ${result.minSemitone} .. +${result.maxSemitone} st`);
console.log('\nASCII Pitch Curve (64 points, relative semitones):');
console.log(renderAsciiPlot(result.curve));

const outputPayload = {
  version: 1,
  points: TARGET_POINTS,
  unit: 'semitones_relative_mean_zero',
  phrase: 'よろしくおねがいしまーす！',
  utteranceDurationSec: result.utteranceDurationSec,
  rangeSemitones: {
    min: result.minSemitone,
    max: result.maxSemitone,
  },
  curve: result.curve,
};

fs.mkdirSync(path.dirname(cli.out), { recursive: true });
fs.writeFileSync(cli.out, JSON.stringify(outputPayload, null, 2) + '\n', 'utf8');
console.log(`\nSaved numeric reference pitch data -> ${cli.out}`);
