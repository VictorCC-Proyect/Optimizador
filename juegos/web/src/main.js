import * as THREE from 'three';
import { App } from './core/app.js';
import { Scene } from './core/scene.js';
import { Character } from './gfx/character.js';
import * as PR from './gfx/props.js';
import * as SC from './gfx/sculpt.js';
import { World } from './games/color/world.js';
import { place } from './games/color/place.js';
class Lab extends Scene { async load(p) { const t0 = performance.now(); this.light({ sky: 'dia', dir: [0.45, 0.62, 0.5], range: 34, dist: 90, fog: ['#bfe3f2', 90, 460] }); this.world = new World(this); await this.world.build(p); console.log('mundo', performance.now() - t0 | 0); await place(this.world, p); console.log('objetos', performance.now() - t0 | 0); this.fov(55, 40); this.foc = new THREE.Vector3(); this.hero = new Character({ head: 'jaguar', palette: 'fiesta', style: 'clasico', tail: 'gato', wings: 'ave' }); this.scene.add(this.hero.root); }
  view(x, z, yaw, pitch, dist) { const y = this.world.h(x, z); this.foc.set(x, y, z); this.hero.pos.copy(this.foc); this.hero.yaw = yaw + Math.PI; const c = this.cam; c.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, y + 1.6 + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist); c.position.y = Math.max(c.position.y, this.world.h(c.position.x, c.position.z) + 1); c.lookAt(x, y + 1.6, z); c.updateMatrixWorld(); this.shadowAt(x, y, z); }
  update(dt) { this.hero.update(dt); this.world.update(dt, this.cam, this.foc); } }
const app = (window.A = new App()); Object.assign(window, { THREE3: THREE, PR, SC, Character }); app.homeScene = () => new Lab(app); app.home();
