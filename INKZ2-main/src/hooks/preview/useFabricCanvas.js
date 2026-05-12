import { useEffect, useRef, useCallback } from 'react'
import { warpTattooOverlayByBodyCurve } from './useWarpingEngine'

/**
 * useFabricCanvas
 * Initializes a Fabric.js canvas for the tattoo preview tool.
 * Provides helpers to load background (skin photo), add/remove overlays, and export.
 */
export function useFabricCanvas(canvasRef) {
  const fabricRef = useRef(null)

  useEffect(() => {
    if (!canvasRef.current) return

    // Dynamically import Fabric.js to avoid SSR issues
    import('fabric').then(({ fabric }) => {
      fabricRef.current = new fabric.Canvas(canvasRef.current, {
        width: 600,
        height: 500,
        backgroundColor: '#1a1a1a',
        selection: true,
      })
    })

    return () => {
      fabricRef.current?.dispose()
      fabricRef.current = null
    }
  }, [canvasRef])

  // ── Load skin photo as background ─────────────────────────────────────────
  const loadSkinPhoto = useCallback((imageUrl) => {
    import('fabric').then(({ fabric }) => {
      fabric.Image.fromURL(imageUrl, (img) => {
        const canvas = fabricRef.current
        const scale = Math.min(canvas.width / img.width, canvas.height / img.height)
        img.set({ scaleX: scale, scaleY: scale, selectable: false, evented: false })
        canvas.setBackgroundImage(img, canvas.renderAll.bind(canvas))
      })
    })
  }, [])

  // ── Add tattoo design overlay ─────────────────────────────────────────────
  const addTattooOverlay = useCallback((imageUrl) => {
    import('fabric').then(({ fabric }) => {
      fabric.Image.fromURL(imageUrl, (img) => {
        img.set({ left: 150, top: 150, scaleX: 0.3, scaleY: 0.3 })
        img.setControlsVisibility({ mtr: true })  // enable rotation handle
        fabricRef.current?.add(img)
        fabricRef.current?.setActiveObject(img)
        fabricRef.current?.renderAll()
      })
    })
  }, [])

  // ── Remove selected object ────────────────────────────────────────────────
  const removeSelected = useCallback(() => {
    const canvas = fabricRef.current
    const active = canvas?.getActiveObject()
    if (active) {
      canvas.remove(active)
      canvas.renderAll()
    }
  }, [])

  // ── Apply skin-like body curve warp to selected overlay ───────────────────
  const applyBodyCurveWarpToActiveOverlay = useCallback(async ({ curveStrength = 0.25 } = {}) => {
    const canvas = fabricRef.current
    if (!canvas) {
      throw new Error('Canvas is not initialized.')
    }

    const active = canvas.getActiveObject()
    if (!active) return false
    if (active.type !== 'image') {
      throw new Error('Selected object must be an image overlay to apply warp.')
    }

    const sourceElement = active.getElement?.()
    if (!sourceElement) {
      throw new Error('Unable to access selected overlay image source.')
    }

    // Render selected overlay to an offscreen canvas at native resolution.
    const srcW = sourceElement.naturalWidth || sourceElement.width
    const srcH = sourceElement.naturalHeight || sourceElement.height
    if (!srcW || !srcH) {
      throw new Error('Selected overlay has invalid image dimensions.')
    }

    const offscreen = document.createElement('canvas')
    offscreen.width = srcW
    offscreen.height = srcH
    const ctx = offscreen.getContext('2d')
    if (!ctx) {
      throw new Error('Unable to initialize offscreen rendering context.')
    }
    ctx.drawImage(sourceElement, 0, 0, srcW, srcH)

    const sourceImageData = ctx.getImageData(0, 0, srcW, srcH)
    const warpedImageData = warpTattooOverlayByBodyCurve({
      sourceImageData,
      outputWidth: srcW,
      outputHeight: srcH,
      curveStrength,
    })
    ctx.putImageData(warpedImageData, 0, 0)
    const warpedDataUrl = offscreen.toDataURL('image/png')

    const prevState = {
      left: active.left,
      top: active.top,
      angle: active.angle,
      scaleX: active.scaleX,
      scaleY: active.scaleY,
      opacity: active.opacity,
      flipX: active.flipX,
      flipY: active.flipY,
      originX: active.originX,
      originY: active.originY,
    }

    const { fabric } = await import('fabric')
    await new Promise((resolve, reject) => {
      fabric.Image.fromURL(
        warpedDataUrl,
        (warpedImg) => {
          if (!warpedImg) {
            reject(new Error('Failed to build warped overlay image.'))
            return
          }
          warpedImg.set({
            ...prevState,
            cornerColor: '#C9A84C',
            borderColor: '#C9A84C',
            transparentCorners: false,
            cornerSize: 10,
          })
          canvas.remove(active)
          canvas.add(warpedImg)
          canvas.setActiveObject(warpedImg)
          canvas.renderAll()
          resolve()
        },
        { crossOrigin: 'anonymous' }
      )
    })

    return true
  }, [])

  // ── Export canvas as PNG data URL ─────────────────────────────────────────
  const exportAsImage = useCallback(() => {
    return fabricRef.current?.toDataURL({ format: 'png', quality: 0.9 })
  }, [])

  // ── Clear canvas ──────────────────────────────────────────────────────────
  const clearCanvas = useCallback(() => {
    fabricRef.current?.clear()
  }, [])

  return {
    canvas: fabricRef,
    loadSkinPhoto,
    addTattooOverlay,
    removeSelected,
    applyBodyCurveWarpToActiveOverlay,
    exportAsImage,
    clearCanvas,
  }
}
