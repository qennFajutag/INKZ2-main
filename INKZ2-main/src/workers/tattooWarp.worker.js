/**
 * tattooWarp.worker.js
 * Runs all heavy pixel-processing off the main thread so the UI never freezes.
 * Handles: buildSkinMask, warpTattooBySkinGradients, extractTattooInk,
 *          softEdgePass, normalizeWarpedTattoo
 */

const WARP_STRENGTH = 0.035
const DEFAULT_THRESHOLD = 150
const INK_COLOR = { r: 15, g: 12, b: 10 }

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function getLuminance(r, g, b) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

function rgbToHsl(r, g, b) {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const delta = max - min
  const lightness = (max + min) / 2
  if (delta === 0) return { hue: 0, saturation: 0, lightness: lightness * 100 }
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  let hue
  if (max === rn) hue = (gn - bn) / delta + (gn < bn ? 6 : 0)
  else if (max === gn) hue = (bn - rn) / delta + 2
  else hue = (rn - gn) / delta + 4
  return { hue: hue * 60, saturation: saturation * 100, lightness: lightness * 100 }
}

function isSkinPixel(r, g, b) {
  const { hue, saturation, lightness } = rgbToHsl(r, g, b)
  return hue >= 5 && hue <= 30 && saturation > 15 && lightness >= 20 && lightness <= 80
}

function buildSkinMask(data, width, height) {
  const mask = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4
      mask[y * width + x] = isSkinPixel(data[idx], data[idx + 1], data[idx + 2]) ? 1 : 0
    }
  }
  return mask
}

function sampleChannel(data, width, height, x, y, channel) {
  const sx = clamp(Math.round(x), 0, width - 1)
  const sy = clamp(Math.round(y), 0, height - 1)
  return data[(sy * width + sx) * 4 + channel]
}

function sampleLuminance(data, width, height, x, y) {
  return getLuminance(
    sampleChannel(data, width, height, x, y, 0),
    sampleChannel(data, width, height, x, y, 1),
    sampleChannel(data, width, height, x, y, 2)
  )
}

function sampleAverageLuminance(data, width, height, x, y, radius) {
  let total = 0
  let count = 0
  for (let oy = -radius; oy <= radius; oy++) {
    for (let ox = -radius; ox <= radius; ox++) {
      total += sampleLuminance(data, width, height, x + ox, y + oy)
      count++
    }
  }
  return count ? total / count : 0
}

function sampleNearest(data, width, height, x, y) {
  const sx = clamp(Math.round(x), 0, width - 1)
  const sy = clamp(Math.round(y), 0, height - 1)
  const i = (sy * width + sx) * 4
  return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] }
}

function sampleBilinear(data, width, height, x, y) {
  const x0 = clamp(Math.floor(x), 0, width - 1)
  const y0 = clamp(Math.floor(y), 0, height - 1)
  const x1 = clamp(x0 + 1, 0, width - 1)
  const y1 = clamp(y0 + 1, 0, height - 1)
  const tx = clamp(x - x0, 0, 1)
  const ty = clamp(y - y0, 0, 1)
  const s = (sx, sy, c) => data[(sy * width + sx) * 4 + c]
  const lerp = (c) => {
    const top = s(x0, y0, c) * (1 - tx) + s(x1, y0, c) * tx
    const bot = s(x0, y1, c) * (1 - tx) + s(x1, y1, c) * tx
    return top * (1 - ty) + bot * ty
  }
  return { r: lerp(0), g: lerp(1), b: lerp(2), a: lerp(3) }
}

function sampleAdaptive(data, width, height, x, y, crisp) {
  const nearest = sampleNearest(data, width, height, x, y)
  if (crisp || nearest.a > 180) return nearest
  return sampleBilinear(data, width, height, x, y)
}

function interpolateQuad(quad, u, v) {
  if (!quad) return null
  const topX = quad.tl.x + (quad.tr.x - quad.tl.x) * u
  const topY = quad.tl.y + (quad.tr.y - quad.tl.y) * u
  const botX = quad.bl.x + (quad.br.x - quad.bl.x) * u
  const botY = quad.bl.y + (quad.br.y - quad.bl.y) * u
  return { x: topX + (botX - topX) * v, y: topY + (botY - topY) * v }
}

function warpTattooBySkinGradients({
  sourceData, sourceWidth, sourceHeight,
  skinData, skinWidth, skinHeight,
  skinMask, placement, warpStrength, crisp,
}) {
  const output = new Uint8ClampedArray(sourceWidth * sourceHeight * 4)

  for (let v = 0; v < sourceHeight; v++) {
    const vNorm = sourceHeight > 1 ? v / (sourceHeight - 1) : 0.5
    for (let u = 0; u < sourceWidth; u++) {
      const uNorm = sourceWidth > 1 ? u / (sourceWidth - 1) : 0.5

      const mapped = interpolateQuad(placement?.quad, uNorm, vNorm) || {
        x: (placement?.x || 0) + uNorm * Math.max(1, (placement?.width || 1) - 1),
        y: (placement?.y || 0) + vNorm * Math.max(1, (placement?.height || 1) - 1),
      }

      const sx = mapped.x
      const sy = mapped.y
      const gx = sampleAverageLuminance(skinData, skinWidth, skinHeight, sx + 2, sy, 1)
              - sampleAverageLuminance(skinData, skinWidth, skinHeight, sx - 2, sy, 1)
      const gy = sampleAverageLuminance(skinData, skinWidth, skinHeight, sx, sy + 2, 1)
              - sampleAverageLuminance(skinData, skinWidth, skinHeight, sx, sy - 2, 1)

      const edgeWeight = Math.abs(uNorm * 2 - 1)
      const curvatureWeight = 0.42 + edgeWeight * 0.58
      const dx = gx * sourceWidth * warpStrength * curvatureWeight * 0.42
      const dy = gy * sourceHeight * warpStrength * 0.28

      const sample = sampleAdaptive(sourceData, sourceWidth, sourceHeight, u + dx, v + dy, crisp)

      const bodyX = clamp(Math.round(sx), 0, skinWidth - 1)
      const bodyY = clamp(Math.round(sy), 0, skinHeight - 1)
      const onSkin = skinMask[bodyY * skinWidth + bodyX] === 1

      const idx = (v * sourceWidth + u) * 4
      output[idx] = sample.r
      output[idx + 1] = sample.g
      output[idx + 2] = sample.b
      output[idx + 3] = onSkin ? sample.a : 0
    }
  }
  return output
}

