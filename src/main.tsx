import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { LanguageProvider } from './i18n/LanguageProvider';
import { GamesProvider } from './state/GamesProvider';
import { AccountProvider } from './state/AccountProvider';
import { ShownProvider } from './state/ShownProvider';
import { SiteProvider } from './state/SiteProvider';
import { StageProvider } from './stage/StageProvider';
import { watchFailures } from './net/failures';
import { ToastProvider } from './ui/ToastProvider';
import './styles/global.css';

watchFailures();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <LanguageProvider>
      <GamesProvider>
        <ToastProvider>
          <AccountProvider>
            <ShownProvider>
              <SiteProvider>
                <StageProvider>
                  <App />
                </StageProvider>
              </SiteProvider>
            </ShownProvider>
          </AccountProvider>
        </ToastProvider>
      </GamesProvider>
    </LanguageProvider>
  </StrictMode>,
);
