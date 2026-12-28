export type AspectPreset = 'landscape' | 'square' | 'banner' | 'portrait';

const ASPECT_DIMENSIONS: Record<AspectPreset, { width: number; height: number }> = {
  landscape: { width: 1200, height: 630 },
  square: { width: 1024, height: 1024 },
  banner: { width: 1410, height: 600 },
  portrait: { width: 720, height: 1280 },
};

/**
 * Center-crops and resizes an image File to the target aspect preset using Canvas.
 * Falls back to the original file if decoding fails.
 */
export async function resizeImageToAspect(file: File, preset: AspectPreset): Promise<File> {
  if (!file || !file.type.startsWith('image/')) return file;
  const { width: targetW, height: targetH } = ASPECT_DIMENSIONS[preset];
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);

    const imgRatio = img.width / img.height;
    const targetRatio = targetW / targetH;
    let drawW: number;
    let drawH: number;
    let offsetX: number;
    let offsetY: number;

    if (imgRatio > targetRatio) {
      drawH = targetH;
      drawW = targetH * imgRatio;
      offsetX = (targetW - drawW) / 2;
      offsetY = 0;
    } else {
      drawW = targetW;
      drawH = targetW / imgRatio;
      offsetX = 0;
      offsetY = (targetH - drawH) / 2;
    }

    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
    );
    if (!blob) return file;

    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'upload';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
