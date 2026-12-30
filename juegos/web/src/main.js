// Alebria: aquí arranca todo.
import { App } from './core/app.js';
import { ColorGame } from './games/color/index.js';
import { Studio, expose } from './dev/studio.js';

const app = new App();
app.games = {
  color: { scene: ColorGame, title: 'El Último Color', font: 'Chango', tips: ['Las polillas odian una sola cosa: el color.', 'Rompe ollas: a veces traen vida.', 'Desde el mapa puedes viajar a cualquier altar encendido.', 'Cae sobre los enemigos con PINTAR en el aire.', 'Las monarcas se esconden donde el viento sopla raro.'] },
};
app.homeScene = () => new Studio(app); if (__DEV__) expose(app); app.home();
