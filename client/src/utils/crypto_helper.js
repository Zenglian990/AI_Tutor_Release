// 纯原生零依赖编码混淆（彻底移除首屏整包 crypto-js，显著压缩主包体积）
// [SECURITY NOTE]: Frontend static obfuscation is not encryption against XSS;
// we use standard Base64 UTF-8 encoding for shoulder-surfing obfuscation.

function toBase64Utf8(str) {
  if (typeof btoa !== 'undefined') {
    return btoa(encodeURIComponent(str));
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(encodeURIComponent(str), 'utf8').toString('base64');
  }
  return str;
}

function fromBase64Utf8(b64Str) {
  if (typeof atob !== 'undefined') {
    return decodeURIComponent(atob(b64Str));
  }
  if (typeof Buffer !== 'undefined') {
    return decodeURIComponent(Buffer.from(b64Str, 'base64').toString('utf8'));
  }
  return '';
}

export const encryptData = (data) => {
  if (!data) return '';
  try {
    return 'b64:' + toBase64Utf8(String(data));
  } catch (err) {
    console.error('Encoding failed', err);
    return '';
  }
};

export const decryptData = (cipherText) => {
  if (!cipherText) return '';
  if (typeof cipherText !== 'string') return '';

  if (cipherText.startsWith('b64:')) {
    try {
      return fromBase64Utf8(cipherText.substring(4));
    } catch {
      return '';
    }
  }

  // 非 b64: 前缀的远古遗留密文返回空串，引导客户端安全重新初始化，避免拉入整包 crypto-js
  return '';
};
