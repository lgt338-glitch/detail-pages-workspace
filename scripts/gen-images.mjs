#!/usr/bin/env node
/**
 * gen-images.mjs
 *
 * products/<slug>/assets/prompts/*.txt 를 읽어
 * Gemini (사진) / Claude (SVG·일러스트) API 를 호출해
 * products/<slug>/assets/generated/*.webp 로 저장한다.
 *
 * 프롬프트 파일 포맷:
 *   1줄: 모델 선택 토큰 → #gemini  또는  #claude
 *   2줄: 사이즈              → @1920x1080
 *   3줄~: 프롬프트 본문
 *
 * 환경 변수:
 *   GEMINI_API_KEY    (사진용)
 *   ANTHROPIC_API_KEY (SVG·일러스트용)
 *
 * 사용:
 *   node scripts/gen-images.mjs --product aurelia
 *   node scripts/gen-images.mjs --all
 *   node scripts/gen-images.mjs --product aurelia --force
 *
 * 캐시:
 *   동일 프롬프트 해시가 manifest.json 에 이미 있으면 스킵.
 *
 * 폴백:
 *   API 키가 없거나 호출이 실패하면 SVG placeholder 를 생성하고
 *   전체 빌드는 막지 않는다.
 */

import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const PRODUCTS_DIR = path.join(ROOT, "products");

const PHOTO_TAIL = `\n\nStudio quality, professional product photography, clean composition, soft natural lighting from upper left, shallow depth of field, ultra-detailed, 8k, color graded with warm highlights + cool shadows, no text, no logo, no watermark.`;
const ILLU_TAIL = `\n\nFlat vector style, modern UI illustration, 2-color brand palette (primary + lighter tint), generous whitespace, no text, centered composition.`;

// ---------- CLI ----------
const argv = process.argv.slice(2);
const flagAll = argv.includes("--all");
const flagForce = argv.includes("--force");
const productArgIndex = argv.indexOf("--product");
const productArg = productArgIndex >= 0 ? argv[productArgIndex + 1] : null;

if (!flagAll && !productArg) {
  console.error("Usage: node scripts/gen-images.mjs --product <slug> | --all [--force]");
  process.exit(1);
}

// ---------- main ----------
const products = flagAll
  ? (await fs.readdir(PRODUCTS_DIR, { withFileTypes: true }))
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
  : [productArg];

let totalOk = 0;
let totalSkip = 0;
let totalFail = 0;

for (const slug of products) {
  const promptsDir = path.join(PRODUCTS_DIR, slug, "assets", "prompts");
  const outDir = path.join(PRODUCTS_DIR, slug, "assets", "generated");
  const manifestPath = path.join(outDir, "manifest.json");

  try {
    await fs.access(promptsDir);
  } catch {
    console.warn(`[${slug}] prompts dir 없음 — 스킵`);
    continue;
  }
  await fs.mkdir(outDir, { recursive: true });

  const manifest = await readJsonSafe(manifestPath, {});
  const files = (await fs.readdir(promptsDir)).filter((f) => f.endsWith(".txt"));

  for (const file of files) {
    const base = file.replace(/\.txt$/, "");
    const raw = await fs.readFile(path.join(promptsDir, file), "utf8");
    const parsed = parsePromptFile(raw);
    if (!parsed) {
      console.warn(`[${slug}/${file}] 헤더 파싱 실패 — 스킵`);
      totalFail++;
      continue;
    }
    const { model, width, height, prompt } = parsed;
    const hash = sha1(`${model}|${width}x${height}|${prompt}`);
    const outBaseWebp = path.join(outDir, `${base}.webp`);
    const outBaseSvg = path.join(outDir, `${base}.placeholder.svg`);

    const cached = manifest[base];
    const existsWebp = await exists(outBaseWebp);
    if (!flagForce && cached?.hash === hash && existsWebp) {
      totalSkip++;
      continue;
    }

    try {
      const result = await dispatch({ model, prompt, width, height });
      if (result.kind === "image") {
        await fs.writeFile(outBaseWebp, result.buffer);
        // .placeholder.svg 가 있다면 정리
        await fs.rm(outBaseSvg, { force: true });
        manifest[base] = { hash, model, width, height, kind: "image", at: new Date().toISOString() };
        console.log(`[${slug}/${file}] ✓ ${model} → ${base}.webp`);
        totalOk++;
      } else if (result.kind === "svg") {
        const svgOut = path.join(outDir, `${base}.svg`);
        await fs.writeFile(svgOut, result.text, "utf8");
        manifest[base] = { hash, model, width, height, kind: "svg", at: new Date().toISOString() };
        console.log(`[${slug}/${file}] ✓ ${model} → ${base}.svg`);
        totalOk++;
      }
    } catch (err) {
      console.warn(`[${slug}/${file}] ✗ ${err?.message ?? err} — placeholder 생성`);
      const placeholder = makePlaceholderSvg({ width, height, label: base, model });
      await fs.writeFile(outBaseSvg, placeholder, "utf8");
      manifest[base] = { hash, model, width, height, kind: "placeholder", at: new Date().toISOString() };
      totalFail++;
    }
  }

  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
}

