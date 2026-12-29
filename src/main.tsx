import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './global.css';

// a fonte mora em `public`, então o endereço depende de onde o jogo está hospedado
const font = new FontFace(
  'Lilita One',
  `url(${import.meta.env.BASE_URL}fonts/lilita-one.woff2) format("woff2")`,
);
font
  .load()
  .then(() => document.fonts.add(font))
  .catch(() => console.warn('A fonte do HUD não carregou; usando a do sistema.'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
