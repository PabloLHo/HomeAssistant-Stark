"""Export an original furnished apartment as an uncompressed glTF 2.0 model."""
import json
import math
from pathlib import Path
import struct


OUTPUT = Path(__file__).with_name("plano-ejemplo.glb")

# The model uses meters, with Y up. Each named object can be selected in a 3D editor.
PALETTE = {
    "Wall": "#ddd8ca", "Stone": "#8f9899", "Frame": "#20282d", "Glass": "#789ca6",
    "Oak": "#a77956", "Pale_oak": "#bd9372", "Dark_oak": "#956c52",
    "Kitchen_tile": "#878f8a", "Bath_tile": "#687781", "Grout": "#596868",
    "Counter": "#d2cac0", "Linen": "#d9d2c3", "Sage": "#728775",
    "Brick": "#ad6455", "Blue": "#405f79", "Screen": "#6ac5e7",
    "Ceramic": "#e7e5dc", "Metal": "#9ba5a3", "Leaf": "#48775e", "Soil": "#40392f",
}


def linear_rgb(hex_color):
    values = [int(hex_color[offset:offset + 2], 16) / 255 for offset in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values]


def cube_geometry():
    faces = [
        ((1, 0, 0), [(1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)]),
        ((-1, 0, 0), [(-1, -1, 1), (-1, 1, 1), (-1, 1, -1), (-1, -1, -1)]),
        ((0, 1, 0), [(-1, 1, 1), (1, 1, 1), (1, 1, -1), (-1, 1, -1)]),
        ((0, -1, 0), [(-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)]),
        ((0, 0, 1), [(1, -1, 1), (1, 1, 1), (-1, 1, 1), (-1, -1, 1)]),
        ((0, 0, -1), [(-1, -1, -1), (-1, 1, -1), (1, 1, -1), (1, -1, -1)]),
    ]
    positions = [axis / 2 for _, corners in faces for corner in corners for axis in corner]
    normals = [axis for normal, corners in faces for _ in corners for axis in normal]
    indices = [i * 4 + offset for i in range(6) for offset in (0, 1, 2, 0, 2, 3)]
    return positions, normals, indices


class Apartment:
    def __init__(self):
        self.nodes = []
        self.materials = list(PALETTE)
        self.rooms = []

    def box(self, name, material, x, z, width, depth, bottom, height, yaw=0):
        node = {
            "name": name,
            "mesh": self.materials.index(material),
            "translation": [x, bottom + height / 2, z],
            "scale": [width, height, depth],
        }
        if yaw:
            node["rotation"] = [0, math.sin(yaw / 2), 0, math.cos(yaw / 2)]
        self.nodes.append(node)

    def oak_floor(self, room, x, z, width, depth):
        self.rooms.append((room, "Oak", x, z, width, depth))
        board_count = round(width / 0.24)
        board_width = width / board_count
        finishes = ["Oak", "Pale_oak", "Oak", "Dark_oak", "Pale_oak"]
        for i in range(board_count):
            boundary = depth * (0.35 + 0.12 * (i % 3))
            board_x = x - width / 2 + (i + 0.5) * board_width
            for j, length in enumerate((boundary, depth - boundary)):
                start = 0 if j == 0 else boundary
                self.box(f"{room}_Tabla_{i}_{j}", finishes[(i + 2 * j) % len(finishes)],
                         board_x, z - depth / 2 + start + length / 2, board_width - 0.008,
                         length - 0.009, -0.03, 0.04)

    def tile_floor(self, room, material, x, z, width, depth, cols, rows):
        self.rooms.append((room, material, x, z, width, depth))
        self.box(f"{room}_Juntas", "Grout", x, z, width, depth, -0.06, 0.06)
        for i in range(cols):
            for j in range(rows):
                self.box(f"{room}_Baldosa_{i}_{j}", material,
                         x + width * ((i + 0.5) / cols - 0.5),
                         z + depth * ((j + 0.5) / rows - 0.5),
                         width / cols - 0.013, depth / rows - 0.013, 0, 0.015)

    def export(self):
        positions, normals, indices = cube_geometry()
        chunks = [struct.pack(f"<{len(positions)}f", *positions),
                  struct.pack(f"<{len(normals)}f", *normals),
                  struct.pack(f"<{len(indices)}H", *indices)]
        materials = [
            {"name": name, "pbrMetallicRoughness": {"baseColorFactor": linear_rgb(color) + [1],
             "metallicFactor": 0.08 if name == "Metal" else 0, "roughnessFactor": 0.78}}
            for name, color in PALETTE.items()
        ]
        asset = {
            "asset": {"version": "2.0", "generator": "Plano de ejemplo para Home Assistant"},
            "scene": 0, "scenes": [{"nodes": list(range(len(self.nodes)))}], "nodes": self.nodes,
            "materials": materials,
            "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1}, "indices": 2,
                        "material": i}]} for i in range(len(materials))],
            "buffers": [{"byteLength": sum(map(len, chunks))}],
            "bufferViews": [
                {"buffer": 0, "byteOffset": sum(map(len, chunks[:i])), "byteLength": len(chunk),
                 "target": 34963 if i == 2 else 34962} for i, chunk in enumerate(chunks)
            ],
            "accessors": [
                {"bufferView": 0, "componentType": 5126, "count": 24, "type": "VEC3",
                 "min": [-0.5] * 3, "max": [0.5] * 3},
                {"bufferView": 1, "componentType": 5126, "count": 24, "type": "VEC3"},
                {"bufferView": 2, "componentType": 5123, "count": 36, "type": "SCALAR"},
            ],
        }
        metadata = json.dumps(asset, separators=(",", ":")).encode()
        metadata += b" " * (-len(metadata) % 4)
        binary = b"".join(chunks)
        binary += b"\x00" * (-len(binary) % 4)
        return (struct.pack("<4sII", b"glTF", 2, 28 + len(metadata) + len(binary))
                + struct.pack("<I4s", len(metadata), b"JSON") + metadata
                + struct.pack("<I4s", len(binary), b"BIN\x00") + binary)


