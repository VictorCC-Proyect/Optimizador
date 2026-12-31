// Puente con la app de iPhone (vibración, guardado, giro de pantalla). En el navegador usa alternativas.
const mh = typeof window !== 'undefined' && window.webkit?.messageHandlers?.alebria;
export const isNative = !!mh;
const post = (m) => { try { mh?.postMessage(m); } catch { /* sin puente */ } };
let on = true, last = 0;
export const setHaptics = (v) => { on = v; };
// tipos: light, medium, heavy, soft, rigid, select, success, warning, error
export function haptic(type = 'light', k = 1) {
  if (!on) return; const now = performance.now(); if (now - last < 28 && type !== 'success' && type !== 'error') return; last = now;
  if (mh) post({ t: 'haptic', type, k }); else if (navigator.vibrate) { try { navigator.vibrate({ light: 8, soft: 8, select: 5, medium: 16, rigid: 14, heavy: 28, success: [14, 40, 20], warning: [20, 40, 20], error: [30, 40, 30, 40, 30] }[type] || 10); } catch { /* sin permiso */ } }
}
export const orientation = (mode) => post({ t: 'orientation', mode }); // 'any' | 'portrait' | 'landscape'
export const nativeSave = (json) => post({ t: 'save', json });
export const keepAwake = (v) => post({ t: 'awake', on: v });
export const nativeReady = () => post({ t: 'ready' });
