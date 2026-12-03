"""
Generates a 60-frame, 1080x608 WebP sequence where EVERY part (all 4 flaps)
of the original wax-sealed envelope unfolds outward in 3D perspective:
  - Frame 0 (0%): Exact original closed envelope.
  - Wax seal separates, then Top, Left, Right, and Bottom flaps all fold
    outward around their outer edges, revealing the full shaded interior.
"""

from pathlib import Path
import math
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance

SRC_IMAGE = Path(
    r"C:\Users\lucta\.gemini\antigravity\brain\d7223c8d-714b-43f1-bde1-277e65da0b5a\.user_uploaded\media_1796267437218_3cf4a8ca.jpg"
)
OUT_DIR = Path(__file__).parent / "frames"

TARGET_W = 1080
TARGET_H = 608
NUM_FRAMES = 60


def ease_in_out_cubic(t: float) -> float:
    t = max(0.0, min(1.0, t))
    if t < 0.5:
        return 4.0 * t * t * t
    return 1.0 - pow(-2.0 * t + 2.0, 3) / 2.0


def clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))


def build_paper_patch(base_rgb: Image.Image, w: int, h: int) -> Image.Image:
    """
    Create a natural cream paper texture of size (w, h) sampled from clean
    regions of the original envelope.
    """
    bw, bh = base_rgb.size
    patch = base_rgb.crop(
        (int(bw * 0.20), int(bh * 0.03), int(bw * 0.80), int(bh * 0.25))
    )
    pw, ph = patch.size

    out = Image.new("RGB", (w, h))
    blend_h = 28
    alpha_grad = Image.new("L", (w, ph), 255)
    apx = alpha_grad.load()
    for y in range(blend_h):
        a = int(255 * (y / blend_h))
        for x in range(w):
            apx[x, y] = a

    row_img = patch.resize((w, ph), Image.Resampling.BICUBIC)
    for idx, y in enumerate(range(0, h, ph - blend_h)):
        shift = (idx * 173) % w
        shifted = ImageChops.offset(row_img, shift, 0)
        if idx == 0:
            out.paste(shifted, (0, 0))
        else:
            rgba = shifted.convert("RGBA")
            rgba.putalpha(alpha_grad)
            out_rgba = out.convert("RGBA")
            out_rgba.paste(rgba, (0, y), rgba)
            out = out_rgba.convert("RGB")
    return out


def extract_wax_seal(base_rgb: Image.Image) -> tuple[Image.Image, tuple[int, int, int, int]]:
    w, h = base_rgb.size
    sx0 = int(360 * w / 1024)
    sy0 = int(165 * h / 576)
    sx1 = int(660 * w / 1024)
    sy1 = int(445 * h / 576)

    mask = Image.new("L", (w, h), 0)
    px = base_rgb.load()
    mpx = mask.load()

    for y in range(sy0, sy1):
        for x in range(sx0, sx1):
            r, g, b = px[x, y]
            redness = r - max(g, b)
            if redness > 38 and r > 55:
                alpha = int(min(255, max(0, (redness - 38) * 6.5)))
                mpx[x, y] = alpha

    mask = mask.filter(ImageFilter.MaxFilter(3))
    mask = mask.filter(ImageFilter.MinFilter(3))
    mask = mask.filter(ImageFilter.GaussianBlur(1.2))

    bbox = mask.getbbox()
    seal_rgba = base_rgb.convert("RGBA")
    seal_rgba.putalpha(mask)
    return seal_rgba.crop(bbox), bbox


def poly_mask(w: int, h: int, pts: list[tuple[int, int]], blur: float = 1.5) -> Image.Image:
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    if blur > 0:
        mask = mask.filter(ImageFilter.GaussianBlur(blur))
    return mask


def build_flap_masks(w: int, h: int) -> dict[str, Image.Image]:
    sx = w / 1024.0
    sy = h / 576.0

    top_pts = [
        (0, 0),
        (w, 0),
        (int(1024 * sx), int(22 * sy)),
        (int(995 * sx), int(55 * sy)),
        (int(940 * sx), int(98 * sy)),
        (int(824 * sx), int(181 * sy)),
        (int(674 * sx), int(283 * sy)),
        (int(555 * sx), int(364 * sy)),
        (int(528 * sx), int(380 * sy)),
        (int(512 * sx), int(384 * sy)),
        (int(496 * sx), int(380 * sy)),
        (int(469 * sx), int(364 * sy)),
        (int(350 * sx), int(284 * sy)),
        (int(200 * sx), int(179 * sy)),
        (int(84 * sx), int(96 * sy)),
        (int(29 * sx), int(52 * sy)),
        (0, int(20 * sy)),
    ]

    bottom_pts = [
        (0, h),
        (int(36 * sx), int(556 * sy)),
        (int(350 * sx), int(284 * sy)),
        (int(512 * sx), int(265 * sy)),
        (int(674 * sx), int(283 * sy)),
        (int(988 * sx), int(556 * sy)),
        (w, h),
    ]

    left_pts = [
        (0, int(20 * sy)),
        (int(350 * sx), int(284 * sy)),
        (int(36 * sx), int(556 * sy)),
        (0, h),
    ]

    right_pts = [
        (w, int(22 * sy)),
        (w, h),
        (int(988 * sx), int(556 * sy)),
        (int(674 * sx), int(283 * sy)),
    ]

    return {
        "top": poly_mask(w, h, top_pts, 1.4),
        "bottom": poly_mask(w, h, bottom_pts, 1.4),
        "left": poly_mask(w, h, left_pts, 1.4),
        "right": poly_mask(w, h, right_pts, 1.4),
    }


