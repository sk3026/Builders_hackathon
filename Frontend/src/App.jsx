import { BrowserRouter, Routes, Route } from "react-router-dom";
import Portal from "./components/Portal";
import Registration from "./pages/registeration.jsx";
import "./components/onboarding.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Portal />} />
        <Route path="/login" element={<Portal />} />
        <Route path="/register" element={<Registration />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;