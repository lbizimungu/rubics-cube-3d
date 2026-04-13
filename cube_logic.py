"""
cube_logic.py — Pure Python Rubik's Cube State Engine

Handles cube state as a 3D grid of cubelet face colors.
Each face of each cubelet stores its color independently,
so the 3D renderer can read exact colors per face.

Face index mapping (Three.js BoxGeometry order):
  0 = +X (Right)
  1 = -X (Left)
  2 = +Y (Up)
  3 = -Y (Down)
  4 = +Z (Front)
  5 = -Z (Back)
"""

import random
import copy

# Face color assignments: which face of a solved cube has which color
FACE_COLORS = {
    "R": 0xFF4400,   # Right  → Red-Orange
    "L": 0x1155FF,   # Left   → Blue
    "U": 0xFFFFFF,   # Up     → White
    "D": 0xFFFF00,   # Down   → Yellow
    "F": 0x00BB44,   # Front  → Green
    "B": 0xFF8800,   # Back   → Orange
}
INNER_COLOR = 0x0d0f20  # dark inner face (not visible)


class Cubelet:
    """
    A single small cube with 6 face colors.
    face_colors[i] follows Three.js BoxGeometry face order:
      [+X, -X, +Y, -Y, +Z, -Z]  →  [R, L, U, D, F, B]
    """

    def __init__(self, x, y, z, n):
        self.x = x
        self.y = y
        self.z = z
        # Assign face colors based on position in solved state
        self.face_colors = [
            FACE_COLORS["R"] if x == n - 1 else INNER_COLOR,  # +X
            FACE_COLORS["L"] if x == 0     else INNER_COLOR,  # -X
            FACE_COLORS["U"] if y == n - 1 else INNER_COLOR,  # +Y
            FACE_COLORS["D"] if y == 0     else INNER_COLOR,  # -Y
            FACE_COLORS["F"] if z == n - 1 else INNER_COLOR,  # +Z
            FACE_COLORS["B"] if z == 0     else INNER_COLOR,  # -Z
        ]

    def rotate_x(self, direction):
        """Rotate cubelet's face colors around X axis."""
        fc = self.face_colors
        if direction > 0:  # +X rotation (right-hand rule)
            fc[2], fc[5], fc[3], fc[4] = fc[4], fc[2], fc[5], fc[3]
        else:              # -X rotation
            fc[2], fc[4], fc[3], fc[5] = fc[5], fc[2], fc[4], fc[3]

    def rotate_y(self, direction):
        """Rotate cubelet's face colors around Y axis."""
        fc = self.face_colors
        if direction > 0:  # +Y rotation
            fc[0], fc[4], fc[1], fc[5] = fc[5], fc[0], fc[4], fc[1]
        else:              # -Y rotation
            fc[0], fc[5], fc[1], fc[4] = fc[4], fc[0], fc[5], fc[1]

    def rotate_z(self, direction):
        """Rotate cubelet's face colors around Z axis."""
        fc = self.face_colors
        if direction > 0:  # +Z rotation (R_z +90°): +X→+Y→-X→-Y→+X
            fc[2], fc[1], fc[3], fc[0] = fc[0], fc[2], fc[1], fc[3]
        else:              # -Z rotation (R_z -90°): +X→-Y→-X→+Y→+X
            fc[3], fc[0], fc[2], fc[1] = fc[0], fc[2], fc[1], fc[3]

    def to_dict(self):
        return {
            "x": self.x,
            "y": self.y,
            "z": self.z,
            "colors": self.face_colors
        }


class CubeState:
    """
    Full NxNxN cube state.
    Stores cubelets in a flat list, indexed by (x, y, z).
    """

    def __init__(self, size=3):
        self.size = size
        self.move_count = 0
        self.move_history = []
        self._build()

    def _build(self):
        """Create fresh solved cube."""
        n = self.size
        self.cubelets = []
        for x in range(n):
            for y in range(n):
                for z in range(n):
                    self.cubelets.append(Cubelet(x, y, z, n))

    def _get_slice(self, axis, layer):
        """Return all cubelets in a given layer along an axis."""
        return [c for c in self.cubelets if getattr(c, axis) == layer]

    def apply_move(self, axis, layer, direction):
        """
        Rotate a slice of the cube.
        axis      — 'x', 'y', or 'z'
        layer     — 0 to N-1
        direction — 1 (clockwise) or -1 (counter-clockwise)
        """
        n = self.size
        slice_cubelets = self._get_slice(axis, layer)

        for cubelet in slice_cubelets:
            # Rotate face colors
            if axis == "x":
                cubelet.rotate_x(direction)
            elif axis == "y":
                cubelet.rotate_y(direction)
            else:
                cubelet.rotate_z(direction)

            # Rotate position coordinates
            x, y, z = cubelet.x, cubelet.y, cubelet.z
            if axis == "x":
                if direction > 0:
                    cubelet.y, cubelet.z = z, (n - 1 - y)
                else:
                    cubelet.y, cubelet.z = (n - 1 - z), y
            elif axis == "y":
                if direction > 0:
                    cubelet.x, cubelet.z = (n - 1 - z), x
                else:
                    cubelet.x, cubelet.z = z, (n - 1 - x)
            else:  # z
                if direction > 0:
                    cubelet.x, cubelet.y = (n - 1 - y), x
                else:
                    cubelet.x, cubelet.y = y, (n - 1 - x)

        self.move_count += 1
        self.move_history.append((axis, layer, direction))

    def scramble(self):
        """Apply random moves to scramble the cube."""
        n = self.size
        num_moves = {2: 10, 3: 22, 4: 32, 5: 45}.get(n, 22)
        axes = ["x", "y", "z"]
        for _ in range(num_moves):
            axis = random.choice(axes)
            layer = random.randint(0, n - 1)
            direction = random.choice([1, -1])
            self.apply_move(axis, layer, direction)

    def is_solved(self):
        """
        Check if every face of every visible side has a uniform color.
        Checks all 6 outer faces of the cube.
        """
        n = self.size
        checks = [
            ("x", n - 1, 0),   # Right face  → face index 0
            ("x", 0,     1),   # Left face   → face index 1
            ("y", n - 1, 2),   # Up face     → face index 2
            ("y", 0,     3),   # Down face   → face index 3
            ("z", n - 1, 4),   # Front face  → face index 4
            ("z", 0,     5),   # Back face   → face index 5
        ]
        for axis, layer, face_idx in checks:
            colors = [c.face_colors[face_idx] for c in self._get_slice(axis, layer)]
            if len(set(colors)) > 1:
                return False
        return True

    def get_solve_sequence(self):
        """
        Return the inverse of every move ever made, in reverse order.
        Applying this sequence brings the cube back to solved state.
        Also clears move_history so repeated presses are safe.
        """
        sequence = [
            (axis, layer, -direction)
            for axis, layer, direction in reversed(self.move_history)
        ]
        self.move_history = []
        return sequence

    def to_dict(self):
        """Serialize full cube state for the frontend."""
        return {
            "size": self.size,
            "move_count": self.move_count,
            "solved": self.is_solved(),
            "cubelets": [c.to_dict() for c in self.cubelets]
        }
