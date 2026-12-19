const crypto = require('crypto');
const { fetchWithKeyRotation, buildChatURL } = require('./embedding');
const { ProxyAgent, fetch: undiciFetch, WebSocket: UndiciWebSocket } = require('undici');
const { proxyUrl } = require('../config');
const logger = require('./logger');

const proxyAgent = proxyUrl ? new ProxyAgent(proxyUrl) : null;
const ttsCache = new Map();
const MAX_CACHE_SIZE = 300;
const MAX_CACHE_BYTES = 64 * 1024 * 1024; // 64 MB 音频缓存字节硬上限，防止大 WAV 缓存触发 OOM
let ttsCacheBytes = 0;

const SAFE_EDGE_VOICE_RE = /^(?:zh-CN|zh-HK|zh-TW|en-US|en-GB)-[A-Za-z0-9]{2,32}Neural$/;

function sanitizeEdgeVoice(rawVoice, isEnglishDominant) {
  const candidate = String(rawVoice || '').trim();
  if (isEnglishDominant) {
    if (SAFE_EDGE_VOICE_RE.test(candidate) && candidate.startsWith('en-')) {
      return candidate;
    }
    return 'en-US-JennyNeural';
  }
  if (SAFE_EDGE_VOICE_RE.test(candidate)) {
    return candidate;
  }
  return 'zh-CN-XiaoxiaoNeural';
}

function escapeXmlForSsml(raw) {
  return String(raw || '')
    // 剔除 XML 1.0 禁止的控制字符 0x00-0x08, 0x0B, 0x0C, 0x0E-0x1F
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function putTtsCache(key, buf) {
  if (!buf || !buf.length) return;
  if (buf.length > MAX_CACHE_BYTES / 4) return; // 单条音频超过 16 MB 不入内存缓存
  if (ttsCache.has(key)) {
    const old = ttsCache.get(key);
    ttsCacheBytes = Math.max(0, ttsCacheBytes - (old?.length || 0));
    ttsCache.delete(key);
  }
  while (ttsCache.size >= MAX_CACHE_SIZE || (ttsCacheBytes + buf.length > MAX_CACHE_BYTES && ttsCache.size > 0)) {
    const oldestKey = ttsCache.keys().next().value;
    const oldestBuf = ttsCache.get(oldestKey);
    ttsCacheBytes = Math.max(0, ttsCacheBytes - (oldestBuf?.length || 0));
    ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, buf);
  ttsCacheBytes += buf.length;
}

function getTtsCacheStats() {
  return { entries: ttsCache.size, bytes: ttsCacheBytes, maxBytes: MAX_CACHE_BYTES };
}

function splitIntoPunctuationChunks(text, maxLen = 120) {
  const sentences = text.match(/[^。！？；\n\r]+[。！？；\n\r]?/g) || [text];
  const chunks = [];
  let current = '';
  for (const s of sentences) {
    if ((current + s).length <= maxLen) {
      current += s;
    } else {
      if (current) chunks.push(current.trim());
      if (s.length > maxLen) {
        for (let i = 0; i < s.length; i += maxLen) {
          chunks.push(s.slice(i, i + maxLen).trim());
        }
        current = '';
      } else {
        current = s;
      }
    }
  }
  if (current && current.trim()) chunks.push(current.trim());
  return chunks.filter(Boolean);
}

/**
 * Edge-TTS: Ultra-realistic Microsoft Neural Voice Synthesis
 * Voices:
 * - zh-CN-XiaoxiaoNeural (温柔亲和女名师，低中年级首选)
 * - zh-CN-YunxiNeural (阳光活力男名师，初中首选)
 * - zh-CN-YunjianNeural (稳重成熟男名师)
 */
async function synthesizeViaEdge(text, voice = 'zh-CN-XiaoxiaoNeural') {
  const WebSocketImpl = (typeof globalThis.WebSocket !== 'undefined') ? globalThis.WebSocket : UndiciWebSocket;
  if (!WebSocketImpl) {
    throw new Error('WebSocket not available in runtime');
  }

  const TRUSTED_TOKEN = (process.env.EDGE_TTS_TRUSTED_TOKEN || '6A5AA1D4EA654B9B83E9285E2AB480F4').trim();
  const connId = crypto.randomUUID().replace(/-/g, '');
  const wsUrl = `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${TRUSTED_TOKEN}&ConnectionId=${connId}`;

  // 自动语种识别：英文主体文本放行并使用纯正 en-US 神经音色，彻底消除云端朗读英语锁死中式发音
  const latinChars = (String(text || '').match(/[A-Za-z]/g) || []).length;
  const cjkChars = (String(text || '').match(/[\u4e00-\u9fa5]/g) || []).length;
  const isEnglishDominant = latinChars > 8 && latinChars > cjkChars * 1.5;

  const selectedEdgeVoice = sanitizeEdgeVoice(voice, isEnglishDominant);
  const ssmlLang = selectedEdgeVoice.startsWith('en-') ? 'en-US' : 'zh-CN';

  return new Promise((resolve, reject) => {
    let ws;
    let timer = null;
    const audioChunks = [];
    let isFinished = false;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (ws) {
        try { ws.close(); } catch (e) {}
      }
    };

    timer = setTimeout(() => {
      if (!isFinished) {
        isFinished = true;
        cleanup();
        reject(new Error('Edge TTS timeout (3500ms)'));
      }
    }, 3500);

    try {
      ws = new WebSocketImpl(wsUrl, {
        headers: {
          'Pragma': 'no-cache',
          'Cache-Control': 'no-cache',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0',
          'Origin': 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold'
        }
      });
    } catch (e) {
      cleanup();
      return reject(e);
    }

    ws.onopen = () => {
      const configMsg = `Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`;
      ws.send(configMsg);

      const reqId = crypto.randomUUID().replace(/-/g, '');
      const escapedText = escapeXmlForSsml(text);
      const ssmlMsg = `X-RequestId:${reqId}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${ssmlLang}'><voice name='${selectedEdgeVoice}'><prosody rate='+4%' pitch='+0Hz'>${escapedText}</prosody></voice></speak>`;
      ws.send(ssmlMsg);
    };

    ws.onmessage = async (event) => {
      const data = event.data;
      if (typeof data === 'string') {
        if (data.includes('Path:turn.end')) {
          if (!isFinished) {
            isFinished = true;
            cleanup();
            if (audioChunks.length > 0) {
              resolve(Buffer.concat(audioChunks));
            } else {
              reject(new Error('Edge TTS received empty audio'));
            }
          }
        }
      } else {
        let buf;
        if (Buffer.isBuffer(data)) {
          buf = data;
        } else if (data instanceof ArrayBuffer) {
          buf = Buffer.from(data);
        } else if (data && data.arrayBuffer) {
          buf = Buffer.from(await data.arrayBuffer());
        }
        if (buf && buf.length > 2) {
          const headerLen = buf.readUInt16BE(0);
          if (buf.length > 2 + headerLen) {
            const audioData = buf.subarray(2 + headerLen);
            audioChunks.push(audioData);
          }
        }
      }
    };

    ws.onerror = (err) => {
      if (!isFinished) {
        isFinished = true;
        cleanup();
        reject(err || new Error('Edge TTS WebSocket error'));
      }
    };

    ws.onclose = () => {
      if (!isFinished) {
        isFinished = true;
        cleanup();
        if (audioChunks.length > 0) {
          resolve(Buffer.concat(audioChunks));
        } else {
          reject(new Error('Edge TTS closed prematurely'));
        }
      }
    };
  });
}

