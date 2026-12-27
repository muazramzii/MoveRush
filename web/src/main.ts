import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/inter/wght.css';
import './ui/style.css';
import './ui/runners.css';
import './ui/setup.css';
import './ui/stamps.css';
import './ui/podium.css';
import './ui/sound.css';
import './ui/full-screen.css';
import './ui/hands.css';
import { App } from './app';

const find = (id: string) => document.getElementById(id)!;

const app = new App(find('screen'), find('spoken'), find('world') as HTMLCanvasElement, find('camera') as HTMLVideoElement);

// Loading the model before anybody asks for the camera saves the wait later. It stops the picture now and then,
// so it begins as soon as the first picture is drawn and not when a run may start.
requestAnimationFrame(() => app.tracker.start());

// The browser tests read the measurements here. Nothing leaves the page.
if (new URLSearchParams(location.search).has('measure')) Object.assign(window, { moverush: app });
