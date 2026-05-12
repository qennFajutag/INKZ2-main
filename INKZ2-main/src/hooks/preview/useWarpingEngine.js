import * as THREE from 'three'

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

const imageDataToCanvas = (imageData) => {
  const canvas = document.createElement('canvas')
  canvas.width = imageData.width
  canvas.height = imageData.height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Failed to create image canvas.')
  }
  ctx.putImageData(imageData, 0, 0)
  return canvas
}

const getBodyPixel = (data, width, height, x, y) => {
  const clampedX = Math.max(0, Math.min(width - 1, Math.round(x)))
  const clampedY = Math.max(0, Math.min(height - 1, Math.round(y)))
  const index = (clampedY * width + clampedX) * 4
  return {
    r: data[index],
    g: data[index + 1],
    b: data[index + 2],
    a: data[index + 3],
  }
}

const estimateArmSurfaceProfile = (bodyImageData, bodyPlacement) => {
  if (!bodyImageData?.data || !bodyPlacement?.width || !bodyPlacement?.height) {
    return null
  }

  const { data, width: bodyW, height: bodyH } = bodyImageData
  const sampleRows = 48
  const rows = []

  for (let row = 0; row < sampleRows; row += 1) {
    const v = row / Math.max(1, sampleRows - 1)
    const sampleY = bodyPlacement.y + bodyPlacement.height * v
    const centerX = bodyPlacement.x + bodyPlacement.width * 0.5
    const centerPixel = getBodyPixel(data, bodyW, bodyH, centerX, sampleY)
    const centerLuma = (0.2126 * centerPixel.r + 0.7152 * centerPixel.g + 0.0722 * centerPixel.b) / 255
    const maxSearch = Math.max(8, Math.round(bodyPlacement.width * 0.7))

    let leftEdge = bodyPlacement.x
    for (let offset = 0; offset <= maxSearch; offset += 1) {
      const x = centerX - offset
      const pixel = getBodyPixel(data, bodyW, bodyH, x, sampleY)
      const luma = (0.2126 * pixel.r + 0.7152 * pixel.g + 0.0722 * pixel.b) / 255
      if (Math.abs(luma - centerLuma) > 0.16) {
        leftEdge = x + 1
        break
      }
      leftEdge = x
    }

    let rightEdge = bodyPlacement.x + bodyPlacement.width
    for (let offset = 0; offset <= maxSearch; offset += 1) {
      const x = centerX + offset
      const pixel = getBodyPixel(data, bodyW, bodyH, x, sampleY)
      const luma = (0.2126 * pixel.r + 0.7152 * pixel.g + 0.0722 * pixel.b) / 255
      if (Math.abs(luma - centerLuma) > 0.16) {
        rightEdge = x - 1
        break
      }
      rightEdge = x
    }

    const rowWidth = Math.max(6, rightEdge - leftEdge)
    const rowCenter = (leftEdge + rightEdge) / 2
    rows.push({
      center: (rowCenter - bodyPlacement.x) / Math.max(1, bodyPlacement.width),
      width: rowWidth / Math.max(1, bodyPlacement.width),
    })
  }

  return rows
}

const sampleArmProfile = (profile, v) => {
  if (!profile?.length) {
    return { center: 0.5, width: 1 }
  }

  const scaled = v * (profile.length - 1)
  const low = Math.floor(scaled)
  const high = Math.min(profile.length - 1, low + 1)
  const t = scaled - low

  return {
    center: profile[low].center * (1 - t) + profile[high].center * t,
    width: profile[low].width * (1 - t) + profile[high].width * t,
  }
}

const smoothstep = (edge0, edge1, value) => {
  const t = clamp((value - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

const strengthenTattooReadability = (imageData) => {
  const data = imageData.data

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]
    if (alpha <= 18) {
      data[i] = 0
      data[i + 1] = 0
      data[i + 2] = 0
      data[i + 3] = 0
      continue
    }

    const alphaRatio = alpha / 255
    const r = clamp(data[i] / Math.max(alphaRatio, 0.0001), 0, 255)
    const g = clamp(data[i + 1] / Math.max(alphaRatio, 0.0001), 0, 255)
    const b = clamp(data[i + 2] / Math.max(alphaRatio, 0.0001), 0, 255)
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    const darkness = 1 - luminance
    const average = (r + g + b) / 3
    const boostedAlpha = Math.round(clamp(alpha * (1.02 + darkness * 0.1), 0, 255))
    const adjustedValue = Math.round(clamp(average * (0.82 - darkness * 0.08), 0, 255))

    data[i] = adjustedValue
    data[i + 1] = adjustedValue
    data[i + 2] = adjustedValue
    data[i + 3] = boostedAlpha
  }

  return imageData
}

const removeProjectionArtifacts = (imageData) => {
  const data = imageData.data

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const luminance = (r + g + b) / 3

    if (alpha < 28) {
      data[i] = 0
      data[i + 1] = 0
      data[i + 2] = 0
      data[i + 3] = 0
      continue
    }

    if (alpha < 86 && luminance < 52) {
      data[i] = 0
      data[i + 1] = 0
      data[i + 2] = 0
      data[i + 3] = 0
      continue
    }
  }

  return imageData
}

