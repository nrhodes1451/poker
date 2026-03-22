import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Lobby } from "./pages/Lobby";
import { TableView } from "./pages/TableView";
import { HandView } from "./pages/HandView";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Lobby />} />
        <Route path="/games/:gameId/table" element={<TableView />} />
        <Route path="/games/:gameId/hand" element={<HandView />} />
      </Routes>
    </BrowserRouter>
  );
}
