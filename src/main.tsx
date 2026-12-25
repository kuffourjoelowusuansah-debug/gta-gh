import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import '@fontsource-variable/overpass';
import '@fontsource-variable/sofia-sans-extra-condensed';
import './index.css';

/** If a screen fails to draw, say so and offer a way back instead of leaving the page empty. */
class Safety extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="fixed inset-0 bg-night text-white flex flex-col items-center justify-center gap-5 p-6 text-center">
        <p className="font-display text-5xl leading-none">Something broke</p>
        <p className="text-lg text-mist">Your progress is saved.</p>
        <button type="button" className="btn btn-main px-8" onClick={() => window.location.reload()}>
          <span className="pt-0.5">Carry on</span>
        </button>
      </div>
    );
  }
}

createRoot(document.getElementById('root')!).render(
  <Safety>
    <App />
  </Safety>,
);