def build_clean_bottom_body(
    base_rgb: Image.Image, seal_bbox: tuple[int, int, int, int]
) -> Image.Image:
    w, h = base_rgb.size
    sx = w / 1024.0
    sy = h / 576.0
    env_body = base_rgb.copy()

    patch_src = base_rgb.crop(
        (int(350 * sx), int(442 * sy), int(674 * sx), int(565 * sy))
    )
    sw, sh = patch_src.size
    pw = seal_bbox[2] - seal_bbox[0] + 40
    ph = seal_bbox[3] - seal_bbox[1] + 40
    px0 = max(0, seal_bbox[0] - 20)
    py0 = max(0, seal_bbox[1] - 20)

    tiled = Image.new("RGB", (pw, ph))
    for ty in range(0, ph, sh):
        for tx in range(0, pw, sw):
            tiled.paste(patch_src, (tx, ty))

    feather = Image.new("L", (pw, ph), 0)
    ImageDraw.Draw(feather).ellipse((12, 12, pw - 12, ph - 12), fill=255)
    feather = feather.filter(ImageFilter.GaussianBlur(14.0))

    patch_rgba = tiled.convert("RGBA")
    patch_rgba.putalpha(feather)

    body_rgba = env_body.convert("RGBA")
    body_rgba.paste(patch_rgba, (px0, py0), patch_rgba)
    return body_rgba.convert("RGB")


def build_full_interior(paper_tex: Image.Image) -> Image.Image:
    """
    Warm, softly shaded interior of the completely unfolded envelope.
    """
    w, h = paper_tex.size
    interior = ImageEnhance.Brightness(paper_tex).enhance(0.90)
    interior = ImageEnhance.Color(interior).enhance(1.05)

    # Soft radial vignette so the center feels like a warm open interior
    vig = Image.new("L", (w, h), 255)
    vpx = vig.load()
    for y in range(h):
        dy = (y - h * 0.5) / (h * 0.5)
        for x in range(w):
            dx = (x - w * 0.5) / (w * 0.5)
            d2 = dx * dx * 0.65 + dy * dy * 0.85
            vpx[x, y] = int(255 * max(0.76, 1.0 - 0.16 * d2))

    interior = ImageChops.multiply(interior, Image.merge("RGB", (vig, vig, vig)))

    # Subtle inner fold crease lines showing where the 4 flaps hinge
    draw = ImageDraw.Draw(interior, "RGBA")
    pad_x = int(w * 0.04)
    pad_y = int(h * 0.05)
    draw.rectangle(
        (pad_x, pad_y, w - pad_x, h - pad_y),
        outline=(155, 112, 76, 48),
        width=2,
    )
    return interior