def build_apartment():
    house = Apartment()
    box = house.box
    box("Base", "Frame", 0, 0, 9.68, 6.48, -0.38, 0.23)
    box("Forjado", "Stone", 0, 0, 9.55, 6.34, -0.15, 0.13)
    house.oak_floor("Salon", -1.53, 1.46, 6.26, 3.27)
    house.oak_floor("Dormitorio", 3.13, -0.96, 3.03, 4.35)
    house.tile_floor("Cocina", "Kitchen_tile", -1.53, -1.63, 6.26, 2.93, 12, 6)
    house.tile_floor("Bano", "Bath_tile", 3.14, 2.22, 3.03, 1.78, 6, 4)

    # The nearer walls are cut low to keep the furniture visible from the initial view.
    box("Pared_norte_izquierda", "Wall", -3.28, -3.13, 2.96, 0.17, 0, 1.64)
    box("Pared_norte_centro", "Wall", 0.57, -3.13, 1.46, 0.17, 0, 1.64)
    box("Pared_norte_derecha", "Wall", 3.88, -3.13, 1.76, 0.17, 0, 1.64)
    box("Ventana_cocina_marco", "Frame", -1.06, -3.13, 1.5, 0.16, 0.64, 0.88)
    box("Ventana_cocina_cristal", "Glass", -1.06, -3.033, 1.34, 0.035, 0.71, 0.74)
    box("Ventana_dormitorio_marco", "Frame", 2.16, -3.13, 1.67, 0.16, 0.64, 0.88)
    box("Ventana_dormitorio_cristal", "Glass", 2.16, -3.034, 1.51, 0.035, 0.71, 0.74)
    box("Pared_oeste", "Wall", -4.69, 0, 0.17, 6.35, 0, 1.38)
    box("Pared_este", "Wall", 4.69, 0, 0.17, 6.35, 0, 0.69)
    box("Pared_frontal", "Wall", 0.31, 3.13, 8.8, 0.17, 0, 0.26)
    box("Tabique_dormitorio", "Wall", 1.62, -1.68, 0.14, 2.91, 0, 1.05)
    box("Tabique_hall", "Wall", 1.62, 1.89, 0.14, 2.48, 0, 0.64)
    box("Tabique_bano", "Wall", 3.7, 1.34, 1.98, 0.14, 0, 0.91)
    box("Umbral_entrada", "Counter", -4.38, 3.12, 0.52, 0.43, 0, 0.06)

    # Kitchen cabinets, worktop, sink and tall appliances.
    box("Cocina_Encimera", "Counter", -2.03, -2.66, 4.65, 0.63, 0.8, 0.09)
    for i in range(7):
        x = -4.01 + i * 0.65
        box(f"Cocina_Mueble_{i}", "Sage", x, -2.65, 0.62, 0.55, 0.02, 0.78)
        box(f"Cocina_Tirador_{i}", "Frame", x, -2.367, 0.22, 0.025, 0.653, 0.026)
    box("Cocina_Fregadero", "Metal", -1.25, -2.66, 0.61, 0.38, 0.891, 0.015)
    box("Cocina_Grifo", "Metal", -1.1, -2.84, 0.035, 0.035, 0.9, 0.24)
    box("Cocina_Placa", "Frame", -2.96, -2.64, 0.7, 0.46, 0.89, 0.028)
    for i in range(4):
        box(f"Cocina_Fuego_{i}", "Grout", -3.1 + (i % 2) * 0.28, -2.74 + (i // 2) * 0.2,
            0.15, 0.14, 0.917, 0.007)
    box("Cocina_Frigorifico", "Ceramic", 0.63, -2.59, 0.69, 0.68, 0.01, 1.53)
    box("Mesa_Comedor", "Dark_oak", -1.44, -0.9, 1.42, 0.83, 0.68, 0.075)
    for side in (-1, 1):
        for end in (-1, 1):
            box(f"Mesa_Pata_{side}_{end}", "Frame", -1.44 + side * 0.62, -0.9 + end * 0.34,
                0.07, 0.07, 0, 0.68)
        box(f"Silla_Comedor_{side}", "Sage", -1.44, -0.9 + side * 0.73, 0.42, 0.43, 0.03, 0.43)
        box(f"Silla_Respaldo_{side}", "Sage", -1.44, -0.9 + side * 0.92, 0.42, 0.08, 0.42, 0.35)

    # Living room, wall panel, bedroom and bathroom fittings.
    box("Salon_Alfombra", "Blue", -2.64, 1.39, 2.92, 1.76, 0.017, 0.024)
    box("Salon_Sofa_Base", "Brick", -2.8, 2.43, 2.46, 0.87, 0.05, 0.35)
    box("Salon_Sofa_Respaldo", "Brick", -2.8, 2.78, 2.47, 0.19, 0.35, 0.35)
    for i in range(3):
        box(f"Salon_Asiento_{i}", "Brick", -3.53 + i * 0.72, 2.37, 0.69, 0.55, 0.4, 0.12)
    for i, material in enumerate(("Linen", "Blue", "Sage")):
        box(f"Salon_Cojin_{i}", material, -3.44 + i * 0.63, 2.51, 0.34, 0.25, 0.51, 0.13,
            yaw=(i - 1) * 0.18)
    box("Salon_Mesa_Baja", "Pale_oak", -2.76, 1.39, 1.13, 0.56, 0.33, 0.06)
    box("Salon_Libro", "Linen", -2.59, 1.32, 0.23, 0.17, 0.39, 0.027, yaw=0.15)
    box("Salon_Mueble_TV", "Dark_oak", -4.36, 0.85, 0.4, 1.55, 0.01, 0.37)
    box("Salon_Televisor", "Frame", -4.44, 0.85, 0.1, 1.2, 0.4, 0.68)
    box("Panel_Pared", "Screen", 1.525, 1.92, 0.038, 0.47, 0.42, 0.26)

    box("Dormitorio_Cabecero", "Dark_oak", 3.16, -2.8, 1.8, 0.14, 0.08, 0.8)
    box("Dormitorio_Cama_Base", "Dark_oak", 3.16, -1.7, 1.61, 2.08, 0.06, 0.37)
    box("Dormitorio_Colchon", "Linen", 3.16, -1.7, 1.56, 2.04, 0.43, 0.2)
    box("Dormitorio_Edredon", "Sage", 3.16, -1.45, 1.59, 1.55, 0.62, 0.072)
    box("Dormitorio_Manta", "Blue", 3.16, -0.97, 1.61, 0.42, 0.693, 0.028)
    for i, x in enumerate((2.75, 3.56)):
        box(f"Dormitorio_Almohada_{i}", "Ceramic", x, -2.48, 0.66, 0.39, 0.63, 0.11)
    box("Dormitorio_Mesita", "Pale_oak", 4.24, -2.53, 0.45, 0.46, 0.02, 0.53)
    box("Dormitorio_Armario", "Linen", 4.31, 0.41, 0.58, 1.31, 0.02, 1.56)
    box("Bano_Ducha", "Ceramic", 4.08, 2.48, 0.98, 1.03, 0.017, 0.12)
    box("Bano_Mampara", "Glass", 3.57, 2.48, 0.048, 1.03, 0.13, 0.67)
    box("Bano_Mueble", "Dark_oak", 2.14, 2.85, 0.74, 0.43, 0.04, 0.66)
    box("Bano_Lavabo", "Ceramic", 2.14, 2.83, 0.72, 0.48, 0.7, 0.1)
    box("Bano_Inodoro", "Ceramic", 2.84, 1.74, 0.38, 0.58, 0.01, 0.46)
    box("Bano_Cisterna", "Ceramic", 2.84, 1.5, 0.4, 0.16, 0.38, 0.27)
    box("Salon_Maceta", "Brick", -0.18, 2.68, 0.4, 0.4, 0.02, 0.34)
    box("Salon_Maceta_Tierra", "Soil", -0.18, 2.68, 0.34, 0.34, 0.34, 0.03)
    for i in range(4):
        box(f"Salon_Planta_{i}", "Leaf", -0.18 + (i % 2 - 0.5) * 0.2,
            2.68 + (i // 2 - 0.5) * 0.17, 0.22, 0.13, 0.37, 0.23 + i * 0.08, yaw=i * 0.6)
    return house


if __name__ == "__main__":
    OUTPUT.write_bytes(build_apartment().export())
    print(f"{OUTPUT.name} ({OUTPUT.stat().st_size} bytes)")
