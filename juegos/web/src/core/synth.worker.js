// Calcula los sonidos en segundo plano para no trabar el juego.
import { INST, DRUM, SFX, mtof, syllable } from './synth.js';
export function render(kind, name, arg) { return kind === 'i' ? INST[name](mtof(arg)) : kind === 'd' ? DRUM[name]() : kind === 'v' ? syllable(arg, name) : SFX[name](); }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = (e) => { const { id, kind, name, arg } = e.data; let b; try { b = render(kind, name, arg); } catch { b = new Float32Array(1); } self.postMessage({ id, b }, [b.buffer]); };
