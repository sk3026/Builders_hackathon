import { BrowserRouter, Routes, Route } from "react-router-dom";
import Portal from "./components/Portal";
import "./components/onboarding.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Portal />} />
        <Route path="/login" element={<Portal />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;