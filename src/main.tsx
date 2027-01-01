import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const target = document.getElementById('pro-suite-root') || document.getElementById('root');
if (target) {
  createRoot(target).render(<App />);
}
