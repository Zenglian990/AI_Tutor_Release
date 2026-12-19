import { useEffect, useRef } from 'react';

// 模块级引用计数与弹窗栈：支持多层叠加弹窗（如考场 + 草稿纸）的 Body 滚动锁、栈顶 Escape 关闭与 Web 历史返回拦截
let openModalLockCount = 0;
let savedBodyOverflow = '';
let modalSeqCounter = 0;
let ignoredPopStateCount = 0;
const modalEscapeStack = [];

function invokeSafeClose(entry) {
  if (!entry) return false;
  if (typeof entry.beforeClose === 'function') {
    try {
      const allowed = entry.beforeClose();
      if (allowed === false) return false;
    } catch {
      return false;
    }
  }
  if (typeof entry.onClose === 'function') {
    entry.onClose();
    return true;
  }
  return false;
}

/**
 * 供 Android 硬件/手势返回键优先按栈顶顺序关闭最上层弹窗（含所有二级子弹窗）
 * @returns {boolean} 是否命中并消费了栈顶弹窗
 */
export function closeTopModal() {
  if (modalEscapeStack.length === 0) return false;
  const topEntry = modalEscapeStack[modalEscapeStack.length - 1];
  if (!topEntry) return false;
  invokeSafeClose(topEntry);
  return true;
}

function handleGlobalKeyDown(e) {
  if (e.key !== 'Escape') return;
  if (modalEscapeStack.length === 0) return;
  const topEntry = modalEscapeStack[modalEscapeStack.length - 1];
  if (topEntry && topEntry.closeOnEscape !== false) {
    e.stopPropagation();
    invokeSafeClose(topEntry);
  }
}

function handleGlobalPopState() {
  if (ignoredPopStateCount > 0) {
    ignoredPopStateCount -= 1;
    return;
  }
  if (modalEscapeStack.length === 0) return;
  const topEntry = modalEscapeStack[modalEscapeStack.length - 1];
  if (!topEntry || topEntry.interceptBack === false) return;
  topEntry.closedViaPopState = true;
  const closed = invokeSafeClose(topEntry);
  if (!closed && typeof window !== 'undefined' && window.history?.pushState) {
    topEntry.closedViaPopState = false;
    // 二次确认取消关闭（如考场防误退），恢复拦截历史栈条目
    try {
      window.history.pushState({ ...(window.history.state || {}), __aiTutorModal: topEntry.id }, '');
    } catch {}
  }
}

/**
 * 通用弹窗行为 Hook：
 * 1. 引用计数 Body 滚动锁，防止底层页面穿透滚动且关掉上层弹窗时不误解底层锁；
 * 2. 仅栈顶弹窗响应 Escape 键与移动端浏览器返回手势（popstate）；
 * 3. 支持 beforeClose() 二次确认拦截（如考场防丢卷）；
 * 4. 返回标准无障碍 dialog 属性（role="dialog" aria-modal="true" aria-label）。
 */
export function useModalBehavior(isOpen, onClose, options = {}) {
  const {
    closeOnEscape = true,
    lockScroll = true,
    interceptBack = true,
    beforeClose = null,
    label = ''
  } = options;
  const onCloseRef = useRef(onClose);
  const beforeCloseRef = useRef(beforeClose);
  onCloseRef.current = onClose;
  beforeCloseRef.current = beforeClose;

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;

    if (lockScroll) {
      if (openModalLockCount === 0) {
        savedBodyOverflow = document.body.style.overflow || '';
        document.body.style.overflow = 'hidden';
      }
      openModalLockCount += 1;
    }

    const modalId = `m_${++modalSeqCounter}`;
    const shouldTrackStack = closeOnEscape || interceptBack;
    const entry = shouldTrackStack
      ? {
          id: modalId,
          closeOnEscape,
          interceptBack,
          closedViaPopState: false,
          beforeClose: () => (beforeCloseRef.current ? beforeCloseRef.current() : true),
          onClose: () => onCloseRef.current && onCloseRef.current()
        }
      : null;

    let pushedHistory = false;
    if (entry) {
      if (modalEscapeStack.length === 0) {
        window.addEventListener('keydown', handleGlobalKeyDown);
        window.addEventListener('popstate', handleGlobalPopState);
      }
      modalEscapeStack.push(entry);
      // 仅在纯 Web 浏览器环境（非 jsdom 且非 Capacitor 原生容器）压入历史哨兵；
      // 原生 Android APK 由 CapApp.addListener('backButton') -> closeTopModal() 单路径消费，避免双重 history.back() 竞态连关底层弹窗
      const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
      const isNativeCap = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
      if (interceptBack && !isJsdom && !isNativeCap && typeof window !== 'undefined' && window.history?.pushState) {
        try {
          window.history.pushState({ ...(window.history.state || {}), __aiTutorModal: modalId }, '');
          pushedHistory = true;
        } catch {}
      }
    }

    return () => {
      if (entry) {
        const idx = modalEscapeStack.indexOf(entry);
        if (idx !== -1) modalEscapeStack.splice(idx, 1);
        if (modalEscapeStack.length === 0) {
          window.removeEventListener('keydown', handleGlobalKeyDown);
          window.removeEventListener('popstate', handleGlobalPopState);
        }
        if (pushedHistory && !entry.closedViaPopState && typeof window !== 'undefined' && window.history?.state?.__aiTutorModal === modalId) {
          // 主动点 X / Esc 关闭时对称回退该历史哨兵，避免反复开关弹窗造成侧滑返回栈堆积
          try {
            ignoredPopStateCount += 1;
            window.history.back();
            setTimeout(() => {
              if (ignoredPopStateCount > 0) ignoredPopStateCount -= 1;
            }, 260);
          } catch {
            if (ignoredPopStateCount > 0) ignoredPopStateCount -= 1;
          }
        }
      }
      if (lockScroll) {
        openModalLockCount = Math.max(0, openModalLockCount - 1);
        if (openModalLockCount === 0) {
          document.body.style.overflow = savedBodyOverflow;
        }
      }
    };
  }, [isOpen, closeOnEscape, lockScroll, interceptBack]);

  return {
    role: 'dialog',
    'aria-modal': 'true',
    ...(label ? { 'aria-label': label } : {})
  };
}

export default useModalBehavior;
