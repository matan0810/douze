import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { LanguageProvider } from './i18n/LanguageProvider';
import { GamesProvider } from './state/GamesProvider';
import { AccountProvider } from './state/AccountProvider';
import { ToastProvider } from './ui/ToastProvider';
import './styles/global.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <LanguageProvider>
      <GamesProvider>
        <ToastProvider>
          <AccountProvider>
            <App />
          </AccountProvider>
        </ToastProvider>
      </GamesProvider>
    </LanguageProvider>
  </StrictMode>,
);
