import { Route, Routes } from 'react-router';
import { LoginPage } from '@/features/auth';

function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route path="/login" element={<LoginPage />} />
    </Routes>
  );
}

export default App;
