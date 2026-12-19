/**
 * 按需将苹果 HEIC/HEIF 照片转换为标准 JPEG File（仅实际遇到 HEIC 时动态加载 heic2any）。
 *
 * @param {File} file
 * @param {number} [quality=0.88]
 * @returns {Promise<File>}
 */
export const convertHeicFileIfNeeded = async (file, quality = 0.88) => {
  if (!file) return file;
  const lowerName = String(file.name || '').toLowerCase();
  const lowerType = String(file.type || '').toLowerCase();
  if (
    lowerName.endsWith('.heic') ||
    lowerName.endsWith('.heif') ||
    lowerType.includes('heic') ||
    lowerType.includes('heif')
  ) {
    try {
      const { default: heic2any } = await import('heic2any');
      const convertedBlob = await heic2any({ blob: file, toType: 'image/jpeg', quality });
      const convertedFile = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
      const outName = (file.name || 'photo.heic').replace(/\.(heic|heif)$/i, '.jpg');
      return new File([convertedFile], outName.endsWith('.jpg') ? outName : `${outName}.jpg`, {
        type: 'image/jpeg',
        lastModified: Date.now()
      });
    } catch (e) {
      console.error('HEIC conversion failed', e);
      const err = new Error('HEIC 照片过大或暂不支持直接解码，请使用手机相册另存为 JPG/PNG 后再上传。');
      err.cause = e;
      throw err;
    }
  }
  return file;
};

/**
 * 计算 html2canvas 安全缩放倍率，严格将离屏画布总像素限制在移动端 Safari/WebView 16.7M 安全上限以内，
 * 杜绝超长 A4 错题卷或长周报导出纯白空白图或 OOM 崩溃。
 *
 * @param {HTMLElement | null} element
 * @param {number} [desiredScale=2]
 * @param {number} [maxPixelArea=14000000]
 * @returns {number}
 */
export const computeSafeHtml2CanvasScale = (element, desiredScale = 2, maxPixelArea = 14000000) => {
  if (!element) return desiredScale;
  const w = Math.max(1, element.scrollWidth || element.offsetWidth || 1);
  const h = Math.max(1, element.scrollHeight || element.offsetHeight || 1);
  const area = w * h;
  if (area * desiredScale * desiredScale <= maxPixelArea) {
    return desiredScale;
  }
  const safeScale = Math.sqrt(maxPixelArea / area);
  return Math.max(1, Math.min(desiredScale, Number(safeScale.toFixed(2))));
};

/**
 * Compress image file, with lazy on-demand HEIC to JPEG conversion support.
 * 按需动态加载 heic2any（~1.32MB），仅在用户实际上传 .heic/.heif 照片时加载，彻底解放首屏主包体积。
 * 
 * @param {File} file 
 * @param {number} maxWidth 
 * @param {number} maxHeight 
 * @param {number} quality 
 * @returns {Promise<File>}
 */
export const compressImage = async (file, maxWidth = 1600, maxHeight = 1600, quality = 0.88) => {
  const imageFile = await convertHeicFileIfNeeded(file, quality);
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(imageFile);
    const img = new Image();
    img.src = objectUrl;
    
    img.onload = () => {
      let { width, height } = img;
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width *= ratio; height *= ratio;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      
      const isPng = imageFile.type === 'image/png';
      const outputType = isPng ? 'image/webp' : 'image/jpeg';
      const outputExtension = isPng ? '.webp' : '.jpg';
      const newName = (imageFile.name || 'image').replace(/\.[^/.]+$/, "") + outputExtension;
      
      canvas.toBlob((blob) => {
        URL.revokeObjectURL(objectUrl);
        resolve(blob ? new File([blob], newName, { type: outputType, lastModified: Date.now() }) : imageFile);
      }, outputType, quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(imageFile);
    };
  });
};

/**
 * 错题原图自适应四级阶梯压缩：
 * 避免高纹理/阴影试卷图因单次压缩超过服务端 450KB 阈值被静默丢弃成“无图几何盲题”，
 * 同时将错题配图控制在 <= 240KB Base64 高清可读区间，大幅提速错题本与 A4 卷加载。
 *
 * @param {string} srcUrl - data:image/* 或 blob: URL
 * @param {number} [maxChars=240000] - 目标 Base64 字符串最大字符数
 * @returns {Promise<string>}
 */
export const compressImageDataUrlForArchive = (srcUrl, maxChars = 240000) => {
  if (!srcUrl || typeof srcUrl !== 'string') return Promise.resolve('');
  if (srcUrl.startsWith('data:image/') && srcUrl.length <= maxChars) {
    return Promise.resolve(srcUrl);
  }
  if (!srcUrl.startsWith('data:image/') && !srcUrl.startsWith('blob:')) {
    return Promise.resolve('');
  }
  const steps = [
    { maxDim: 960, quality: 0.72 },
    { maxDim: 820, quality: 0.60 },
    { maxDim: 680, quality: 0.50 },
    { maxDim: 560, quality: 0.42 }
  ];
  return new Promise((resolve) => {
    const imgEl = new Image();
    imgEl.onload = () => {
      try {
        const w0 = imgEl.naturalWidth || imgEl.width || 1;
        const h0 = imgEl.naturalHeight || imgEl.height || 1;
        let smallest = '';
        for (const step of steps) {
          const scale = Math.min(1, step.maxDim / Math.max(w0, h0));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(w0 * scale));
          canvas.height = Math.max(1, Math.round(h0 * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
          const candidate = canvas.toDataURL('image/jpeg', step.quality);
          if (!smallest || candidate.length < smallest.length) {
            smallest = candidate;
          }
          if (candidate.length <= maxChars) {
            resolve(candidate);
            return;
          }
        }
        // 极端复杂图像仍放宽到服务端安全上限（420KB）内保底留图，绝不无故丢图
        resolve(smallest && smallest.length <= 420000 ? smallest : '');
      } catch {
        resolve('');
      }
    };
    imgEl.onerror = () => resolve('');
    imgEl.src = srcUrl;
  });
};
