import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/inter/wght.css';
import './ui/style.css';
import { App } from './app';

const find = (id: string) => document.getElementById(id)!;

const app = new App(find('screen'), find('spoken'), find('world') as HTMLCanvasElement, find('camera') as HTMLVideoElement);

// Loading the model before anybody asks for the camera saves the wait later.
window.setTimeout(() => app.tracker.start(), 800);

// The browser tests read the measurements here. Nothing leaves the page.
if (new URLSearchParams(location.search).has('measure')) Object.assign(window, { moverush: app });