export function warpTattooOverlayWithThree({
  sourceImageData,
  bodyImageData,
  outputWidth,
  outputHeight,
  bodyPlacement,
  warpStrength = 0.45,
}) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }
  if (!outputWidth || !outputHeight || outputWidth <= 0 || outputHeight <= 0) {
    throw new Error('outputWidth and outputHeight must be positive numbers.')
  }

  const srcCanvas = imageDataToCanvas(sourceImageData)
  const limbRatio = bodyPlacement?.height && bodyPlacement?.width
    ? clamp(bodyPlacement.height / Math.max(1, bodyPlacement.width), 0.8, 3.5)
    : 1.4
  const armAspect = bodyPlacement?.width && bodyPlacement?.height
    ? clamp(bodyPlacement.width / Math.max(1, bodyPlacement.height), 0.18, 0.95)
    : 0.42
  const tattooAspect = clamp(sourceImageData.width / Math.max(1, sourceImageData.height), 0.18, 2.8)
  const armProfile = estimateArmSurfaceProfile(bodyImageData, bodyPlacement)
  const placementTilt = bodyPlacement?.quad?.tl && bodyPlacement?.quad?.bl
    ? Math.atan2(
        bodyPlacement.quad.bl.x - bodyPlacement.quad.tl.x,
        bodyPlacement.quad.bl.y - bodyPlacement.quad.tl.y
      )
    : 0
  const safeStrength = clamp(warpStrength, 0, 1.5)
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
  })

  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(1)
  renderer.setSize(outputWidth, outputHeight, false)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(24, outputWidth / outputHeight, 0.1, 20)

  const texture = new THREE.CanvasTexture(srcCanvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = false
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.offset.set(0, 0)
  texture.repeat.set(1, 1)
  texture.needsUpdate = true

  const thetaLength = clamp(1.7 + safeStrength * 0.46 + limbRatio * 0.1, 1.6, 2.42)
  const cylinderHeight = clamp(1.92 * Math.max(1, 1 / Math.max(armAspect, 0.32)), 1.92, 3.2)
  const desiredFrontWidth = cylinderHeight * tattooAspect * clamp(0.88 + armAspect * 0.24, 0.84, 1.12)
  const cylinderRadius = Math.max(
    0.28,
    desiredFrontWidth / Math.max(0.24, 2 * Math.sin(thetaLength / 2))
  )
  const geometry = new THREE.CylinderGeometry(
    cylinderRadius * (1 - safeStrength * 0.015),
    cylinderRadius * (1 + safeStrength * 0.01),
    cylinderHeight,
    160,
    96,
    true,
    -thetaLength / 2,
    thetaLength
  )
  const position = geometry.attributes.position
  const uv = geometry.attributes.uv
  const originalPosition = position.array.slice()

  for (let index = 0; index < position.count; index += 1) {
    const baseIndex = index * 3
    const x = originalPosition[baseIndex]
    const y = originalPosition[baseIndex + 1]
    const z = originalPosition[baseIndex + 2]
    const u = uv.getX(index)
    const v = uv.getY(index)
    const nx = u * 2 - 1
    const ny = v * 2 - 1
    const rowProfile = sampleArmProfile(armProfile, v)
    const rowWidthScale = clamp(rowProfile.width, 0.64, 1.16)
    const rowCenterOffset = (rowProfile.center - 0.5) * cylinderRadius * 0.92
    const edgeFalloff = Math.pow(Math.abs(nx), 2)
    const centerFalloff = 1 - edgeFalloff
    const verticalFalloff = Math.pow(Math.abs(ny), 1.15)
    const forearmTaper = 1 - verticalFalloff * safeStrength * 0.01
    const viewerBulge = centerFalloff * safeStrength * 0.08
    const edgeSetback = edgeFalloff * safeStrength * 0.12
    const twist = Math.sin(ny * Math.PI * 0.5) * nx * safeStrength * 0.012
    const perspectiveLift = centerFalloff * verticalFalloff * safeStrength * 0.012
    const placementLift = Math.sin(placementTilt) * ny * safeStrength * 0.012
    const depthBias = Math.cos(placementTilt) * centerFalloff * safeStrength * 0.028
    const profileDepth = (1 - rowWidthScale) * safeStrength * 0.34

    position.setXYZ(
      index,
      x * forearmTaper * rowWidthScale + twist * cylinderRadius + rowCenterOffset,
      y + perspectiveLift + placementLift,
      z + viewerBulge - edgeSetback + depthBias + profileDepth
    )
  }

  position.needsUpdate = true
  geometry.computeVertexNormals()

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    side: THREE.DoubleSide,
  })

  const mesh = new THREE.Mesh(geometry, material)
  mesh.rotation.z = -placementTilt * 0.45
  mesh.rotation.x = Math.sin(placementTilt) * 0.035
  mesh.rotation.y = Math.sin(placementTilt) * 0.025
  scene.add(mesh)

  geometry.computeBoundingBox()
  const bounds = geometry.boundingBox
  if (bounds) {
    const center = new THREE.Vector3()
    bounds.getCenter(center)
    geometry.translate(-center.x, -center.y, -center.z)

    const width = bounds.max.x - bounds.min.x
    const height = bounds.max.y - bounds.min.y
    const radius = Math.max(width, height) * 0.62
    const fov = THREE.MathUtils.degToRad(camera.fov)
    const fitDistance = radius / Math.tan(fov / 2)

    camera.position.set(0, 0, Math.max(2.6, fitDistance + 0.85))
    camera.lookAt(0, 0, 0)
  }
  renderer.render(scene, camera)

  const readbackCanvas = document.createElement('canvas')
  readbackCanvas.width = outputWidth
  readbackCanvas.height = outputHeight
  const readbackContext = readbackCanvas.getContext('2d', { willReadFrequently: true })
  if (!readbackContext) {
    material.dispose()
    geometry.dispose()
    texture.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    throw new Error('Failed to create readback context for Three.js warp.')
  }

  readbackContext.clearRect(0, 0, outputWidth, outputHeight)
  readbackContext.drawImage(renderer.domElement, 0, 0, outputWidth, outputHeight)
  const warpedImageData = readbackContext.getImageData(0, 0, outputWidth, outputHeight)

  material.dispose()
  geometry.dispose()
  texture.dispose()
  renderer.dispose()
  renderer.forceContextLoss()

  if (!warpedImageData) {
    throw new Error('Failed to read Three.js warp output.')
  }

  return strengthenTattooReadability(removeProjectionArtifacts(warpedImageData))
}

export function generateContourWarpField({
  bodyImageData,
  bodyPlacement,
  outputWidth,
  outputHeight,
  edgeStrength = 0.12,
  curvatureStrength = 0.04,
}) {
  if (!bodyImageData?.data) {
    throw new Error('bodyImageData is required.')
  }
  if (!bodyPlacement) {
    throw new Error('bodyPlacement is required.')
  }

  const dx = new Float32Array(outputWidth * outputHeight)
  const dy = new Float32Array(outputWidth * outputHeight)
  const profile = estimateArmSurfaceProfile(bodyImageData, bodyPlacement)
  const anchors = []

  for (let y = 0; y < outputHeight; y += 1) {
    const v = y / Math.max(1, outputHeight - 1)
    const rowProfile = sampleArmProfile(profile, v)
    const centerX = rowProfile.center * outputWidth
    const rowWidth = clamp(rowProfile.width, 0.7, 1.2) * outputWidth
    const halfWidth = rowWidth / 2
    const leftAnchor = centerX - halfWidth
    const rightAnchor = centerX + halfWidth
    anchors.push({
      y,
      centerX,
      leftAnchor,
      rightAnchor,
      rowWidth,
    })

    for (let x = 0; x < outputWidth; x += 1) {
      const index = y * outputWidth + x
      const u = x / Math.max(1, outputWidth - 1)
      const nx = u * 2 - 1
      const absNx = Math.abs(nx)
      const bodyPoint = getPlacementPoint(
        bodyPlacement,
        x / Math.max(1, outputWidth - 1),
        y / Math.max(1, outputHeight - 1)
      )

      const gx =
        luminanceFromData(bodyImageData.data, bodyImageData.width, bodyImageData.height, bodyPoint.x + 2, bodyPoint.y) -
        luminanceFromData(bodyImageData.data, bodyImageData.width, bodyImageData.height, bodyPoint.x - 2, bodyPoint.y)
      const gy =
        luminanceFromData(bodyImageData.data, bodyImageData.width, bodyImageData.height, bodyPoint.x, bodyPoint.y + 2) -
        luminanceFromData(bodyImageData.data, bodyImageData.width, bodyImageData.height, bodyPoint.x, bodyPoint.y - 2)

      const edgeWeight = smoothstep(0.58, 1, absNx)
      const cylindricalShift = Math.sign(nx) * edgeWeight * edgeStrength * outputWidth
      const contourShift = gx * curvatureStrength * outputWidth
      const contourLift = gy * curvatureStrength * outputHeight * 0.35

      const anchorDistances = [
        Math.hypot(x - leftAnchor, 0),
        Math.hypot(x - centerX, 0),
        Math.hypot(x - rightAnchor, 0),
      ]
      const invWeights = anchorDistances.map((distance) => 1 / Math.max(1, distance * distance))
      const weightSum = invWeights[0] + invWeights[1] + invWeights[2]
      const normalizedWeights = invWeights.map((weight) => weight / weightSum)
      const anchorBlend =
        normalizedWeights[0] * -cylindricalShift +
        normalizedWeights[1] * 0 +
        normalizedWeights[2] * cylindricalShift

      dx[index] = anchorBlend + contourShift
      dy[index] = contourLift
    }
  }

  return {
    width: outputWidth,
    height: outputHeight,
    dx,
    dy,
    json: {
      width: outputWidth,
      height: outputHeight,
      edgeStrength,
      curvatureStrength,
      anchors,
    },
  }
}

