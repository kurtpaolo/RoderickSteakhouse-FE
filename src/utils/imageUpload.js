// Validates image/proof files immediately and resizes large photos client-side before R2 upload
export async function prepareImageForUpload(file, { maxDimension = 1400, quality = 0.85, maxBytes = 2 * 1024 * 1024, allowPdf = false } = {}) {
  if (!file) {
    throw new Error('No file selected.')
  }

  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif']
  const allowedExtRegex = allowPdf ? /\.(jpe?g|png|webp|avif|pdf)$/i : /\.(jpe?g|png|webp|avif)$/i
  if (allowPdf) {
    allowedTypes.push('application/pdf')
  }

  const hasValidMime = file.type && allowedTypes.includes(file.type.toLowerCase())
  const hasValidExt = allowedExtRegex.test(file.name || '')

  if (!hasValidMime && !hasValidExt) {
    throw new Error(
      allowPdf
        ? 'Please select a JPG, PNG, WebP, AVIF image, or PDF file.'
        : 'Please select a JPG, PNG, WebP, or AVIF photo.'
    )
  }

  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')
  const isAvif = file.type === 'image/avif' || /\.avif$/i.test(file.name || '')

  // Convert AVIF or resize larger images to crisp WebP; skip PDFs and small standard images
  if (isPdf || (!isAvif && file.size <= 450 * 1024)) {
    if (file.size > maxBytes) {
      throw new Error(`File is too large. Maximum size is ${Math.round(maxBytes / 1024 / 1024)} MB.`)
    }
    return file
  }

  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
    const targetWidth = Math.max(1, Math.round(bitmap.width * scale))
    const targetHeight = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight)
    bitmap.close()

    const outType = 'image/webp'
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, outType, quality))

    if (!blob) {
      return file
    }

    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'upload'
    const optimized = new File([blob], `${baseName}.webp`, { type: outType })

    if (optimized.size > maxBytes) {
      throw new Error(`Compressed image still exceeds ${Math.round(maxBytes / 1024 / 1024)} MB. Please choose a smaller file.`)
    }

    return optimized
  } catch (err) {
    if (err?.message?.includes('exceeds') || err?.message?.includes('Maximum')) {
      throw err
    }
    if (file.size > maxBytes) {
      throw new Error(`Image exceeds ${Math.round(maxBytes / 1024 / 1024)} MB. Please choose a smaller image.`)
    }
    return file
  }
}
