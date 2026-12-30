// Paletas de alebrije: a = principal, b = segundo tono, c y d = acentos, e = línea clara, k = contorno.
export const PALETTES = {
  fiesta: { n: 'Fiesta', a: '#ff2d7e', b: '#8a2be8', c: '#ffc928', d: '#14d6c9', e: '#fff3c4', k: '#1c0b38' },
  turquesa: { n: 'Turquesa', a: '#0fb9b1', b: '#0b62c4', c: '#ff6b35', d: '#ffe45e', e: '#eafff7', k: '#06283d' },
  cempa: { n: 'Cempasúchil', a: '#ff8a00', b: '#e8314f', c: '#5b1fb0', d: '#ffe14d', e: '#fff6cf', k: '#2c0a3a' },
  jade: { n: 'Jade', a: '#18b86a', b: '#0a7d8c', c: '#ff4f9a', d: '#d8f34e', e: '#f3ffe0', k: '#04261f' },
  noche: { n: 'Noche', a: '#3b2bd6', b: '#0f1b6e', c: '#ff4fd8', d: '#22e0ff', e: '#d9f6ff', k: '#070a2b' },
  grana: { n: 'Grana', a: '#e0163e', b: '#7a0f4b', c: '#ffb01f', d: '#1fd6b5', e: '#ffeede', k: '#2a0614' },
  obsidiana: { n: 'Obsidiana', a: '#1b1830', b: '#322a5c', c: '#ff2fa0', d: '#19f0c8', e: '#fff06a', k: '#05040d' },
  oro: { n: 'Oro', a: '#f5b52a', b: '#c9571a', c: '#0e7c86', d: '#fff0b8', e: '#ffffff', k: '#3a1605' },
  coral: { n: 'Coral', a: '#ff7a6b', b: '#ff3d8b', c: '#2a7de1', d: '#ffe9a8', e: '#ffffff', k: '#3a0f2c' },
  hielo: { n: 'Hielo', a: '#e8f6ff', b: '#8fc7ff', c: '#4b3fe0', d: '#ff5fb0', e: '#17c3e6', k: '#16245c' },
  uva: { n: 'Uva', a: '#8d3cff', b: '#4a14a8', c: '#7dff5a', d: '#ffb3f3', e: '#fff7a8', k: '#1a0440' },
  nopal: { n: 'Nopal', a: '#7ac71e', b: '#2f8f2f', c: '#ff2f6d', d: '#ffd84a', e: '#fbffe1', k: '#0e2a0c' },
  ajolote: { n: 'Ajolote', a: '#ff9ec4', b: '#ff6aa5', c: '#c51e6b', d: '#7ff0e6', e: '#fff2f8', k: '#5a1238' },
  gris: { n: 'Gris', a: '#8f8a9c', b: '#5d586b', c: '#3f3b4a', d: '#b9b4c6', e: '#d8d4e4', k: '#26232f' },
};

// Repartos de patrones por zona del cuerpo.
export const STYLES = {
  clasico: { n: 'Clásico', body: ['mezcla', 10, 8], head: ['puntos', 22, 11], arm: ['zigzag', 7, 5], leg: ['escamas', 7, 5], tail: ['mezcla', 6, 9], ear: ['rayas', 4, 4], belly: ['petalos', 12, 6] },
  jaguar: { n: 'Rosetas', body: ['rosetas', 11, 6], head: ['rosetas', 17, 9], arm: ['rosetas', 6, 5], leg: ['rosetas', 6, 4], tail: ['rosetas', 5, 8], ear: ['liso', 4, 4], belly: ['puntos', 14, 8] },
  greca: { n: 'Grecas', body: ['greca', 10, 6], head: ['greca', 16, 9], arm: ['greca', 5, 4], leg: ['greca', 5, 4], tail: ['greca', 5, 8], ear: ['zigzag', 4, 4], belly: ['ondas', 6, 8] },
  selva: { n: 'Escamas', body: ['escamas', 12, 9], head: ['escamas', 20, 13], arm: ['escamas', 7, 6], leg: ['escamas', 7, 6], tail: ['escamas', 7, 12], ear: ['ondas', 4, 5], belly: ['mezcla', 10, 10] },
  viento: { n: 'Espirales', body: ['espiral', 7, 4], head: ['espiral', 12, 6], arm: ['ondas', 5, 6], leg: ['ondas', 5, 5], tail: ['espiral', 4, 6], ear: ['ondas', 3, 4], belly: ['espiral', 8, 5] },
  pluma: { n: 'Plumas', body: ['plumas', 11, 7], head: ['plumas', 18, 11], arm: ['plumas', 7, 6], leg: ['zigzag', 7, 6], tail: ['plumas', 6, 9], ear: ['rayas', 4, 4], belly: ['puntos', 12, 8] },
  tigre: { n: 'Rayas', body: ['rayas', 8, 8], head: ['rayas', 8, 9], arm: ['rayas', 5, 6], leg: ['rayas', 5, 5], tail: ['rayas', 5, 10], ear: ['liso', 4, 4], belly: ['puntos', 14, 8] },
};
