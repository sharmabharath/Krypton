import React from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { Layout } from './components/shared/Layout';
import { Home } from './pages/Home';
import { BodyAnalysis } from './pages/BodyAnalysis';

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <Routes location={location} key={location.pathname}>
      <Route path="/" element={
        <Layout>
          <Home />
        </Layout>
      } />
      <Route path="/body" element={<BodyAnalysis />} />
    </Routes>
  );
}

function App() {
  return (
    <Router>
      <AnimatedRoutes />
    </Router>
  );
}

export default App;