def shade_rgba(img: Image.Image, factor: float) -> Image.Image:
    if factor >= 0.999:
        return img
    r, g, b, a = img.split()
    rgb = ImageEnhance.Brightness(Image.merge("RGB", (r, g, b))).enhance(factor)
    sr, sg, sb = rgb.split()
    return Image.merge("RGBA", (sr, sg, sb, a))


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("frame_*.webp"):
        old.unlink()

    orig = Image.open(SRC_IMAGE).convert("RGB")
    base_rgb = orig.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)

    paper_tex = build_paper_patch(base_rgb, TARGET_W, TARGET_H)
    seal_rgba, seal_bbox = extract_wax_seal(base_rgb)
    masks = build_flap_masks(TARGET_W, TARGET_H)
    clean_body = build_clean_bottom_body(base_rgb, seal_bbox)
    interior_bg = build_full_interior(paper_tex)

    # Extract each of the 4 flaps cleanly
    top_flap = base_rgb.convert("RGBA")
    top_flap.putalpha(masks["top"])

    bottom_flap = clean_body.convert("RGBA")
    bottom_flap.putalpha(masks["bottom"])

    left_flap = clean_body.convert("RGBA")
    left_flap.putalpha(masks["left"])

    right_flap = clean_body.convert("RGBA")
    right_flap.putalpha(masks["right"])

    seal_cx = (seal_bbox[0] + seal_bbox[2]) * 0.5
    seal_cy = (seal_bbox[1] + seal_bbox[3]) * 0.5
    seal_w = seal_bbox[2] - seal_bbox[0]
    seal_h = seal_bbox[3] - seal_bbox[1]

    print(f"Generating {NUM_FRAMES} frames (4-flap full open) at {TARGET_W}x{TARGET_H}...")

    for i in range(NUM_FRAMES):
        p = i / (NUM_FRAMES - 1)

        if i == 0:
            frame_rgb = base_rgb.copy()
        else:
            # 0.00 -> 0.24: Wax seal unpeels
            # 0.12 -> 0.72: Top flap lifts open
            # 0.28 -> 0.88: Left & Right flaps open outward
            # 0.36 -> 0.96: Bottom flap folds downward
            t_seal = ease_in_out_cubic(clamp01(p / 0.24))
            t_top = ease_in_out_cubic(clamp01((p - 0.12) / 0.60))
            t_sides = ease_in_out_cubic(clamp01((p - 0.28) / 0.60))
            t_bot = ease_in_out_cubic(clamp01((p - 0.36) / 0.60))

            canvas = interior_bg.convert("RGBA")

            # --- 1. Left & Right Flaps unfolding outward ---
            theta_s = t_sides * (math.pi * 0.56)
            cos_s = math.cos(theta_s)
            if cos_s > 0.02:
                fw = max(2, int(TARGET_W * cos_s))
                # Left flap (hinged at x=0)
                lf = shade_rgba(
                    left_flap.resize((fw, TARGET_H), Image.Resampling.BICUBIC),
                    1.0 - 0.10 * math.sin(theta_s),
                )
                canvas.paste(lf, (0, 0), lf)
                # Right flap (hinged at x=TARGET_W)
                rf = shade_rgba(
                    right_flap.resize((fw, TARGET_H), Image.Resampling.BICUBIC),
                    1.0 - 0.10 * math.sin(theta_s),
                )
                canvas.paste(rf, (TARGET_W - fw, 0), rf)

            # --- 2. Bottom Flap unfolding downward (hinged at y=TARGET_H) ---
            theta_b = t_bot * (math.pi * 0.56)
            cos_b = math.cos(theta_b)
            if cos_b > 0.02:
                bh = max(2, int(TARGET_H * cos_b))
                bf = shade_rgba(
                    bottom_flap.resize((TARGET_W, bh), Image.Resampling.BICUBIC),
                    1.0 - 0.10 * math.sin(theta_b),
                )
                canvas.paste(bf, (0, TARGET_H - bh), bf)

            # --- 3. Top Flap unfolding upward (hinged at y=0) ---
            theta_t = t_top * (math.pi * 0.58)
            cos_t = math.cos(theta_t)
            if cos_t > 0.02:
                th = max(2, int(TARGET_H * cos_t))
                # Soft drop shadow under lifting top flap
                sh_op = int(95 * math.sin(theta_t) * (1.0 - t_top * 0.35))
                if sh_op > 2:
                    sh_m = masks["top"].resize((TARGET_W, th), Image.Resampling.BILINEAR)
                    sh_full = Image.new("L", (TARGET_W, TARGET_H), 0)
                    sh_full.paste(sh_m, (0, int(16 * math.sin(theta_t))))
                    sh_full = sh_full.filter(ImageFilter.GaussianBlur(14.0))
                    sh_layer = Image.new("RGBA", (TARGET_W, TARGET_H), (0, 0, 0, 0))
                    sh_layer.paste(
                        (65, 35, 16),
                        (0, 0),
                        sh_full.point(lambda v: int(v * sh_op / 255.0)),
                    )
                    canvas = Image.alpha_composite(canvas, sh_layer)

                tf = shade_rgba(
                    top_flap.resize((TARGET_W, th), Image.Resampling.BICUBIC),
                    1.0 - 0.10 * math.sin(theta_t),
                )
                canvas.paste(tf, (0, 0), tf)

                # Wax seal rides on top flap tip
                seal_lift_y = -int(14 * t_seal * (1.0 - t_top))
                new_seal_cy = int(seal_cy * cos_t) + seal_lift_y
                new_seal_h = max(4, int(seal_h * max(0.08, cos_t)))
                new_seal_w = int(seal_w * (1.0 + 0.025 * t_seal * (1.0 - t_top)))

                if new_seal_cy + new_seal_h // 2 > 0:
                    resized_seal = seal_rgba.resize(
                        (new_seal_w, new_seal_h), Image.Resampling.BICUBIC
                    )
                    canvas.paste(
                        resized_seal,
                        (int(seal_cx - new_seal_w / 2), int(new_seal_cy - new_seal_h / 2)),
                        resized_seal,
                    )

            frame_rgb = canvas.convert("RGB")

        out_path = OUT_DIR / f"frame_{i:03d}.webp"
        frame_rgb.save(out_path, "WEBP", quality=86, method=6)

    total_kb = sum(p.stat().st_size for p in OUT_DIR.glob("frame_*.webp")) / 1024.0
    print(
        f"Done! {NUM_FRAMES} frames generated. Total size: {total_kb:.1f} KB ({total_kb/NUM_FRAMES:.1f} KB/frame)"
    )


if __name__ == "__main__":
    main()