async function synthesizeViaGoogle(text) {
  const chunks = splitIntoPunctuationChunks(text, 120);
  if (chunks.length === 0) return Buffer.alloc(0);

  const latinChars = (String(text || '').match(/[A-Za-z]/g) || []).length;
  const cjkChars = (String(text || '').match(/[\u4e00-\u9fa5]/g) || []).length;
  const tl = (latinChars > 8 && latinChars > cjkChars * 1.5) ? 'en' : 'zh-CN';

  const fetchChunk = async (chunk) => {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=${tl}&client=tw-ob`;
    const opts = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      signal: AbortSignal.timeout(15000)
    };
    if (proxyAgent) opts.dispatcher = proxyAgent;
    const res = await undiciFetch(url, opts);
    if (!res.ok) throw new Error(`Google TTS failed with status ${res.status}`);
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  };

  const buffers = await Promise.all(chunks.map(fetchChunk));
  return Buffer.concat(buffers);
}

/**
 * Basic translation of LaTeX math formulas to spoken Chinese
 */
function translateMathToChinese(formula) {
  let f = String(formula).trim();

  // Basic LaTeX commands translation
  f = f.replace(/\\frac\s*\{\s*([^{}]+)\s*\}\s*\{\s*([^{}]+)\s*\}/g, '$2分之$1'); // \frac{a}{b} -> b分之a
  f = f.replace(/\\sqrt\s*\{\s*([^{}]+)\s*\}/g, '根号下$1'); // \sqrt{a} -> 根号下a
  f = f.replace(/([a-zA-Z0-9]+)\^\{\s*([^{}]+)\s*\}/g, '$1的$2次方'); // x^{2} -> x的2次方
  f = f.replace(/([a-zA-Z0-9]+)\^([a-zA-Z0-9]+)/g, '$1的$2次方'); // x^2 -> x的2次方

  // Standard math symbols to Chinese words
  const symbolMap = {
    '\\pm': '正负',
    '\\alpha': '阿尔法',
    '\\beta': '贝塔',
    '\\gamma': '伽马',
    '\\delta': '德尔塔',
    '\\Delta': '德尔塔',
    '\\theta': '西塔',
    '\\pi': '派',
    '\\lambda': '兰姆达',
    '\\omega': '欧米伽',
    '\\infty': '无穷大',
    '\\neq': '不等于',
    '\\approx': '约等于',
    '\\le': '小于等于',
    '\\ge': '大于等于',
    '\\leq': '小于等于',
    '\\geq': '大于等于',
    '\\times': '乘以',
    '\\div': '除以',
    '\\cdot': '乘以',
    '\\dots': '等等',
    '\\quad': ' ',
    '\\qquad': ' ',
    '\\left': '',
    '\\right': '',
    '\\{': '',
    '\\}': '',
    '\\_': '_',
    '\\%': '百分之',
    '+': '加',
    '-': '减',
    '*': '乘',
    '/': '除以',
    '=': '等于',
    '<': '小于',
    '>': '大于',
    '\\triangle': '三角形',
    '\\angle': '角',
    '\\cong': '全等于',
    '\\sim': '相似于',
    '\\parallel': '平行于',
    '\\perp': '垂直于',
    '\\odot': '圆',
    '\\circ': '度',
    '\\degree': '度',
    '\\because': '因为',
    '\\therefore': '所以',
    '\\subset': '包含于',
    '\\supset': '包含',
    '\\in': '属于',
    '\\notin': '不属于',
    '\\cup': '并集',
    '\\cap': '交集',
    // Semantic math functions — translate before the blanket \\[a-zA-Z]+ sweep
    '\\sin': '正弦',
    '\\cos': '余弦',
    '\\tan': '正切',
    '\\cot': '余切',
    '\\sec': '正割',
    '\\csc': '余割',
    '\\log': '对数',
    '\\ln': '自然对数',
    '\\lim': '极限',
    '\\sum': '求和',
    '\\prod': '连乘',
    '\\int': '积分',
    '\\oint': '环路积分',
  };

  for (const [sym, word] of Object.entries(symbolMap)) {
    f = f.split(sym).join(' ' + word + ' ');
  }

  // Remove residual LaTeX commands (those not in symbolMap above)
  f = f.replace(/\\[a-zA-Z]+/g, ' ');
  f = f.replace(/[{}]/g, ' ');

  // Standardize spaces
  return f.replace(/\s+/g, ' ').trim();
}

function removeCodeBlocks(text) {
  if (!text || !text.includes('```')) return text;
  const parts = text.split('```');
  let result = '';
  // If parts length is even, it means ``` count is odd (unclosed last block)
  const isUnclosed = (parts.length % 2 === 0);
  const limit = isUnclosed ? parts.length - 1 : parts.length;
  
  for (let i = 0; i < limit; i += 2) {
    result += parts[i];
  }
  
  // If there is an unclosed block, keep the final part as plain text instead of discarding it
  if (isUnclosed) {
    result += parts[parts.length - 1];
  }
  return result;
}

/**
 * Strips markdown and translates LaTeX to natural spoken Chinese for TTS
 */
function cleanTextForTTS(text) {
  if (!text) return '';
  let cleaned = String(text);

  // 1 & 2. Remove all code blocks (Mermaid and others) via safe split utility (removes ReDoS risk)
  cleaned = removeCodeBlocks(cleaned);

  // 3. Remove illustrations like [插图：xxx] or [插图] and IPA phonetic symbols /ˈθɪŋk/
  cleaned = cleaned.replace(/\[插图[：:][^\]]*\]/g, '');
  cleaned = cleaned.replace(/\[插图\]/g, '');
  cleaned = cleaned.replace(/\/[^/\n]{1,36}[ˈˌɑɔɜæʌəɪʊθðʃʒŋ][^/\n]{0,36}\//g, ' ');
  cleaned = cleaned.replace(/\[[^\]\n]{1,36}[ˈˌɑɔɜæʌəɪʊθðʃʒŋ][^\]\n]{0,36}\]/g, ' ');

  // 4. Handle LaTeX formulas translation to natural speech
  // Replace block formulas \[ ... \]
  cleaned = cleaned.replace(/\\\[[\s\S]*?\\\]/g, (match) => {
    const formula = match.slice(2, -2);
    return ' ' + translateMathToChinese(formula) + ' ';
  });

  // Replace inline formulas \( ... \)
  cleaned = cleaned.replace(/\\\([\s\S]*?\\\)/g, (match) => {
    const formula = match.slice(2, -2);
    return ' ' + translateMathToChinese(formula) + ' ';
  });

  // Replace residual $ or $$
  cleaned = cleaned.replace(/\$\$([\s\S]*?)\$\$/g, (match, formula) => {
    return ' ' + translateMathToChinese(formula) + ' ';
  });
  cleaned = cleaned.replace(/\$([^$]+)\$/g, (match, formula) => {
    return ' ' + translateMathToChinese(formula) + ' ';
  });

  // 5. Clean up markdown text markers
  cleaned = cleaned.replace(/#{1,6}\s+/g, '');            // Headers
  cleaned = cleaned.replace(/\*\*([^*]+)\*\*/g, '$1');    // Bold
  cleaned = cleaned.replace(/\*([^*]+)\*/g, '$1');        // Italic
  cleaned = cleaned.replace(/__([^_]+)__/g, '$1');        // Bold __
  cleaned = cleaned.replace(/_([^_]+)_/g, '$1');          // Italic _
  cleaned = cleaned.replace(/-\s+/g, '');                 // List bullets
  cleaned = cleaned.replace(/^\d+\.\s+/gm, '');           // Numbered lists
  cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'); // Links

  // 6. Remove standard Emojis
  cleaned = cleaned.replace(/[\u{1F300}-\u{1F9FF}]/gu, '');
  cleaned = cleaned.replace(/[\u{2600}-\u{26FF}]/gu, '');
  cleaned = cleaned.replace(/[\u{2700}-\u{27BF}]/gu, '');
  cleaned = cleaned.replace(/[\u{1F600}-\u{1F64F}]/gu, '');

  // 7. Flatten multiple spaces and newlines
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  // 8. Cap text length for TTS (avoid very long synthesis jobs)
  return cleaned.slice(0, 1500);
}

