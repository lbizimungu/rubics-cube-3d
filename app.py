"""
Rubik's Cube Web App — Main Entry Point
Run:  python app.py
Then open:  http://localhost:5000
"""

from flask import Flask, render_template, jsonify, request
from cube_logic import CubeState

app = Flask(__name__)

# In-memory cube state per session (simple single-user version)
cube = CubeState(size=3)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/cube/init", methods=["POST"])
def init_cube():
    """Initialize or reset a cube of given size."""
    global cube
    data = request.get_json()
    size = int(data.get("size", 3))
    if size not in (2, 3, 4, 5):
        return jsonify({"error": "Size must be 2, 3, 4, or 5"}), 400
    cube = CubeState(size=size)
    return jsonify(cube.to_dict())


@app.route("/api/cube/state", methods=["GET"])
def get_state():
    """Return current cube state."""
    return jsonify(cube.to_dict())


@app.route("/api/cube/move", methods=["POST"])
def make_move():
    """Apply a single move: axis (x/y/z), layer index, direction (1 or -1)."""
    data = request.get_json()
    axis = data.get("axis")
    layer = int(data.get("layer", 0))
    direction = int(data.get("direction", 1))

    if axis not in ("x", "y", "z"):
        return jsonify({"error": "axis must be x, y, or z"}), 400

    cube.apply_move(axis, layer, direction)
    return jsonify(cube.to_dict())


@app.route("/api/cube/scramble", methods=["POST"])
def scramble():
    """Scramble the cube with random moves."""
    cube.scramble()
    return jsonify(cube.to_dict())


@app.route("/api/cube/is_solved", methods=["GET"])
def is_solved():
    """Check if cube is solved."""
    return jsonify({"solved": cube.is_solved(), "moves": cube.move_count})


@app.route("/api/cube/solve", methods=["GET"])
def solve_cube():
    """Return the inverse move sequence that brings the cube back to solved."""
    sequence = cube.get_solve_sequence()
    moves = [{"axis": a, "layer": l, "direction": d} for a, l, d in sequence]
    return jsonify({"moves": moves})


if __name__ == "__main__":
    print("=" * 45)
    print("  Rubik's Cube App — http://localhost:5000")
    print("=" * 45)
    app.run(debug=True, port=5000)
