// Alebria: aquí arranca todo.
import { App } from './core/app.js';
import { ColorGame } from './games/color/index.js';
import { AjoloteGame } from './games/ajolote/index.js';
import { Hub } from './hub/hub.js';
import { Studio, expose } from './dev/studio.js';

const app = new App();
app.games = {
  color: { scene: ColorGame, title: 'El Último Color', font: 'Chango', genero: 'Aventura · mundo abierto con historia', color: '#ff2d7e', desc: 'Las polillas se comieron los colores de la isla. Con tu brocha gigante, píntala de nuevo y descubre quién las manda.',
    ayuda: [['brush', 'Pintar: ataca y devuelve el color a todo lo que toca'], ['jump', 'Salta; mantenlo para llegar más alto'], ['roll', 'Esquiva en el último momento y todo se hace lento'], ['map', 'En la pausa está el mapa: viaja entre altares']], prog: (g) => (g.m ? (g.m > 16 ? '¡Historia completa!' : `Misión ${g.m + 1} de 17`) : ''), metas: 'Bronce: capítulo 2 · Plata: capítulo 4 · Oro: el final · Obsidiana: isla al 100 %', tema: { piso: ['#0e6b4a', '#1fae5b', '#ffd23f', '#ff2d7e', '#14d6c9', '#fff3c4'], isla: ['#ff2d7e', '#e0163e', '#ffd23f', '#7a4a2a', '#4a2a16'] }, tips: ['Las polillas odian una sola cosa: el color.', 'Rompe ollas: a veces traen vida.', 'Desde el mapa puedes viajar a cualquier altar encendido.', 'Cae sobre los enemigos con PINTAR en el aire.', 'Las monarcas se esconden donde el viento sopla raro.'] },
  ajolote: { scene: AjoloteGame, title: 'Ajolotzilla', font: 'Bungee', genero: 'Comer, crecer y destruir', color: '#ff5fa8', desc: 'Naces de 10 centímetros en un mantel. Cómete los limones, luego los vochos, luego las casas… y termina peleando con una piñata gigante en plena ciudad.',
    ayuda: [['paw', 'Arrastra el dedo para caminar: lo que tiembla ya te lo puedes comer'], ['fire', 'Come para cargar el RAYO y borra todo lo que tengas enfrente'], ['bolt', 'Embestir te salva de los golpes y come cosas más grandes'], ['star', 'Cada vez que creces escoges una mutación']], rec: (b) => `${b.toLocaleString('es-MX')} puntos`, metas: 'Bronce: mide 1.5 m · Plata: llega a los rascacielos · Oro: vence a Piñatrón · Obsidiana: gana sin perder vidas en 8 minutos', tema: { piso: ['#8a1f5e', '#c4246e', '#ffd23f', '#14d6c9', '#ff9ec4', '#fff3c4'], isla: ['#ff5fa8', '#c4246e', '#ffd23f', '#5b1fb0', '#2a0f5f'] }, tips: ['Entre más grande sea el bocado, más creces.', 'Los perros te muerden… hasta que creces y los lames.', 'Si una casa te estorba, embístela.', 'Los ajolotes de verdad pueden regenerar sus patas.'] },
};
app.homeScene = () => (app.hub ||= new Hub(app));
if (__DEV__) { expose(app); if (/estudio/.test(location.hash)) app.homeScene = () => new Studio(app); }
const demo = /demo=(\w+)/.exec(location.hash); // para las capturas automáticas
if (demo && app.games[demo[1]]) app.play(demo[1], { demo: true }); else app.go(app.homeScene, { title: 'Alebria', tip: 'Tallando las islas…' });
