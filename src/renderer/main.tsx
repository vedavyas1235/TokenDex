import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import '../shared/ipc';
import { ensureBrowserPreviewBridge } from './utils/browser-preview-bridge';
import { App } from './App';
import { FloatingBubbleView } from './components/FloatingBubbleView';
import { QuickPopupView } from './components/QuickPopupView';

ensureBrowserPreviewBridge();

const viewParam = new URLSearchParams(window.location.search).get('view');
if (viewParam === 'bubble' || viewParam === 'quick-popup') {
  document.documentElement.setAttribute('data-view', viewParam);
}

function RootView() {
  if (viewParam === 'bubble') {
    return <FloatingBubbleView />;
  }
  if (viewParam === 'quick-popup') {
    return <QuickPopupView />;
  }
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootView />
  </StrictMode>
);
