import '@fontsource/sorts-mill-goudy/latin-400.css';
import '@fontsource-variable/figtree/wght.css';
import './styles/tokens.css';
import './styles/global.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from './app/routes';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element in index.html');

// Hash URLs (/#/today) because GitHub Pages would answer /today with a 404 on refresh.
const router = createHashRouter(routes);

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