export function applyWarpFieldToTattoo({
  sourceImageData,
  warpField,
}) {
  if (!sourceImageData?.data) {
    throw new Error('sourceImageData is required.')
  }
  if (!warpField?.dx || !warpField?.dy) {
    throw new Error('warpField is required.')
  }

  const srcW = sourceImageData.width
  const srcH = sourceImageData.height
  const srcData = sourceImageData.data
  const dst = new ImageData(warpField.width, warpField.height)
  const dstData = dst.data

  for (let y = 0; y < warpField.height; y += 1) {
    for (let x = 0; x < warpField.width; x += 1) {
      const fieldIndex = y * warpField.width + x
      const srcX = clamp(x - warpField.dx[fieldIndex], 0, srcW - 1)
      const srcY = clamp(y - warpField.dy[fieldIndex], 0, srcH - 1)
      const sample = samplePixel(srcData, srcW, srcH, srcX, srcY)
      const index = fieldIndex * 4
      dstData[index] = sample.r
      dstData[index + 1] = sample.g
      dstData[index + 2] = sample.b
      dstData[index + 3] = sample.a
    }
  }

  return dst
}

export function detectBodyMask({
  bodyImageData,
}) {
  if (!bodyImageData?.data) {
    throw new Error('bodyImageData is required.')
  }

  const { data, width, height } = bodyImageData
  const mask = new Uint8ClampedArray(width * height)
  const visited = new Uint8Array(width * height)
  const queue = []
  const corners = [
    getBodyPixel(data, width, height, 2, 2),
    getBodyPixel(data, width, height, width - 3, 2),
    getBodyPixel(data, width, height, 2, height - 3),
    getBodyPixel(data, width, height, width - 3, height - 3),
  ]
  const background = {
    r: corners.reduce((sum, pixel) => sum + pixel.r, 0) / corners.length,
    g: corners.reduce((sum, pixel) => sum + pixel.g, 0) / corners.length,
    b: corners.reduce((sum, pixel) => sum + pixel.b, 0) / corners.length,
  }
  const threshold = 42

  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const index = y * width + x
    if (visited[index]) return
    visited[index] = 1
    queue.push(index)
  }

  for (let x = 0; x < width; x += 1) {
    push(x, 0)
    push(x, height - 1)
  }
  for (let y = 0; y < height; y += 1) {
    push(0, y)
    push(width - 1, y)
  }

  while (queue.length) {
    const index = queue.shift()
    const x = index % width
    const y = Math.floor(index / width)
    const pixel = getBodyPixel(data, width, height, x, y)
    const distance = Math.sqrt(
      Math.pow(pixel.r - background.r, 2) +
      Math.pow(pixel.g - background.g, 2) +
      Math.pow(pixel.b - background.b, 2)
    )
    const luma = (0.2126 * pixel.r + 0.7152 * pixel.g + 0.0722 * pixel.b) / 255
    const backgroundLike = distance < threshold && luma < 0.96
    if (!backgroundLike) continue

    mask[index] = 0
    push(x + 1, y)
    push(x - 1, y)
    push(x, y + 1)
    push(x, y - 1)
  }

  let skinPixels = 0
  let minX = width
  let minY = height
  let maxX = 0
  let maxY = 0

  for (let index = 0; index < width * height; index += 1) {
    if (visited[index]) continue
    mask[index] = 255
    skinPixels += 1
    const x = index % width
    const y = Math.floor(index / width)
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }

  const maskImage = new ImageData(width, height)
  for (let index = 0; index < width * height; index += 1) {
    const value = mask[index]
    const outIndex = index * 4
    maskImage.data[outIndex] = value
    maskImage.data[outIndex + 1] = value
    maskImage.data[outIndex + 2] = value
    maskImage.data[outIndex + 3] = 255
  }

  return {
    mask,
    imageData: maskImage,
    bbox: [
      minX,
      minY,
      Math.max(0, maxX - minX + 1),
      Math.max(0, maxY - minY + 1),
    ],
    coveragePercent: (skinPixels / Math.max(1, width * height)) * 100,
  }
}

export function classifyBodyPart({
  bodyPlacement,
}) {
  if (!bodyPlacement) return 'unknown'
  const aspect = bodyPlacement.height / Math.max(1, bodyPlacement.width)
  if (aspect > 1.9) return 'forearm'
  if (aspect > 1.3) return 'upper arm'
  if (aspect < 0.7) return 'back'
  return 'shoulder'
}

export function buildTattooFit({
  sourceImageData,
  bodyImageData,
  bodyPlacement,
  outputWidth,
  outputHeight,
}) {
  if (!sourceImageData?.data || !bodyImageData?.data || !bodyPlacement) {
    throw new Error('sourceImageData, bodyImageData, and bodyPlacement are required.')
  }

  const bodyMask = detectBodyMask({ bodyImageData })
  const fitted = new ImageData(outputWidth, outputHeight)
  const clipMask = new ImageData(outputWidth, outputHeight)
  let usedPixels = 0
  let discardedPixels = 0
  let minX = outputWidth
  let minY = outputHeight
  let maxX = 0
  let maxY = 0

  for (let y = 0; y < outputHeight; y += 1) {
    for (let x = 0; x < outputWidth; x += 1) {
      const u = x / Math.max(1, outputWidth - 1)
      const v = y / Math.max(1, outputHeight - 1)
      const bodyPoint = getPlacementPoint(bodyPlacement, u, v)
      const bodyX = clamp(Math.round(bodyPoint.x), 0, bodyImageData.width - 1)
      const bodyY = clamp(Math.round(bodyPoint.y), 0, bodyImageData.height - 1)
      const bodyIndex = bodyY * bodyImageData.width + bodyX
      const sample = samplePixelBicubic(sourceImageData.data, sourceImageData.width, sourceImageData.height, x, y)
      const outputIndex = (y * outputWidth + x) * 4

      if (sample.a <= 0) {
        continue
      }

      if (bodyMask.mask[bodyIndex] === 255) {
        fitted.data[outputIndex] = sample.r
        fitted.data[outputIndex + 1] = sample.g
        fitted.data[outputIndex + 2] = sample.b
        fitted.data[outputIndex + 3] = sample.a
        clipMask.data[outputIndex] = 255
        clipMask.data[outputIndex + 1] = 255
        clipMask.data[outputIndex + 2] = 255
        clipMask.data[outputIndex + 3] = 255
        usedPixels += 1
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, y)
      } else {
        discardedPixels += 1
        clipMask.data[outputIndex] = 0
        clipMask.data[outputIndex + 1] = 0
        clipMask.data[outputIndex + 2] = 0
        clipMask.data[outputIndex + 3] = 255
      }
    }
  }

  const warpField = generateContourWarpField({
    bodyImageData,
    bodyPlacement,
    outputWidth,
    outputHeight,
    edgeStrength: 0.06,
    curvatureStrength: 0.022,
  })

  const limitedDx = new Float32Array(outputWidth * outputHeight)
  const limitedDy = new Float32Array(outputWidth * outputHeight)
  const maxDx = outputWidth * 0.15
  const maxDy = outputHeight * 0.15

  for (let i = 0; i < limitedDx.length; i += 1) {
    limitedDx[i] = clamp(warpField.dx[i], -maxDx, maxDx)
    limitedDy[i] = clamp(warpField.dy[i], -maxDy, maxDy)
  }

  const warpedTattoo = applyWarpFieldToTattoo({
    sourceImageData: fitted,
    warpField: {
      width: outputWidth,
      height: outputHeight,
      dx: limitedDx,
      dy: limitedDy,
    },
  })

  return {
    bodyMask,
    clipMask,
    fittedTattoo: warpedTattoo,
    warpField: {
      width: outputWidth,
      height: outputHeight,
      dx: limitedDx,
      dy: limitedDy,
      json: warpField.json,
    },
    fitReport: {
      body_part: classifyBodyPart({ bodyPlacement }),
      tattoo_coverage_percent: (usedPixels / Math.max(1, usedPixels + discardedPixels)) * 100,
      fitted_zone_bbox: [
        minX,
        minY,
        Math.max(0, maxX - minX + 1),
        Math.max(0, maxY - minY + 1),
      ],
      discarded_zones: discardedPixels > 0
        ? [{ reason: 'out_of_bounds', bbox: [0, 0, outputWidth, outputHeight] }]
        : [],
      anchor_count: warpField.json.anchors.length * 3,
    },
  }
}

