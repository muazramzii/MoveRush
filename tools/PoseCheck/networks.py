"""Shows pictures to the real BlazePose networks: a drawn, moving figure, or whatever it is given.

PoseCheck and Playtest start this program and tell it what to do, one line of text at a time. Answers
are raw 32 bit numbers. PoseCheck draws its figure, so nobody has to be filmed. That is not a test with
people. Playtest sends camera pictures. They stay in memory until the next one arrives.
"""
import math
import os
import sys

import numpy as np
import onnxruntime
from PIL import Image, ImageDraw, ImageFilter

SKIN, HAIR, SHIRT = (214, 164, 130), (52, 36, 28), (176, 52, 48)
TROUSERS, SHOES = (48, 62, 104), (232, 232, 232)
JOINTS = ("Lsh", "Rsh", "Lhip", "Rhip", "Lknee", "Rknee", "Lankle", "Rankle", "Lwrist", "Rwrist")
FIGURE = 1 + 2 * len(JOINTS)  # length of the upper body, then the joints


def room(width, height, random):
    """An empty room with a few pieces of furniture."""
    picture = np.zeros((height, width, 3), np.float32)
    picture[:] = (196, 188, 176)
    picture *= np.linspace(1.05, 0.88, width)[None, :, None]
    floor = int(height * 0.83)
    picture[floor:] = (132, 104, 78)
    image = Image.fromarray(picture.clip(0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(image)
    w, h = width / 1280, height / 720
    draw.rectangle([60 * w, 330 * h, 300 * w, 610 * h], fill=(92, 70, 52))
    draw.rectangle([930 * w, 90 * h, 1200 * w, 290 * h], fill=(120, 150, 170), outline=(240, 240, 235), width=10)
    draw.rectangle([1010 * w, 470 * h, 1260 * w, 620 * h], fill=(88, 96, 110))
    return np.asarray(image, np.float32) + random.normal(0, 3, (height, width, 1)).astype(np.float32)


class Figure:
    """Paints body parts with a little shading into a picture."""

    def __init__(self, picture):
        self.picture = picture

    def part(self, box, shape, colour, soft=0.8):
        height, width = self.picture.shape[:2]
        left, top = max(0, int(box[0]) - 6), max(0, int(box[1]) - 6)
        right, bottom = min(width, int(box[2]) + 7), min(height, int(box[3]) + 7)
        if right <= left or bottom <= top:
            return
        mask = Image.new("L", (right - left, bottom - top), 0)
        shape(ImageDraw.Draw(mask), left, top)
        cover = np.asarray(mask.filter(ImageFilter.GaussianBlur(soft)), np.float32)[..., None] / 255
        across = (np.arange(left, right) - (box[0] + box[2]) / 2) / max(box[2] - box[0], 1)
        light = np.clip(1.12 - 0.9 * np.abs(across + 0.15) ** 1.4, 0.5, 1.15)[None, :, None]
        part = self.picture[top:bottom, left:right]
        part += (np.array(colour, np.float32) * light - part) * cover

    def limb(self, start, end, first, last, colour):
        r = max(first, last) / 2
        box = (min(start[0], end[0]) - r, min(start[1], end[1]) - r, max(start[0], end[0]) + r, max(start[1], end[1]) + r)

        def shape(draw, left, top):
            for i in range(21):
                t = i / 20
                x, y = start[0] + (end[0] - start[0]) * t - left, start[1] + (end[1] - start[1]) * t - top
                s = (first + (last - first) * t) / 2
                draw.ellipse([x - s, y - s, x + s, y + s], fill=255)

        self.part(box, shape, colour)

    def oval(self, box, colour):
        self.part(box, lambda d, x, y: d.ellipse([box[0] - x, box[1] - y, box[2] - x, box[3] - y], fill=255), colour)

    def person(self, j, u):
        """Paints a person. j holds the joints and u the length of the upper body, in pixels."""
        for side, out in (("L", 1), ("R", -1)):
            hip, knee, ankle = j[side + "hip"], j[side + "knee"], j[side + "ankle"]
            self.limb(hip, knee, 0.20 * u, 0.145 * u, TROUSERS)
            self.limb(knee, ankle, 0.14 * u, 0.095 * u, TROUSERS)
            self.limb((ankle[0], ankle[1] + 0.05 * u), (ankle[0] + out * 0.05 * u, ankle[1] + 0.11 * u), 0.12 * u, 0.12 * u, SHOES)
        left, right, lhip, rhip = j["Lsh"], j["Rsh"], j["Lhip"], j["Rhip"]
        neck = ((left[0] + right[0]) / 2, (left[1] + right[1]) / 2)
        self.limb((neck[0], neck[1] - 0.02 * u), (neck[0], neck[1] - 0.2 * u), 0.17 * u, 0.14 * u, SKIN)
        shirt = [(right[0] - 0.05 * u, right[1] - 0.03 * u), (neck[0] - 0.09 * u, neck[1] - 0.09 * u),
                 (neck[0] + 0.09 * u, neck[1] - 0.09 * u), (left[0] + 0.05 * u, left[1] - 0.03 * u),
                 (left[0] + 0.02 * u, left[1] + 0.45 * u), (lhip[0] + 0.09 * u, lhip[1] + 0.06 * u),
                 (rhip[0] - 0.09 * u, rhip[1] + 0.06 * u), (right[0] - 0.02 * u, right[1] + 0.45 * u)]
        xs, ys = [p[0] for p in shirt], [p[1] for p in shirt]
        self.part((min(xs), min(ys), max(xs), max(ys)),
                  lambda d, x, y: d.polygon([(p[0] - x, p[1] - y) for p in shirt], fill=255), SHIRT, 2)
        for side, out in (("L", 1), ("R", -1)):
            shoulder = j[side + "sh"]
            wrist = j[side + "wrist"]
            elbow = (shoulder[0] + 0.54 * (wrist[0] - shoulder[0]) + out * 0.035 * u,
                     shoulder[1] + 0.54 * (wrist[1] - shoulder[1]))
            self.limb(shoulder, elbow, 0.15 * u, 0.115 * u, SHIRT)
            self.limb(elbow, wrist, 0.095 * u, 0.07 * u, SKIN)
            fingers = (wrist[0] + 0.18 * (wrist[0] - elbow[0]), wrist[1] + 0.18 * (wrist[1] - elbow[1]))
            self.limb(wrist, fingers, 0.085 * u, 0.07 * u, SKIN)
        x, y, r = neck[0], neck[1] - 0.38 * u, 0.155 * u
        self.oval((x - r * 1.05, y - r * 1.35, x + r * 1.05, y + r * 0.6), HAIR)
        self.oval((x - r * 0.86, y - r * 0.95, x + r * 0.86, y + r * 1.25), SKIN)
        for s in (-1, 1):
            e, f = x + s * r * 0.36, y + r * 0.08
            self.oval((e - r * 0.17, f - r * 0.09, e + r * 0.17, f + r * 0.09), (245, 245, 245))
            self.oval((e - r * 0.08, f - r * 0.09, e + r * 0.08, f + r * 0.09), (40, 28, 20))
            self.limb((e - r * 0.2, f - r * 0.35), (e + r * 0.2, f - r * 0.35), r * 0.08, r * 0.08, HAIR)
        self.limb((x, y + r * 0.2), (x, y + r * 0.5), r * 0.08, r * 0.12, (168, 116, 90))
        self.limb((x - r * 0.28, y + r * 0.8), (x + r * 0.28, y + r * 0.8), r * 0.1, r * 0.1, (150, 70, 64))


class Networks:
    """Runs the two networks on parts of the last picture."""

    def __init__(self, folder):
        onnxruntime.disable_telemetry_events()
        options = onnxruntime.SessionOptions()
        options.intra_op_num_threads = 4
        # Threads that wait by spinning slow down a laptop on battery power, and everything beside it.
        options.add_session_config_entry("session.intra_op.allow_spinning", "0")
        load = lambda name: onnxruntime.InferenceSession(
            os.path.join(folder, name), options, providers=["CPUExecutionProvider"])
        self.detector = load("pose_detection.onnx")
        self.landmarks = load("pose_landmarks_detector_full.onnx")

    @staticmethod
    def cut(picture, x, y, size, angle, pixels):
        # Skipping pixels instead of averaging them hides a distant person from the detector.
        shrink = int(size / pixels)
        if shrink > 1:
            picture = picture.reduce(shrink)
            x, y, size = x / shrink, y / shrink, size / shrink
        cos, sin, step = math.cos(angle), math.sin(angle), size / pixels
        turned = picture.transform(
            (pixels, pixels), Image.Transform.AFFINE,
            (step * cos, -step * sin, x - size / 2 * (cos - sin), step * sin, step * cos, y - size / 2 * (sin + cos)),
            Image.Resampling.BILINEAR)
        return np.asarray(turned, np.float32)[None] / 255

    def find(self, picture, area):
        return self.detector.run(None, {"input_1": self.cut(picture, *area, 224) * 2 - 1})

    def locate(self, picture, area):
        return self.landmarks.run(["Identity", "Identity_1"], {"input_1": self.cut(picture, *area, 256)})


def main():
    networks, random = Networks(sys.argv[1]), np.random.default_rng(1)
    empty, picture, grain = None, None, None
    for line in iter(sys.stdin.buffer.readline, b""):
        command, _, rest = line.decode().strip().partition(" ")
        numbers = [] if command == "save" else [float(value) for value in rest.split()]
        if command == "camera":
            width, height, sideways, mirrored, noise = int(numbers[0]), int(numbers[1]), numbers[2] > 0, numbers[3] > 0, numbers[4]
            empty = room(width, height, random)
            grain = [random.normal(0, noise * 255, empty.shape).astype(np.float32) for _ in range(6)]
            answer = [np.zeros(1)]
        elif command == "draw":
            canvas = empty.copy()
            for start in range(0, len(numbers), FIGURE):
                joints = {name: (numbers[start + 1 + i * 2], numbers[start + 2 + i * 2]) for i, name in enumerate(JOINTS)}
                Figure(canvas).person(joints, numbers[start])
            canvas += grain[random.integers(len(grain))]
            canvas = canvas[:, ::-1] if mirrored else canvas
            canvas = np.rot90(canvas) if sideways else canvas
            picture = Image.fromarray(canvas.clip(0, 255).astype(np.uint8))
            answer = [np.zeros(1)]
        elif command == "picture":
            size = int(numbers[0]), int(numbers[1])
            # Browsers give four bytes for each pixel. The fourth one means nothing here.
            picture = Image.frombytes("RGB", size, sys.stdin.buffer.read(size[0] * size[1] * 4), "raw", "RGBX")
            answer = [np.zeros(1)]
        elif command == "save":
            picture.save(rest)
            answer = [np.zeros(1)]
        else:
            answer = (networks.find if command == "find" else networks.locate)(picture, numbers)
        for part in answer:
            sys.stdout.buffer.write(np.asarray(part, np.float32).tobytes())
        sys.stdout.buffer.flush()


if __name__ == "__main__":
    main()
