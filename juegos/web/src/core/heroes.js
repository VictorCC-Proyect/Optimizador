// El alebrije del jugador (se diseña en el Taller y sale en casi todos los juegos).
import { save } from './save.js';
export const DEFAULT = { head: 'jaguar', palette: 'fiesta', style: 'clasico', tail: 'gato', wings: 'ave', eyes: 'normal' };
export const heroRaw = () => ({ ...DEFAULT, ...(save.d.hero || {}) });
// Configuración lista para construir el personaje
export function heroCfg(x = {}) { const h = heroRaw(), c = { head: h.head, palette: h.palette, style: h.style, tail: h.tail, ...x }; if (h.wings && h.wings !== 'none' && x.wings === undefined) c.wings = h.wings; if (x.wings === null) delete c.wings; if (h.eyes === 'brillo') c.eyes = { glow: 0.9 }; else if (h.eyes === 'reptil') c.eyes = { slit: 0.8 }; else if (h.eyes === 'grandes') c.eyes = { size: 0.95, pupil: 0.5 }; return c; }
export const heroName = () => save.d.hero?.name || 'Copal';
