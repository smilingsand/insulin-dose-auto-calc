"""生成 PWA 图标（frontend/public/*.png）：蓝底白色水滴，水滴里一个蓝色十字。

只用标准库（zlib + struct 写 PNG），不引入 Pillow。图案在中间 60% 区域内，
满足 maskable 图标的安全区要求（四周裁掉 10% 也不会切到图案）。

运行：uv run python scripts/make_icons.py
"""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parent.parent / "frontend" / "public"
BLUE = (0x18, 0x5F, 0xA5)  # 与 ARCHITECTURE 5.4 的主色一致
WHITE = (255, 255, 255)
SS = 3  # 每个像素 SS×SS 个采样点做抗锯齿


def _in_drop(x: float, y: float) -> bool:
    """水滴形状，坐标和尺寸都是 0..1 的相对值。圆 + 从顶点引出的两条切线围成的三角形。"""
    cx, cy, r, ay = 0.5, 0.58, 0.20, 0.17  # 圆心、半径、顶点 y
    if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
        return True
    d = cy - ay
    y_t = cy - r * r / d  # 切点的 y
    x_off = r * math.sqrt(1 - (r / d) ** 2)  # 切点相对中轴的水平距离
    if ay <= y <= y_t:
        return abs(x - cx) <= x_off * (y - ay) / (y_t - ay)
    return False


def _in_cross(x: float, y: float) -> bool:
    cx, cy, half, thick = 0.5, 0.58, 0.085, 0.032
    vertical = abs(x - cx) <= thick and abs(y - cy) <= half
    horizontal = abs(y - cy) <= thick and abs(x - cx) <= half
    return vertical or horizontal


def _color(x: float, y: float) -> tuple[int, int, int]:
    if _in_cross(x, y):
        return BLUE
    return WHITE if _in_drop(x, y) else BLUE


def render(size: int) -> bytes:
    rows = bytearray()
    for py in range(size):
        rows.append(0)  # PNG 行滤波类型 0
        for px in range(size):
            r = g = b = 0
            for sy in range(SS):
                for sx in range(SS):
                    x = (px + (sx + 0.5) / SS) / size
                    y = (py + (sy + 0.5) / SS) / size
                    cr, cg, cb = _color(x, y)
                    r, g, b = r + cr, g + cg, b + cb
            n = SS * SS
            rows += bytes((r // n, g // n, b // n))
    return bytes(rows)


def write_png(path: Path, size: int) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        body = tag + data
        crc = zlib.crc32(body) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + body + struct.pack(">I", crc)

    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))  # 8 位 RGB
        + chunk(b"IDAT", zlib.compress(render(size), 9))
        + chunk(b"IEND", b"")
    )
    path.write_bytes(png)
    print(f"wrote {path} ({size}x{size}, {len(png)} bytes)")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # iOS 的 apple-touch-icon 不能有透明，图标是满铺蓝底，系统自己加圆角
    for name, size in (("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)):
        write_png(OUT_DIR / name, size)


if __name__ == "__main__":
    main()
