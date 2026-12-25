import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import '@fontsource-variable/overpass';
import '@fontsource-variable/sofia-sans-extra-condensed';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
