# 3D Rubik's Cube — Python + Three.js

A fully interactive 3D Rubik's Cube supporting 2×2, 3×3, 4×4, and 5×5.

## Project Structure

```
rubiks/
├── app.py            # Flask server — routes & API endpoints
├── cube_logic.py     # Pure Python cube state engine (no dependencies)
├── requirements.txt
├── templates/
│   └── index.html    # HTML shell — loads CSS & JS
└── static/
    ├── css/
    │   └── style.css     # All styles — dark theme
    └── js/
        ├── renderer.js   # Three.js scene, cube mesh, animation
        ├── controls.js   # Orbit drag, zoom, keyboard shortcuts
        ├── api.js        # All fetch() calls to Python backend
        └── main.js       # Wires everything together
```

## Setup & Run

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Run the server
python app.py

# 3. Open in browser
http://localhost:5000
```

## Controls

| Action            | How                              |
|-------------------|----------------------------------|
| Orbit             | Click + drag on the cube         |
| Zoom              | Scroll wheel                     |
| Layer move        | Click a move button (U, D, F…)   |
| Counter-clockwise | Click the ′ variant button       |
| Scramble          | ⚡ Scramble button or press S     |
| Reset             | ↺ Reset button or press Escape   |
| Keyboard moves    | U D F B R L (UPPER = CCW)        |

## API Endpoints

| Method | Route              | Description                        |
|--------|--------------------|------------------------------------|
| POST   | /api/cube/init     | Create cube `{ size: 2-5 }`        |
| GET    | /api/cube/state    | Get current state                  |
| POST   | /api/cube/move     | Apply move `{ axis, layer, direction }` |
| POST   | /api/cube/scramble | Scramble the cube                  |
| GET    | /api/cube/is_solved| Check if solved                    |