function extractTattooInk(data, threshold) {
  const out = new Uint8ClampedArray(data)
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i], g = out[i + 1], b = out[i + 2], a = out[i + 3]
    if (a < 10) continue
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b
    const whiteness = (r + g + b) / 3
    const saturation = Math.max(r, g, b) - Math.min(r, g, b)
    if (whiteness > 242 && saturation < 18) { out[i + 3] = 0; continue }
    const softness = 42
    const rampStart = threshold - softness
    const rampEnd = threshold + softness
    const normalizedInk = clamp((rampEnd - luminance) / Math.max(1, rampEnd - rampStart), 0, 1)
    const alpha = clamp(Math.round(255 * Math.pow(normalizedInk * (a / 255), 0.82)), 0, 255)
    if (alpha > 0) {
      out[i] = INK_COLOR.r; out[i + 1] = INK_COLOR.g; out[i + 2] = INK_COLOR.b; out[i + 3] = alpha
    } else {
      out[i + 3] = 0
    }
  }
  return out
}

function softEdgePass(data, width, height) {
  const output = new Uint8ClampedArray(data)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4
      if (output[idx + 3] !== 255) continue
      const neighbors = [
        data[((y - 1) * width + x) * 4 + 3],
        data[((y + 1) * width + x) * 4 + 3],
        data[(y * width + (x - 1)) * 4 + 3],
        data[(y * width + (x + 1)) * 4 + 3],
      ]
      if (neighbors.filter(a => a === 0).length >= 2) {
        output[idx] = INK_COLOR.r; output[idx + 1] = INK_COLOR.g
        output[idx + 2] = INK_COLOR.b; output[idx + 3] = 178
      }
    }
  }
  return output
}

function normalizeWarpedTattoo(data, threshold) {
  const out = new Uint8ClampedArray(data)
  for (let i = 0; i < out.length; i += 4) {
    const a = out[i + 3]
    if (a < 8) { out[i + 3] = 0; continue }
    const r = out[i], g = out[i + 1], b = out[i + 2]
    const brightness = (r * 299 + g * 587 + b * 114) / 1000
    const saturation = Math.max(r, g, b) - Math.min(r, g, b)
    if (brightness > 236 && saturation < 20) { out[i + 3] = 0; continue }
    const lower = Math.max(0, threshold - 36)
    const upper = threshold + 54
    const normalized = clamp((upper - brightness) / Math.max(1, upper - lower), 0, 1)
    const preservedAlpha = clamp(Math.round(a * (0.35 + normalized * 0.9)), 0, 255)
    if (normalized <= 0.02) { out[i + 3] = 0; continue }
    out[i] = INK_COLOR.r; out[i + 1] = INK_COLOR.g; out[i + 2] = INK_COLOR.b
    out[i + 3] = Math.max(96, preservedAlpha)
  }
  return out
}

// ─── Message handler ─────────────────────────────────────────────────────────

self.onmessage = function (event) {
  const { type, id } = event.data

  try {
    if (type === 'WARP') {
      const {
        sourceData, sourceWidth, sourceHeight,
        skinData, skinWidth, skinHeight,
        placement, warpStrength, crisp, threshold,
      } = event.data

      // Build skin mask
      const skinMask = buildSkinMask(skinData, skinWidth, skinHeight)

      // Warp pixels
      const warpedData = warpTattooBySkinGradients({
        sourceData, sourceWidth, sourceHeight,
        skinData, skinWidth, skinHeight,
        skinMask, placement,
        warpStrength: warpStrength ?? WARP_STRENGTH,
        crisp: !!crisp,
      })

      // Post-process
      const normalized = normalizeWarpedTattoo(warpedData, threshold ?? DEFAULT_THRESHOLD)
      const softened = softEdgePass(normalized, sourceWidth, sourceHeight)

      // Transfer the buffer back without copying
      self.postMessage(
        { type: 'WARP_DONE', id, data: softened, width: sourceWidth, height: sourceHeight },
        [softened.buffer]
      )
      return
    }

    if (type === 'EXTRACT_INK') {
      const { data, width, height, threshold } = event.data
      const extracted = extractTattooInk(data, threshold ?? DEFAULT_THRESHOLD)
      const softened = softEdgePass(extracted, width, height)
      self.postMessage(
        { type: 'EXTRACT_INK_DONE', id, data: softened, width, height },
        [softened.buffer]
      )
      return
    }

  } catch (err) {
    self.postMessage({ type: 'ERROR', id, message: err?.message || 'Worker error' })
  }
}
