// Alebria: aquí arranca todo.
import { App } from './core/app.js';
import { ColorGame } from './games/color/index.js';
import { Hub } from './hub/hub.js';
import { Studio, expose } from './dev/studio.js';

const app = new App();
app.games = {
  color: { scene: ColorGame, title: 'El Último Color', font: 'Chango', genero: 'Aventura · mundo abierto con historia', color: '#ff2d7e', desc: 'Las polillas se comieron los colores de la isla. Con tu brocha gigante, píntala de nuevo y descubre quién las manda.',
    ayuda: [['brush', 'Pintar: ataca y devuelve el color a todo lo que toca'], ['jump', 'Salta; mantenlo para llegar más alto'], ['roll', 'Esquiva en el último momento y todo se hace lento'], ['map', 'En la pausa está el mapa: viaja entre altares']], prog: (g) => (g.m ? (g.m > 16 ? '¡Historia completa!' : `Misión ${g.m + 1} de 17`) : ''), metas: 'Bronce: capítulo 2 · Plata: capítulo 4 · Oro: el final · Obsidiana: isla al 100 %', tema: { piso: ['#0e6b4a', '#1fae5b', '#ffd23f', '#ff2d7e', '#14d6c9', '#fff3c4'], isla: ['#ff2d7e', '#e0163e', '#ffd23f', '#7a4a2a', '#4a2a16'] }, tips: ['Las polillas odian una sola cosa: el color.', 'Rompe ollas: a veces traen vida.', 'Desde el mapa puedes viajar a cualquier altar encendido.', 'Cae sobre los enemigos con PINTAR en el aire.', 'Las monarcas se esconden donde el viento sopla raro.'] },
};
app.homeScene = () => (app.hub ||= new Hub(app));
if (__DEV__) { expose(app); if (/estudio/.test(location.hash)) app.homeScene = () => new Studio(app); }
const demo = /demo=(\w+)/.exec(location.hash); // para las capturas automáticas
if (demo && app.games[demo[1]]) app.play(demo[1], { demo: true }); else app.go(app.homeScene, { title: 'Alebria', tip: 'Tallando las islas…' });
