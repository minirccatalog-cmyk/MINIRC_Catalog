import { mount } from 'svelte';
import App from './App.svelte';
import './styles.css';
import './obsidian.css';
import './liquidglass.css';
import './catalog-performance.css';
import './app-controls.css';
import './pinned-announcement.css';

mount(App, {
  target: document.getElementById('root')!,
});