export function applyEdgeOnlyWrap(sourceImageData, options = {}) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }

  const {
    edgeStart = 0.62,
    maxHorizontalShift = 0.14,
    maxDepthFade = 0.18,
    edgeExponent = 1.8,
  } = options

  const srcW = sourceImageData.width
  const srcH = sourceImageData.height
  const srcData = sourceImageData.data
  const dst = new ImageData(srcW, srcH)
  const dstData = dst.data

  for (let y = 0; y < srcH; y += 1) {
    const v = y / Math.max(1, srcH - 1)
    const verticalWeight = 0.92 + (1 - Math.abs(v * 2 - 1)) * 0.08

    for (let x = 0; x < srcW; x += 1) {
      const u = x / Math.max(1, srcW - 1)
      const nx = u * 2 - 1
      const absNx = Math.abs(nx)

      if (absNx <= edgeStart) {
        const sample = samplePixel(srcData, srcW, srcH, x, y)
        const index = (y * srcW + x) * 4
        dstData[index] = sample.r
        dstData[index + 1] = sample.g
        dstData[index + 2] = sample.b
        dstData[index + 3] = sample.a
        continue
      }

      const normalizedEdge = (absNx - edgeStart) / Math.max(0.0001, 1 - edgeStart)
      const edgeStrength = Math.pow(clamp(normalizedEdge, 0, 1), edgeExponent) * verticalWeight
      const horizontalShift = edgeStrength * maxHorizontalShift * srcW
      const depthFade = 1 - edgeStrength * maxDepthFade
      const sampleX = clamp(x - Math.sign(nx) * horizontalShift, 0, srcW - 1)
      const sample = samplePixel(srcData, srcW, srcH, sampleX, y)
      const index = (y * srcW + x) * 4

      dstData[index] = sample.r
      dstData[index + 1] = sample.g
      dstData[index + 2] = sample.b
      dstData[index + 3] = Math.round(clamp(sample.a * depthFade, 0, 255))
    }
  }

  return dst
}

export function applySurfaceBendWarp(sourceImageData, options = {}) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }

  const {
    bendStrength = 0.16,
    edgeCompression = 0.14,
    verticalArc = 0.05,
  } = options

  const srcW = sourceImageData.width
  const srcH = sourceImageData.height
  const srcData = sourceImageData.data
  const dst = new ImageData(srcW, srcH)
  const dstData = dst.data

  for (let y = 0; y < srcH; y += 1) {
    const v = y / Math.max(1, srcH - 1)
    const ny = v * 2 - 1

    for (let x = 0; x < srcW; x += 1) {
      const u = x / Math.max(1, srcW - 1)
      const nx = u * 2 - 1
      const absNx = Math.abs(nx)
      const cylinder = Math.sqrt(Math.max(0, 1 - nx * nx))
      const edgeFold = 1 - cylinder
      const compression = 1 - edgeFold * edgeCompression
      const bentX = (nx / Math.max(compression, 0.72)) * (1 - bendStrength * 0.18)
      const arcY = ny + edgeFold * verticalArc * Math.sign(ny) - cylinder * verticalArc * 0.35
      const srcX = clamp(((bentX + 1) / 2) * (srcW - 1), 0, srcW - 1)
      const srcY = clamp(((arcY + 1) / 2) * (srcH - 1), 0, srcH - 1)
      const sample = samplePixel(srcData, srcW, srcH, srcX, srcY)
      const index = (y * srcW + x) * 4
      dstData[index] = sample.r
      dstData[index + 1] = sample.g
      dstData[index + 2] = sample.b
      dstData[index + 3] = sample.a
    }
  }

  return dst
}

const sampleBilinear = (data, w, h, x, y, channel) => {
  if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return 0

  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const x1 = Math.min(x0 + 1, w - 1)
  const y1 = Math.min(y0 + 1, h - 1)
  const tx = x - x0
  const ty = y - y0

  const i00 = (y0 * w + x0) * 4 + channel
  const i10 = (y0 * w + x1) * 4 + channel
  const i01 = (y1 * w + x0) * 4 + channel
  const i11 = (y1 * w + x1) * 4 + channel

  const a = data[i00] * (1 - tx) + data[i10] * tx
  const b = data[i01] * (1 - tx) + data[i11] * tx
  return a * (1 - ty) + b * ty
}

const samplePixel = (data, w, h, x, y) => {
  const alpha = sampleBilinear(data, w, h, x, y, 3) / 255
  if (alpha <= 0.0001) {
    return { r: 0, g: 0, b: 0, a: 0 }
  }

  const r =
    (
      sampleBilinear(data, w, h, x, y, 0) *
      (sampleBilinear(data, w, h, x, y, 3) / 255)
    ) / alpha
  const g =
    (
      sampleBilinear(data, w, h, x, y, 1) *
      (sampleBilinear(data, w, h, x, y, 3) / 255)
    ) / alpha
  const b =
    (
      sampleBilinear(data, w, h, x, y, 2) *
      (sampleBilinear(data, w, h, x, y, 3) / 255)
    ) / alpha

  return {
    r: clamp(r, 0, 255),
    g: clamp(g, 0, 255),
    b: clamp(b, 0, 255),
    a: clamp(alpha * 255, 0, 255),
  }
}

const cubicInterpolate = (p0, p1, p2, p3, t) => {
  const a = -0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3
  const b = p0 - 2.5 * p1 + 2 * p2 - 0.5 * p3
  const c = -0.5 * p0 + 0.5 * p2
  const d = p1
  return ((a * t + b) * t + c) * t + d
}

const sampleBicubic = (data, w, h, x, y, channel) => {
  const x1 = Math.floor(x)
  const y1 = Math.floor(y)
  const tx = x - x1
  const ty = y - y1
  const rows = []

  for (let row = -1; row <= 2; row += 1) {
    const samples = []
    for (let col = -1; col <= 2; col += 1) {
      const sx = clamp(x1 + col, 0, w - 1)
      const sy = clamp(y1 + row, 0, h - 1)
      const index = (sy * w + sx) * 4 + channel
      samples.push(data[index])
    }
    rows.push(cubicInterpolate(samples[0], samples[1], samples[2], samples[3], tx))
  }

  return clamp(cubicInterpolate(rows[0], rows[1], rows[2], rows[3], ty), 0, 255)
}