/**
 * Map Edge TTS voice names to Gemini TTS voice names.
 * Gemini TTS supports Zephyr, Puck, Charon, Kore, Fenrir, Leda, Orus, Aoede etc.
 * For Chinese education context we pick warm, clear voices.
 */
function mapVoiceToGemini(edgeVoice) {
  // zh-CN-XiaoxiaoNeural = young female → Kore (warm, bright)
  // zh-CN-YunxiNeural    = young male   → Puck (upbeat, clear)
  if (edgeVoice && edgeVoice.includes('Yunxi')) return 'Puck';
  return 'Kore'; // default: female tutor voice
}

/**
 * Convert raw PCM (e.g. 24000Hz 16-bit mono) into a valid playable RIFF WAV buffer
 */
function pcmToWav(pcmBuffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = pcmBuffer.length;
  const headerSize = 44;
  const wavBuffer = Buffer.alloc(headerSize + dataSize);

  // RIFF header
  wavBuffer.write('RIFF', 0);
  wavBuffer.writeUInt32LE(36 + dataSize, 4);
  wavBuffer.write('WAVE', 8);

  // fmt subchunk
  wavBuffer.write('fmt ', 12);
  wavBuffer.writeUInt32LE(16, 16); // subchunk size (16 for PCM)
  wavBuffer.writeUInt16LE(1, 20);  // format: 1 (PCM)
  wavBuffer.writeUInt16LE(numChannels, 22);
  wavBuffer.writeUInt32LE(sampleRate, 24);
  wavBuffer.writeUInt32LE(byteRate, 28);
  wavBuffer.writeUInt16LE(blockAlign, 32);
  wavBuffer.writeUInt16LE(bitsPerSample, 34);

  // data subchunk
  wavBuffer.write('data', 36);
  wavBuffer.writeUInt32LE(dataSize, 40);

  // Payload
  pcmBuffer.copy(wavBuffer, 44);
  return wavBuffer;
}

