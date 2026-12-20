import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import '@fontsource/bebas-neue/400.css';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
