// Estudio de pruebas (solo en desarrollo): escenario vacío para mirar personajes y objetos.
import * as THREE from 'three';
import { Scene } from '../core/scene.js';
import { Character } from '../gfx/character.js';
import { Quad } from '../gfx/quad.js';
import { Bug } from '../gfx/bugs.js';
import * as PR from '../gfx/props.js';
import * as SC from '../gfx/sculpt.js';
import * as M from '../core/math.js';
import * as FL from '../gfx/floors.js';
import { MODELOS } from '../games/ajolote/cosas.js';
import * as KIT from '../gfx/kit.js';
export class Studio extends Scene { async load() { this.light({ sky: 'dia', dir: [0.45, 0.62, 0.7], range: 9, dist: 30, map: 2048 }); const f = (this.floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e9dcc6', roughness: 0.9 }))); f.receiveShadow = true; this.scene.add(f); this.L = []; } add(o, x, z, yaw = 0) { this.scene.add(o.root || o); (o.root || o).position.set(x, (o.root || o).position.y, z); if (o.root) { o.yaw = yaw; this.L.push(o); } return o; } look(x, y, z, tx, ty, tz, fov = 35) { this.cam.fov = fov; this.cam.position.set(x, y, z); this.cam.lookAt(tx, ty, tz); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); this.shadowAt(tx, 0, tz); } update(dt) { for (const o of this.L) o.update(dt); } }
export function expose(app) { Object.assign(window, { A: app, THREE3: THREE, PR, SC, FL, MODELOS, KIT, MM: M, Character, Quad, Bug, Scene, Studio }); }