const samplePixelBicubic = (data, w, h, x, y) => {
  const alpha = sampleBicubic(data, w, h, x, y, 3) / 255
  if (alpha <= 0.0001) {
    return { r: 0, g: 0, b: 0, a: 0 }
  }

  const rawAlpha = sampleBicubic(data, w, h, x, y, 3) / 255
  const r = sampleBicubic(data, w, h, x, y, 0) * rawAlpha / alpha
  const g = sampleBicubic(data, w, h, x, y, 1) * rawAlpha / alpha
  const b = sampleBicubic(data, w, h, x, y, 2) * rawAlpha / alpha

  return {
    r: clamp(r, 0, 255),
    g: clamp(g, 0, 255),
    b: clamp(b, 0, 255),
    a: clamp(alpha * 255, 0, 255),
  }
}

const luminanceFromData = (data, w, h, x, y) => {
  const r = sampleBilinear(data, w, h, x, y, 0)
  const g = sampleBilinear(data, w, h, x, y, 1)
  const b = sampleBilinear(data, w, h, x, y, 2)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

const sampleRgb = (data, w, h, x, y) => ([
  sampleBilinear(data, w, h, x, y, 0),
  sampleBilinear(data, w, h, x, y, 1),
  sampleBilinear(data, w, h, x, y, 2),
])

const colorDistance = (a, b) => {
  const dr = a[0] - b[0]
  const dg = a[1] - b[1]
  const db = a[2] - b[2]
  return Math.sqrt(dr * dr + dg * dg + db * db)
}

const getPlacementPoint = (placement, u, v) => {
  if (placement?.quad?.tl && placement?.quad?.tr && placement?.quad?.bl && placement?.quad?.br) {
    const topX = placement.quad.tl.x + (placement.quad.tr.x - placement.quad.tl.x) * u
    const topY = placement.quad.tl.y + (placement.quad.tr.y - placement.quad.tl.y) * u
    const bottomX = placement.quad.bl.x + (placement.quad.br.x - placement.quad.bl.x) * u
    const bottomY = placement.quad.bl.y + (placement.quad.br.y - placement.quad.bl.y) * u

    return {
      x: topX + (bottomX - topX) * v,
      y: topY + (bottomY - topY) * v,
    }
  }

  return {
    x: placement.x + u * placement.width,
    y: placement.y + v * placement.height,
  }
}

const getPlacementCenter = (placement) => {
  if (placement?.quad?.tl && placement?.quad?.tr && placement?.quad?.bl && placement?.quad?.br) {
    return {
      x: (placement.quad.tl.x + placement.quad.tr.x + placement.quad.bl.x + placement.quad.br.x) / 4,
      y: (placement.quad.tl.y + placement.quad.tr.y + placement.quad.bl.y + placement.quad.br.y) / 4,
    }
  }

  return {
    x: placement.x + placement.width / 2,
    y: placement.y + placement.height / 2,
  }
}

/**
 * warpTattooOverlayByBodyCurve
 * Applies a vertical curve warp so a flat tattoo overlay bends with body shape.
 *
 * NOTE:
 * - This function is pure and does not touch Fabric directly.
 * - Integrate by reading overlay ImageData, calling this function,
 *   then writing the returned ImageData back to a canvas/texture.
 */
export function warpTattooOverlayByBodyCurve({
  sourceImageData,
  outputWidth,
  outputHeight,
  curveStrength = 0.25,
}) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }
  if (!outputWidth || !outputHeight || outputWidth <= 0 || outputHeight <= 0) {
    throw new Error('outputWidth and outputHeight must be positive numbers.')
  }

  const src = sourceImageData
  const srcW = src.width
  const srcH = src.height
  const srcData = src.data
  const dst = new ImageData(outputWidth, outputHeight)
  const dstData = dst.data

  const safeStrength = clamp(curveStrength, -1.5, 1.5)
  const halfW = outputWidth / 2

  for (let y = 0; y < outputHeight; y += 1) {
    for (let x = 0; x < outputWidth; x += 1) {
      const nx = clamp((x - halfW) / Math.max(1, halfW), -1, 1)
      const yNorm = y / Math.max(1, outputHeight - 1)
      const wrapExponent = Math.max(1.05, 1.18 + safeStrength * 0.92)
      const curvedX = Math.sign(nx) * Math.pow(Math.abs(nx), wrapExponent)
      const dome = Math.sqrt(Math.max(0, 1 - nx * nx))
      const edgeCompression = 1 - dome
      const centerStretch = dome * safeStrength * 0.18
      const verticalLift = safeStrength * dome * 0.16
      const edgeDrop = safeStrength * edgeCompression * 0.12
      const sideCurve = safeStrength * nx * nx * 0.06

      const srcX = ((curvedX + 1) / 2) * (srcW - 1)
      const srcY = clamp(
        (
          0.5 +
          ((yNorm - 0.5) * (1 - centerStretch + edgeCompression * safeStrength * 0.08)) -
          verticalLift +
          edgeDrop +
          sideCurve
        ) * (srcH - 1),
        0,
        srcH - 1
      )

      const sampled = samplePixel(srcData, srcW, srcH, srcX, srcY)
      const dstIndex = (y * outputWidth + x) * 4
      dstData[dstIndex] = sampled.r
      dstData[dstIndex + 1] = sampled.g
      dstData[dstIndex + 2] = sampled.b
      dstData[dstIndex + 3] = sampled.a
    }
  }

  return dst
}

/**
 * warpTattooOverlayByBodyMap
 * Uses the underlying body image luminance gradients to locally bend
 * the tattoo overlay so it follows body contour changes where placed.
 */
