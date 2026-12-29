"""Bake the instanced woodland onto the unmodified terrain during Blender export."""
from struct import pack
from zlib import compress, crc32

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def geometry(objects):
    vertices, faces = [], []
    for obj in objects:
        if obj.type != 'MESH':
            continue
        offset = len(vertices)
        vertices.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        faces.extend(tuple(offset + i for i in f.vertices) for f in obj.data.polygons)
    return BVHTree.FromPolygons(vertices, faces)


def grayscale_png(pixels):
    """Keep the mask at 8 bits with no display transform or RGBA expansion."""
    def chunk(name, data):
        return pack('>I', len(data)) + name + data + pack('>I', crc32(name + data))

    height, width = pixels.shape
    header = pack('>IIBBBBB', width, height, 8, 0, 0, 0, 0)
    rows = b''.join(b'\0' + row.tobytes() for row in pixels[::-1])
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
            chunk(b'IDAT', compress(rows, 9)) + chunk(b'IEND', b''))


def bake_tree_shadows(terrain, instances, sites, path):
    land = geometry([terrain])
    trees = geometry(instances)
    # Project the approach more densely than the distant hills. The inverse
    # below samples Blender XY. Store the forward matrix for glTF XZ, column-major.
    width, height, samples = 768, 320, 3
    center, depth, near, far = 1., 56., -18., 264.
    scale = (depth + far) / (far - near)
    terrain['shadowProjection'] = [
        .5, 0., 0., -.5, -scale, -1., (depth - center) * .5, -near * scale, depth,
    ]
    down = Vector((0., 0., -1.))
    # A fixed high key from the sunlit side gives short, readable silhouettes.
    light = Vector((.72, .42, 1.)).normalized()
    # Let the far hills fade into the existing atmospheric perspective.
    def contrast(y):
        return 1. - .8 * min(1., max(0., (y - 18.) / 100.))

    mask = np.zeros((height * samples, width * samples), dtype=np.float32)
    for j, row in enumerate(mask):
        v = (j + .5) / len(mask)
        y = (v * depth + scale * near) / (scale - v)
        weight = contrast(y)
        for i in range(len(row)):
            x = center + (2 * (i + .5) / len(row) - 1) * (depth + y)
            point = land.ray_cast(Vector((x, y, 160.)), down)[0]
            if point is None:
                continue
            distance = trees.ray_cast(point, light, 32.)[3]
            if distance is not None:
                # Denser at the roots, softer toward the tip.
                row[i] = weight * (1. - min(.35, distance * .024))
    mask = mask.reshape(height, samples, width, samples).mean(axis=(1, 3))
    # Keep a contact shadow even where a distant trunk is thinner than a texel.
    for site in sites:
        x, y, _ = site['position']
        i = int(width * (.5 + .5 * (x - center) / (depth + y)))
        j = int(height * scale * (y - near) / (depth + y))
        if 0 <= i < width and 0 <= j < height:
            mask[j, i] = max(mask[j, i], .65 * contrast(y))
    # A small separable filter also prevents distant trunks from flickering.
    for axis in (0, 1):
        mask = .75 * mask + .125 * (np.roll(mask, 1, axis) + np.roll(mask, -1, axis))
    mask[[0, -1], :] = 0
    mask[:, [0, -1]] = 0
    # Quantize after filtering. The ground shader interpolates between texels.
    path.write_bytes(grayscale_png((np.rint(mask * 31) * (255 / 31)).astype(np.uint8)))
