import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { AppProviders } from '@/app/providers/AppProviders';
import { router } from '@/app/router/routes';
import { SessionRestorer } from '@/app/router/guards';
import { registerPwa } from '@/app/pwa';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <SessionRestorer>
        <RouterProvider router={router} />
      </SessionRestorer>
    </AppProviders>
  </StrictMode>,
);

const splash = document.getElementById('splash');
if (splash) {
  splash.style.opacity = '0';
  setTimeout(() => splash.remove(), 300);
}

void registerPwa();
