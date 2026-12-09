import { createRoot } from 'react-dom/client';
import { installStandaloneApiBridge } from './utils/apiBridge.ts';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

installStandaloneApiBridge();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
