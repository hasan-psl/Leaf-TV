import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import './styles/background.css';
import { themeController } from './core/theme';
import { backgroundSystem } from './core/background';
import App from './App';

themeController.init();
backgroundSystem.init('https://i.imgur.com/lHvqpbZ.jpeg');

createRoot(document.getElementById('app')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
