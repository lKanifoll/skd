import { createRoot } from 'react-dom/client';
import App from './app/App.js';
import { BrowserRouter } from 'react-router-dom';

const container = document.getElementById('root');

if (!container) {
    throw new Error('Root element not found');
}

createRoot(container).render(
    <BrowserRouter>
        <App />
    </BrowserRouter>,
)