export function warpTattooOverlayByBodyMap({
  sourceImageData,
  bodyImageData,
  outputWidth,
  outputHeight,
  bodyPlacement,
  curvatureScale = 0.35,
}) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }
  if (!bodyImageData || !bodyImageData.data) {
    throw new Error('bodyImageData is required.')
  }
  if (!outputWidth || !outputHeight || outputWidth <= 0 || outputHeight <= 0) {
    throw new Error('outputWidth and outputHeight must be positive numbers.')
  }
  if (
    !bodyPlacement ||
    typeof bodyPlacement.x !== 'number' ||
    typeof bodyPlacement.y !== 'number' ||
    typeof bodyPlacement.width !== 'number' ||
    typeof bodyPlacement.height !== 'number' ||
    bodyPlacement.width <= 0 ||
    bodyPlacement.height <= 0
  ) {
    throw new Error('bodyPlacement {x,y,width,height} is required and must be valid.')
  }

  const srcW = sourceImageData.width
  const srcH = sourceImageData.height
  const srcData = sourceImageData.data
  const bodyW = bodyImageData.width
  const bodyH = bodyImageData.height
  const bodyData = bodyImageData.data

  const dst = new ImageData(outputWidth, outputHeight)
  const dstData = dst.data
  const safeScale = clamp(curvatureScale, 0, 3)
  const placementCenter = getPlacementCenter(bodyPlacement)
  const placementCenterX = placementCenter.x
  const placementCenterY = placementCenter.y
  const regionRadius = Math.max(1, Math.min(bodyPlacement.width, bodyPlacement.height) * 0.33)
  const limbBoost = clamp(bodyPlacement.height / Math.max(1, bodyPlacement.width), 1, 3)

  for (let y = 0; y < outputHeight; y += 1) {
    for (let x = 0; x < outputWidth; x += 1) {
      const placementPoint = getPlacementPoint(bodyPlacement, x / outputWidth, y / outputHeight)
      const bx = placementPoint.x
      const by = placementPoint.y

      const nx = (x / outputWidth) * 2 - 1
      const ny = (y / outputHeight) * 2 - 1
      const centerFalloff = 1 - Math.min(1, Math.sqrt(nx * nx + ny * ny))
      const gx = luminanceFromData(bodyData, bodyW, bodyH, bx + 2, by) - luminanceFromData(bodyData, bodyW, bodyH, bx - 2, by)
      const gy = luminanceFromData(bodyData, bodyW, bodyH, bx, by + 2) - luminanceFromData(bodyData, bodyW, bodyH, bx, by - 2)
      const ridge =
        luminanceFromData(bodyData, bodyW, bodyH, bx, by) -
        (
          luminanceFromData(bodyData, bodyW, bodyH, bx - 5, by) +
          luminanceFromData(bodyData, bodyW, bodyH, bx + 5, by) +
          luminanceFromData(bodyData, bodyW, bodyH, bx, by - 5) +
          luminanceFromData(bodyData, bodyW, bodyH, bx, by + 5)
        ) / 4

      const radialX = (bx - placementCenterX) / regionRadius
      const radialY = (by - placementCenterY) / regionRadius
      const radialDistance = Math.sqrt(radialX * radialX + radialY * radialY)
      const regionFalloff = Math.max(0, 1 - radialDistance)

      const baseX = (x / outputWidth) * (srcW - 1)
      const baseY = (y / outputHeight) * (srcH - 1)
      const cylindricalPull = radialX * regionFalloff * 0.22 * limbBoost
      const dx =
        (gx * 0.24 + radialX * 0.16 + ridge * 0.34 + cylindricalPull) *
        safeScale *
        srcW *
        Math.max(centerFalloff, regionFalloff) *
        (0.7 + limbBoost * 0.28)
      const dy =
        (gy * 0.22 + radialY * 0.12 - ridge * 0.2) *
        safeScale *
        srcH *
        Math.max(centerFalloff, regionFalloff) *
        (0.56 + limbBoost * 0.12)

      const sx = clamp(baseX + dx, 0, srcW - 1)
      const sy = clamp(baseY + dy, 0, srcH - 1)

      const sampled = samplePixel(srcData, srcW, srcH, sx, sy)
      const dstIndex = (y * outputWidth + x) * 4
      dstData[dstIndex] = sampled.r
      dstData[dstIndex + 1] = sampled.g
      dstData[dstIndex + 2] = sampled.b
      dstData[dstIndex + 3] = sampled.a
    }
  }

  return dst
}

/**
 * warpTattooOverlayByMesh
 * Simulates a denser body wrap by applying strip-based perspective,
 * fold compression, and contour shifts sampled from the body image.
 */
export function warpTattooOverlayByMesh({
  sourceImageData,
  bodyImageData,
  outputWidth,
  outputHeight,
  bodyPlacement,
  meshStrength = 0.75,
}) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }
  if (!bodyImageData || !bodyImageData.data) {
    throw new Error('bodyImageData is required.')
  }
  if (!bodyPlacement) {
    throw new Error('bodyPlacement is required.')
  }

  const srcW = sourceImageData.width
  const srcH = sourceImageData.height
  const srcData = sourceImageData.data
  const bodyW = bodyImageData.width
  const bodyH = bodyImageData.height
  const bodyData = bodyImageData.data
  const dst = new ImageData(outputWidth, outputHeight)
  const dstData = dst.data
  const safeStrength = clamp(meshStrength, 0, 2.5)
  const placementCenter = getPlacementCenter(bodyPlacement)
  const placementCenterX = placementCenter.x
  const placementCenterY = placementCenter.y
  const minRadius = Math.max(1, Math.min(bodyPlacement.width, bodyPlacement.height) * 0.28)
  const limbBoost = clamp(bodyPlacement.height / Math.max(1, bodyPlacement.width), 1, 3)

  for (let y = 0; y < outputHeight; y += 1) {
    const v = y / Math.max(1, outputHeight - 1)
    const rowCenterPoint = getPlacementPoint(bodyPlacement, 0.5, v)
    const rowBodyY = rowCenterPoint.y
    const rowCurveSample =
      luminanceFromData(bodyData, bodyW, bodyH, placementCenterX + 6, rowBodyY) -
      luminanceFromData(bodyData, bodyW, bodyH, placementCenterX - 6, rowBodyY)
    const rowLiftSample =
      luminanceFromData(bodyData, bodyW, bodyH, placementCenterX, rowBodyY + 5) -
      luminanceFromData(bodyData, bodyW, bodyH, placementCenterX, rowBodyY - 5)

    for (let x = 0; x < outputWidth; x += 1) {
      const u = x / Math.max(1, outputWidth - 1)
      const placementPoint = getPlacementPoint(bodyPlacement, u, v)
      const bx = placementPoint.x
      const by = placementPoint.y
      const nx = u * 2 - 1
      const ny = v * 2 - 1

      const bodyLum = luminanceFromData(bodyData, bodyW, bodyH, bx, by)
      const gx =
        luminanceFromData(bodyData, bodyW, bodyH, bx + 2, by) -
        luminanceFromData(bodyData, bodyW, bodyH, bx - 2, by)
      const gy =
        luminanceFromData(bodyData, bodyW, bodyH, bx, by + 2) -
        luminanceFromData(bodyData, bodyW, bodyH, bx, by - 2)
      const diagonal =
        luminanceFromData(bodyData, bodyW, bodyH, bx + 3, by + 3) -
        luminanceFromData(bodyData, bodyW, bodyH, bx - 3, by - 3)
      const ridge =
        bodyLum -
        (
          luminanceFromData(bodyData, bodyW, bodyH, bx - 5, by) +
          luminanceFromData(bodyData, bodyW, bodyH, bx + 5, by) +
          luminanceFromData(bodyData, bodyW, bodyH, bx, by - 5) +
          luminanceFromData(bodyData, bodyW, bodyH, bx, by + 5)
        ) / 4

      const radialX = (bx - placementCenterX) / minRadius
      const radialY = (by - placementCenterY) / minRadius
      const radialDistance = Math.sqrt(radialX * radialX + radialY * radialY)
      const regionFalloff = Math.max(0, 1 - radialDistance * 0.9)
      const cylinder = Math.sqrt(Math.max(0, 1 - nx * nx))
      const edgeFold = 1 - cylinder
      const rowPerspective = 1 + Math.abs(rowCurveSample) * 0.55 + Math.abs(rowLiftSample) * 0.35
      const compression = Math.max(
        0.22,
        1 -
          edgeFold * (0.7 * safeStrength * rowPerspective * (0.85 + limbBoost * 0.22)) -
          Math.abs(gy) * 0.26 * safeStrength
      )
      const perspectiveX =
        0.5 +
        ((u - 0.5) / compression) +
        nx * rowCurveSample * 0.18 * safeStrength +
        gx * 0.24 * safeStrength +
        diagonal * 0.14 * safeStrength +
        radialX * regionFalloff * 0.12 * safeStrength * limbBoost
      const foldY =
        v +
        gy * 0.3 * safeStrength +
        ridge * 0.24 * safeStrength +
        rowLiftSample * 0.12 * safeStrength -
        edgeFold * radialY * 0.09 * safeStrength
      const centerBulge = cylinder * 0.2 * safeStrength * (0.8 + limbBoost * 0.14)
      const twistX = radialY * 0.12 * safeStrength + gx * regionFalloff * 0.16 * safeStrength
      const twistY = radialX * 0.08 * safeStrength - diagonal * regionFalloff * 0.1 * safeStrength

      const srcX = clamp((perspectiveX + twistX + centerBulge * nx) * (srcW - 1), 0, srcW - 1)
      const srcY = clamp((foldY + twistY - centerBulge * 0.48) * (srcH - 1), 0, srcH - 1)

      const sampled = samplePixel(srcData, srcW, srcH, srcX, srcY)
      const dstIndex = (y * outputWidth + x) * 4
      dstData[dstIndex] = sampled.r
      dstData[dstIndex + 1] = sampled.g
      dstData[dstIndex + 2] = sampled.b
      dstData[dstIndex + 3] = sampled.a
    }
  }

  return dst
}

