import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './amplify-config';
import '@aws-amplify/ui-react/styles.css';
import './index.css';
import App from './App.tsx';

if (import.meta.env.DEV) {
  void import('./shared/e2e/bridge').then(({ installE2EBridge }) => {
    installE2EBridge();
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