console.log(`\nDone. ok=${totalOk} skip=${totalSkip} fail=${totalFail}`);

// ============================================================
// dispatch
// ============================================================
async function dispatch({ model, prompt, width, height }) {
  if (model === "#gemini") {
    const tail = isUiPrompt(prompt) ? ILLU_TAIL : PHOTO_TAIL;
    return await callGemini({ prompt: prompt + tail, width, height });
  }
  if (model === "#claude") {
    return await callClaude({ prompt: prompt + ILLU_TAIL, width, height });
  }
  throw new Error(`알 수 없는 모델 토큰: ${model}`);
}

function isUiPrompt(p) {
  return /\b(ui|ux|illustration|icon|vector|flat)\b/i.test(p);
}

// ============================================================
// Gemini — 2.5 Flash Image (nano-banana)
// ============================================================
async function callGemini({ prompt, width, height }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY 미설정");

  // 동적 import — 키가 없을 때 의존성 없이도 동작
  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({ apiKey: key });

  const resp = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: [{ role: "user", parts: [{ text: `${prompt}\n\nTarget aspect: ${width}x${height}.` }] }],
  });

  // 응답에서 첫 이미지 파트를 꺼낸다
  const parts = resp?.candidates?.[0]?.content?.parts ?? [];
  const imgPart = parts.find((p) => p.inlineData?.data && p.inlineData?.mimeType?.startsWith("image/"));
  if (!imgPart) throw new Error("Gemini 응답에 이미지 없음");

  const raw = Buffer.from(imgPart.inlineData.data, "base64");

  // sharp 로 리사이즈 + WebP 변환
  const sharp = (await import("sharp")).default;
  const webp = await sharp(raw).resize(width, height, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
  return { kind: "image", buffer: webp };
}

// ============================================================
// Claude — SVG / 일러스트 코드 생성
// ============================================================
async function callClaude({ prompt, width, height }) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY 미설정");

  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey: key });

  const sys = `You are an SVG illustration designer. Output ONLY a single self-contained <svg> document with viewBox="0 0 ${width} ${height}". No markdown, no commentary, no <html>. Use flat vector style.`;

  const msg = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4000,
    system: sys,
    messages: [{ role: "user", content: prompt }],
  });

  const text = msg.content.map((c) => (c.type === "text" ? c.text : "")).join("").trim();
  const svgMatch = text.match(/<svg[\s\S]*<\/svg>/i);
  if (!svgMatch) throw new Error("Claude 응답에 <svg> 없음");
  return { kind: "svg", text: svgMatch[0] };
}

// ============================================================
// utils
// ============================================================
function parsePromptFile(raw) {
  const lines = raw.split(/\r?\n/);
  if (lines.length < 3) return null;
  const model = lines[0].trim();
  const sizeMatch = lines[1].trim().match(/^@(\d+)x(\d+)$/);
  if (!sizeMatch) return null;
  return {
    model,
    width: parseInt(sizeMatch[1], 10),
    height: parseInt(sizeMatch[2], 10),
    prompt: lines.slice(2).join("\n").trim(),
  };
}

function sha1(s) {
  return crypto.createHash("sha1").update(s).digest("hex");
}

async function readJsonSafe(p, fallback) {
  try {
    return JSON.parse(await fs.readFile(p, "utf8"));
  } catch {
    return fallback;
  }
}

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

function makePlaceholderSvg({ width, height, label, model }) {
  const w = width || 1200;
  const h = height || 800;
  const tone = model === "#claude" ? "#eef2ff" : "#fdf2f8";
  const accent = model === "#claude" ? "#6366f1" : "#ec4899";
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label} placeholder">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${tone}"/>
      <stop offset="100%" stop-color="#ffffff"/>
    </linearGradient>
    <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.2" fill="${accent}" opacity="0.18"/>
    </pattern>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <rect width="100%" height="100%" fill="url(#dots)"/>
  <g transform="translate(${w / 2}, ${h / 2})" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Pretendard', sans-serif">
    <circle r="64" fill="white" stroke="${accent}" stroke-width="2"/>
    <text y="8" font-size="28" font-weight="700" fill="${accent}">${label}</text>
    <text y="80" font-size="16" fill="#64748b">${w} × ${h} · ${model} placeholder</text>
    <text y="110" font-size="13" fill="#94a3b8">run: node scripts/gen-images.mjs --product &lt;slug&gt;</text>
  </g>
</svg>`;
}
