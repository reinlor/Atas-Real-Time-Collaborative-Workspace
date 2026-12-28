import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import '@/styles/index.css';
import 'react-toastify/dist/ReactToastify.css';
import App from '@/app/App.tsx';
import { AuthProvider } from '@/features/auth/context/AuthContext';
import { TaskEditorProvider } from '@/features/tasks/context/TaskEditorContext';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';

function ThemedToastContainer() {
  const { theme } = useTheme();
  return <ToastContainer position="top-right" autoClose={3000} hideProgressBar newestOnTop={false} closeOnClick={false} rtl={false} pauseOnFocusLoss draggable pauseOnHover theme={theme} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider><BrowserRouter>
      <AuthProvider>
        <TaskEditorProvider>
          <App />
        </TaskEditorProvider>
        <ThemedToastContainer />
      </AuthProvider>
    </BrowserRouter></ThemeProvider>
  </StrictMode>,
);