/**
 * Synthesize text to WAV audio using Gemini TTS API.
 * Uses gemini-2.5-flash-preview-tts with fallback to gemini-3.1-flash-tts-preview.
 * Converts raw PCM response to standard playable WAV with 44-byte RIFF header.
 *
 * @param {string} rawText
 * @param {string} voice  - Edge-style voice name (mapped internally to Gemini voice)
 * @returns {Promise<Buffer>}
 */
async function synthesizeSpeech(rawText, voice = 'zh-CN-XiaoxiaoNeural', clientGeminiKey = null, profileId = 'default') {
  const text = cleanTextForTTS(rawText);
  if (!text) {
    logger.info('[TTS] Text is empty after cleaning, returning empty buffer');
    const emptyBuf = Buffer.alloc(0);
    emptyBuf.contentType = 'audio/mp3';
    return emptyBuf;
  }

  const cacheKey = crypto.createHash('md5').update(`${voice}:${text}`).digest('hex');
  if (ttsCache.has(cacheKey)) {
    const hit = ttsCache.get(cacheKey);
    // LRU 刷新最近访问顺序
    ttsCache.delete(cacheKey);
    ttsCache.set(cacheKey, hit);
    logger.info(`[TTS] Cache hit for: "${text.substring(0, 25)}..."`);
    return hit;
  }

  // Tier 1: Microsoft Edge Neural TTS (Natural, emotional, high-fidelity)
  try {
    const edgeMp3Buffer = await synthesizeViaEdge(text, voice);
    if (edgeMp3Buffer && edgeMp3Buffer.length > 0) {
      edgeMp3Buffer.contentType = 'audio/mp3';
      putTtsCache(cacheKey, edgeMp3Buffer);
      logger.info(`[TTS] Edge Neural TTS synthesized ${edgeMp3Buffer.length} bytes MP3 (voice: ${voice}) for: "${text.substring(0, 30)}..."`);
      return edgeMp3Buffer;
    }
  } catch (err) {
    logger.warn(`[TTS] Edge Neural TTS failed (${err.message}), falling back to Google TTS...`);
  }

  // Tier 2: Google Speech TTS (Fallback)
  try {
    const mp3Buffer = await synthesizeViaGoogle(text);
    if (mp3Buffer && mp3Buffer.length > 0) {
      mp3Buffer.contentType = 'audio/mp3';
      putTtsCache(cacheKey, mp3Buffer);
      logger.info(`[TTS] Google Speech TTS synthesized ${mp3Buffer.length} bytes MP3 for: "${text.substring(0, 30)}..."`);
      return mp3Buffer;
    }
  } catch (err) {
    logger.warn(`[TTS] Google Speech TTS failed (${err.message}), falling back to Gemini TTS...`);
  }

  // Tier 3: Gemini Audio TTS (Fallback)
  const geminiVoice = mapVoiceToGemini(voice);

  const TTS_CANDIDATE_MODELS = ['gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
  const buildTtsURL = (modelName) =>
    `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

  const requestHeaders = { 'Content-Type': 'application/json' };
  if (clientGeminiKey && typeof clientGeminiKey === 'string' && clientGeminiKey.trim()) {
    requestHeaders['x-gemini-api-key'] = clientGeminiKey.trim();
  }

  let lastError = null;
  for (const modelName of TTS_CANDIDATE_MODELS) {
    try {
      const response = await fetchWithKeyRotation(buildTtsURL, {
        method: 'POST',
        profileId,
        headers: requestHeaders,
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Please read the following text aloud verbatim: ' + text }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: geminiVoice }
              }
            }
          }
        })
      }, 2, 25000, modelName, true);

      const data = await response.json();

      if (data.error) {
        throw new Error(data.error.message || JSON.stringify(data.error));
      }

      // Extract base64-encoded audio from response
      const inlineData = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const audioData = inlineData?.data;
      if (!audioData) {
        throw new Error('No audio data in Gemini TTS response');
      }

      let sampleRate = 24000;
      if (inlineData?.mimeType && inlineData.mimeType.includes('rate=')) {
        const match = inlineData.mimeType.match(/rate=(\d+)/);
        if (match && match[1]) sampleRate = parseInt(match[1], 10);
      }

      const pcmBuffer = Buffer.from(audioData, 'base64');
      const wavBuffer = pcmToWav(pcmBuffer, sampleRate, 1, 16);
      wavBuffer.contentType = 'audio/wav';
      putTtsCache(cacheKey, wavBuffer);
      logger.info(`[TTS] Gemini TTS synthesized ${wavBuffer.length} bytes (model: ${modelName}, voice: ${geminiVoice}, rate: ${sampleRate})`);
      return wavBuffer;

    } catch (err) {
      lastError = err;
      logger.warn(`[TTS] Model ${modelName} synthesis failed: ${err.message}, trying next model...`);
    }
  }

  logger.error('[TTS] All TTS models failed:', lastError?.message);
  throw lastError || new Error('TTS synthesis failed for all models');
}

module.exports = {
  synthesizeSpeech,
  cleanTextForTTS,
  translateMathToChinese,
  pcmToWav,
  putTtsCache,
  getTtsCacheStats,
  sanitizeEdgeVoice,
  escapeXmlForSsml
};

