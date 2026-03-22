# Poker - Local Network Texas Hold'em

Play heads-up Texas Hold'em on your local network. Use an iPad as the shared table and phones as private hands.

## Quick Start

### 1. Install dependencies

```bash
# Python (backend)
uv sync

# JavaScript (frontend)
cd client && npm install
```

### 2. Build the frontend

```bash
cd client && npm run build
```

### 3. Run the server

```bash
uv run uvicorn server.main:app --host 0.0.0.0 --port 8000
```

### 4. Play

1. Open `http://<your-pc-ip>:8000` on the iPad and on both phones
2. On the iPad: click **New Game**, note the game code, then click **Open Table View**
3. On each phone: enter the game code and your name, click **Join as Player**
4. Once both players have joined, either player can tap **Next Hand** to start

## Development

Run the backend and frontend dev servers separately for hot-reload:

```bash
# Terminal 1 - backend
uv run uvicorn server.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2 - frontend (proxies API/WS to port 8000)
cd client && npm run dev
```

## Architecture

- **Backend:** FastAPI + WebSockets (Python). All game logic is server-authoritative.
- **Frontend:** React + TypeScript (Vite). Three views:
  - `/` - Lobby (create/join game)
  - `/games/:id/table` - iPad table view (community cards, pot, player info)
  - `/games/:id/hand` - Phone hand view (hole cards, betting controls)
- **Communication:** Each client connects via WebSocket. The server pushes role-filtered state — the table sees everything, each player sees only their own cards.