/**
 * applyTattooInkEffect
 * Blends the warped tattoo with body luminance so highlights and shadows
 * from the skin remain visible and the overlay feels more like ink.
 */
export function applyTattooInkEffect({
  sourceImageData,
  bodyImageData,
  outputWidth,
  outputHeight,
  bodyPlacement,
  inkStrength = 0.82,
}) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }
  if (!bodyImageData || !bodyImageData.data) {
    throw new Error('bodyImageData is required.')
  }
  if (!bodyPlacement) {
    throw new Error('bodyPlacement is required.')
  }

  const srcW = sourceImageData.width
  const srcH = sourceImageData.height
  const srcData = sourceImageData.data
  const bodyW = bodyImageData.width
  const bodyH = bodyImageData.height
  const bodyData = bodyImageData.data
  const dst = new ImageData(outputWidth, outputHeight)
  const dstData = dst.data
  const safeInkStrength = clamp(inkStrength, 0, 1.5)
  const placementAspect = clamp(bodyPlacement.height / Math.max(1, bodyPlacement.width), 0.9, 3.5)

  for (let y = 0; y < outputHeight; y += 1) {
    for (let x = 0; x < outputWidth; x += 1) {
      const srcIndex = (y * srcW + x) * 4
      const alpha = srcData[srcIndex + 3] / 255

      if (alpha <= 0.001) {
        continue
      }

      const placementPoint = getPlacementPoint(bodyPlacement, x / outputWidth, y / outputHeight)
      const bx = placementPoint.x
      const by = placementPoint.y
      const bodyLum = luminanceFromData(bodyData, bodyW, bodyH, bx, by)
      const bodyShadeX = luminanceFromData(bodyData, bodyW, bodyH, bx + 2, by) - luminanceFromData(bodyData, bodyW, bodyH, bx - 2, by)
      const bodyShadeY = luminanceFromData(bodyData, bodyW, bodyH, bx, by + 2) - luminanceFromData(bodyData, bodyW, bodyH, bx, by - 2)
      const nx = x / Math.max(1, outputWidth - 1) * 2 - 1
      const cylindricalFade = 1 - Math.pow(Math.abs(nx), 2.55) * 0.03 * placementAspect
      const shadeAmount = clamp(
        1 - bodyLum * 0.035 - Math.abs(bodyShadeX) * 0.012 - Math.abs(bodyShadeY) * 0.012,
        1,
        1.14
      )
      const r = srcData[srcIndex]
      const g = srcData[srcIndex + 1]
      const b = srcData[srcIndex + 2]
      const inkAlpha = clamp(alpha * (1.16 + safeInkStrength * 0.1) * shadeAmount * cylindricalFade, 0, 1)

      dstData[srcIndex] = r
      dstData[srcIndex + 1] = g
      dstData[srcIndex + 2] = b
      dstData[srcIndex + 3] = Math.round(inkAlpha * 255)
    }
  }

  return dst
}

export function preserveTattooClarity(sourceImageData, clarityBoost = 0.18) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }

  const dst = new ImageData(sourceImageData.width, sourceImageData.height)
  const srcData = sourceImageData.data
  const dstData = dst.data
  const safeBoost = clamp(clarityBoost, 0, 1)

  for (let i = 0; i < srcData.length; i += 4) {
    const alpha = srcData[i + 3]
    if (alpha <= 0) {
      continue
    }

    const r = srcData[i]
    const g = srcData[i + 1]
    const b = srcData[i + 2]
    const luminance = (r + g + b) / 3
    const darkness = 1 - luminance / 255
    const blackPoint = clamp(1 - darkness * (0.18 + safeBoost * 0.22), 0.42, 1)
    const boostedValue = Math.round(clamp(luminance * blackPoint, 0, 255))
    const boostedAlpha = Math.round(clamp(alpha * (1.02 + safeBoost * 0.08 + darkness * 0.05), 0, 255))

    dstData[i] = boostedValue
    dstData[i + 1] = boostedValue
    dstData[i + 2] = boostedValue
    dstData[i + 3] = boostedAlpha
  }

  return dst
}

export function ensureTattooVisibility(sourceImageData, minimumAlpha = 22) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }

  const dst = new ImageData(sourceImageData.width, sourceImageData.height)
  const srcData = sourceImageData.data
  const dstData = dst.data
  const safeMinimum = clamp(minimumAlpha, 0, 255)

  for (let i = 0; i < srcData.length; i += 4) {
    const alpha = srcData[i + 3]
    if (alpha <= 0) {
      continue
    }

    dstData[i] = srcData[i]
    dstData[i + 1] = srcData[i + 1]
    dstData[i + 2] = srcData[i + 2]
    dstData[i + 3] = Math.max(alpha, safeMinimum)
  }

  return dst
}

export function finalizeTattooOnSkin(sourceImageData, options = {}) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }

  const { minimumAlpha = 64, maxFade = 0.04, blackBoost = 0.72 } = options
  const dst = new ImageData(sourceImageData.width, sourceImageData.height)
  const srcData = sourceImageData.data
  const dstData = dst.data

  for (let i = 0; i < srcData.length; i += 4) {
    const alpha = srcData[i + 3]
    if (alpha <= 0) {
      continue
    }

    const r = srcData[i]
    const g = srcData[i + 1]
    const b = srcData[i + 2]
    const luminance = (r + g + b) / 3
    const darkness = 1 - luminance / 255
    const fade = clamp(maxFade - darkness * 0.02, 0, maxFade)
    const inkTone = Math.round(clamp(luminance * (blackBoost - darkness * 0.06), 0, 255))
    const boostedAlpha = Math.round(
      clamp(Math.max(alpha, minimumAlpha) * (1 - fade + darkness * 0.06), minimumAlpha, 255)
    )

    dstData[i] = inkTone
    dstData[i + 1] = inkTone
    dstData[i + 2] = inkTone
    dstData[i + 3] = boostedAlpha
  }

  return dst
}

