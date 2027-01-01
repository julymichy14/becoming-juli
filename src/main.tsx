import '@fontsource/la-belle-aurore/latin-400.css';
import '@fontsource/sorts-mill-goudy/latin-400.css';
import '@fontsource-variable/figtree/wght.css';
import './styles/tokens.css';
import './styles/global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from './app/routes';
import { startBreeze } from './features/garden/breeze';
import { rememberStillness } from './features/garden/stillness';
import { queryClient } from './lib/queryClient';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element in index.html');

// Hash URLs (/#/today) because GitHub Pages would answer /today with a 404 on refresh.
const router = createHashRouter(routes);

rememberStillness();
startBreeze();

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
