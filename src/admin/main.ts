import { mount } from 'svelte';
import AdminApp from './AdminApp.svelte';
import '../app-controls.css';
import './admin.css';

mount(AdminApp, {
  target: document.getElementById('root')!,
});