export function applyCylindricalEdgeFalloff(sourceImageData, options = {}) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }

  const {
    centerPreserve = 0.92,
    sideFadeStrength = 0.12,
    edgeSoftness = 2.2,
  } = options

  const dst = new ImageData(sourceImageData.width, sourceImageData.height)
  const srcData = sourceImageData.data
  const dstData = dst.data
  const width = sourceImageData.width
  const height = sourceImageData.height

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4
      const alpha = srcData[index + 3]
      if (alpha <= 0) {
        continue
      }

      const u = x / Math.max(1, width - 1)
      const nx = u * 2 - 1
      const absNx = Math.abs(nx)
      const centerFalloff = 1 - Math.pow(absNx, edgeSoftness)
      const sideVisibility = clamp(
        centerPreserve + centerFalloff * (1 - centerPreserve) - absNx * sideFadeStrength,
        0,
        1
      )
      const perspectiveCompression = clamp(1 - Math.pow(absNx, 2.4) * 0.14, 0.84, 1)
      const nextAlpha = Math.round(clamp(alpha * sideVisibility * perspectiveCompression, 0, 255))

      dstData[index] = srcData[index]
      dstData[index + 1] = srcData[index + 1]
      dstData[index + 2] = srcData[index + 2]
      dstData[index + 3] = nextAlpha
    }
  }

  return dst
}

/**
 * applyTattooSurfaceTexture
 * Transfers fine body texture and softens edges so the tattoo sits in the skin.
 */
export function applyTattooSurfaceTexture({
  sourceImageData,
  bodyImageData,
  outputWidth,
  outputHeight,
  bodyPlacement,
  textureStrength = 0.68,
}) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }
  if (!bodyImageData || !bodyImageData.data) {
    throw new Error('bodyImageData is required.')
  }
  if (!bodyPlacement) {
    throw new Error('bodyPlacement is required.')
  }

  const srcW = sourceImageData.width
  const srcH = sourceImageData.height
  const srcData = sourceImageData.data
  const bodyW = bodyImageData.width
  const bodyH = bodyImageData.height
  const bodyData = bodyImageData.data
  const dst = new ImageData(outputWidth, outputHeight)
  const dstData = dst.data
  const safeTextureStrength = clamp(textureStrength, 0, 1.5)
  const placementCenter = getPlacementCenter(bodyPlacement)
  const radius = Math.max(1, Math.min(bodyPlacement.width, bodyPlacement.height) * 0.5)

  for (let y = 0; y < outputHeight; y += 1) {
    for (let x = 0; x < outputWidth; x += 1) {
      const index = (y * outputWidth + x) * 4
      const alpha = srcData[index + 3] / 255

      if (alpha <= 0.001) {
        continue
      }

      const u = x / Math.max(1, outputWidth - 1)
      const v = y / Math.max(1, outputHeight - 1)
      const placementPoint = getPlacementPoint(bodyPlacement, u, v)
      const bx = placementPoint.x
      const by = placementPoint.y
      const bodyLum = luminanceFromData(bodyData, bodyW, bodyH, bx, by)
      const bodyFine =
        bodyLum -
        (
          luminanceFromData(bodyData, bodyW, bodyH, bx - 1, by) +
          luminanceFromData(bodyData, bodyW, bodyH, bx + 1, by) +
          luminanceFromData(bodyData, bodyW, bodyH, bx, by - 1) +
          luminanceFromData(bodyData, bodyW, bodyH, bx, by + 1)
        ) / 4
      const edgeDistance = Math.min(u, v, 1 - u, 1 - v)
      const radialDistance =
        Math.sqrt(
          Math.pow((bx - placementCenter.x) / radius, 2) +
          Math.pow((by - placementCenter.y) / radius, 2)
        )
      const regionFalloff = clamp(1 - radialDistance * 0.72, 0.82, 1)
      const cylindricalSideFade = clamp(1 - Math.pow(Math.abs(u * 2 - 1), 2.5) * 0.08 * safeTextureStrength, 0.93, 1)
      const edgeFade = clamp(0.9 + edgeDistance * 0.9, 0, 1)
      const alphaTexture = 1 + bodyFine * 0.04 * safeTextureStrength

      dstData[index] = srcData[index]
      dstData[index + 1] = srcData[index + 1]
      dstData[index + 2] = srcData[index + 2]
      dstData[index + 3] = Math.round(
        clamp(alpha * edgeFade * cylindricalSideFade * alphaTexture * regionFalloff, 0, 1) * 255
      )
    }
  }

  return dst
}

/**
 * applyBodyCoverageMask
 * Cuts tattoo pixels that fall onto likely background areas outside the body.
 * This uses the photo corner colors as a background reference.
 */
export function applyBodyCoverageMask({
  sourceImageData,
  bodyImageData,
  outputWidth,
  outputHeight,
  bodyPlacement,
  maskStrength = 1,
}) {
  if (!sourceImageData || !sourceImageData.data) {
    throw new Error('sourceImageData is required.')
  }
  if (!bodyImageData || !bodyImageData.data) {
    throw new Error('bodyImageData is required.')
  }
  if (!bodyPlacement) {
    throw new Error('bodyPlacement is required.')
  }

  const srcData = sourceImageData.data
  const bodyW = bodyImageData.width
  const bodyH = bodyImageData.height
  const bodyData = bodyImageData.data
  const dst = new ImageData(outputWidth, outputHeight)
  const dstData = dst.data
  const safeMaskStrength = clamp(maskStrength, 0, 1.5)
  const corners = [
    sampleRgb(bodyData, bodyW, bodyH, 2, 2),
    sampleRgb(bodyData, bodyW, bodyH, bodyW - 3, 2),
    sampleRgb(bodyData, bodyW, bodyH, 2, bodyH - 3),
    sampleRgb(bodyData, bodyW, bodyH, bodyW - 3, bodyH - 3),
  ]
  const backgroundColor = [
    (corners[0][0] + corners[1][0] + corners[2][0] + corners[3][0]) / 4,
    (corners[0][1] + corners[1][1] + corners[2][1] + corners[3][1]) / 4,
    (corners[0][2] + corners[1][2] + corners[2][2] + corners[3][2]) / 4,
  ]

  for (let y = 0; y < outputHeight; y += 1) {
    for (let x = 0; x < outputWidth; x += 1) {
      const index = (y * outputWidth + x) * 4
      const alpha = srcData[index + 3] / 255

      if (alpha <= 0.001) {
        continue
      }

      const u = x / Math.max(1, outputWidth - 1)
      const v = y / Math.max(1, outputHeight - 1)
      const placementPoint = getPlacementPoint(bodyPlacement, u, v)
      const bx = placementPoint.x
      const by = placementPoint.y
      const bodyColor = sampleRgb(bodyData, bodyW, bodyH, bx, by)
      const bgDistance = colorDistance(bodyColor, backgroundColor)
      const localContrast =
        Math.abs(luminanceFromData(bodyData, bodyW, bodyH, bx + 2, by) - luminanceFromData(bodyData, bodyW, bodyH, bx - 2, by)) +
        Math.abs(luminanceFromData(bodyData, bodyW, bodyH, bx, by + 2) - luminanceFromData(bodyData, bodyW, bodyH, bx, by - 2))
      const bodyPresence = clamp((bgDistance - 18) / 42 + localContrast * 1.6, 0, 1)
      const maskedAlpha = clamp(alpha * bodyPresence * safeMaskStrength, 0, 1)

      dstData[index] = srcData[index]
      dstData[index + 1] = srcData[index + 1]
      dstData[index + 2] = srcData[index + 2]
      dstData[index + 3] = Math.round(maskedAlpha * 255)
    }
  }

  return dst
}

