#!/usr/bin/env python3
"""把相册模板及可选的本地照片合成为 HTML，无需安装 Python 依赖。"""

import argparse
import base64
import json
from pathlib import Path
import re

TEMPLATE = Path(__file__).resolve().parent.parent / "assets" / "template"
IMAGES = {".jpg": "jpeg", ".jpeg": "jpeg", ".png": "png", ".webp": "webp"}
VISUAL = {
    "dustDensity": ("--dust-density", 0.0, 2.5, "展开后额外星尘的密度"),
    "dustGlow": ("--dust-glow", 0.0, 2.0, "星尘辉光强度"),
    "dustSpeed": ("--dust-speed", 0.0, 4.0, "星尘相对公转速度"),
    "frameScale": ("--frame-scale", 0.55, 1.25, "轨道相框的尺寸倍率"),
}
CONFIG = re.compile(r'<script id="settings" type="application/json">(.*?)</script>', re.S)
SOURCE = re.compile(r'<script src="([\w./-]+\.js)"></script>|<link rel="stylesheet" href="([\w./-]+\.css)">')


def natural(path):
    return [int(x) if x.isdecimal() else x for x in re.split(r"(\d+)", path.name.casefold())]


def pictures(directory):
    files = sorted((p for p in directory.iterdir()
                    if p.is_file() and not p.name.startswith(".") and p.suffix.lower() in IMAGES),
                   key=natural)
    if not files:
        raise ValueError("图片目录中没有 JPG、PNG 或 WebP 文件")
    data = []
    for path in files:
        kind = IMAGES[path.suffix.lower()]
        raw = path.read_bytes()
        if not {"jpeg": raw.startswith(b"\xff\xd8\xff"), "png": raw.startswith(b"\x89PNG\r\n\x1a\n"),
                "webp": raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"}[kind]:
            raise ValueError(f"图片格式与扩展名不符，请检查 {path.name}")
        data.append("data:image/" + kind + ";base64," + base64.b64encode(raw).decode("ascii"))
    return data


def build(args):
    source = args.template.resolve()
    html = (source / "index.html").read_text(encoding="utf-8")
    match = CONFIG.search(html)
    if not match:
        raise ValueError("找不到 settings 配置")
    config = json.loads(match.group(1))
    for name in ("title", "caption", "palette", "perPage", "frame", "grouping"):
        value = getattr(args, name)
        if value is not None:
            config[name] = value
    for key, (flag, low, high, _) in VISUAL.items():
        value = getattr(args, key)
        if value is not None:
            if not low <= value <= high:
                raise ValueError(f"{flag} 取值范围为 {low:g} 到 {high:g}")
            config[key] = value
    if args.immersive:
        config["immersive"] = True
    if args.no_hands:
        config["hands"] = False
    if args.photos:
        config["photos"] = pictures(args.photos)
    if not isinstance(config["perPage"], int) or config["perPage"] < 1:
        raise ValueError("每组张数需要为正整数")
    if any(config[key] <= 0 for key in ["count", "unfold", "fold", "focus"]):
        raise ValueError("粒子数量与动画时长需要大于零")

    # 用 JSON 转义阻止标题或图注被 HTML 解释为结束标签。
    packed = json.dumps(config, ensure_ascii=False, allow_nan=False).replace("<", r"\u003c")
    html = html[:match.start(1)] + packed + html[match.end(1):]

    def inline(tag):
        js, css = tag.groups()
        path = (source / (js or css)).resolve()
        if not path.is_relative_to(source):
            raise ValueError("模板资源需要位于模板目录中")
        if js == "hands.js" and not config["hands"]:
            return """<script>Evergreen.hands = () => { Evergreen.el('camera').hidden = true; };</script>"""
        content = path.read_text(encoding="utf-8")
        if js:
            content = re.sub(r"</script", lambda m: r"<\/" + m[0][2:], content, flags=re.I)
            return f"<script>\n{content}\n</script>"
        return f"<style>\n{content}\n</style>"

    result = SOURCE.sub(inline, html)
    output = args.output.expanduser().resolve()
    if output == source / "index.html":
        raise ValueError("输出路径与模板入口相同，请换一个文件名")
    if output.suffix.lower() not in (".html", ".htm"):
        raise ValueError("请指定 .html 文件作为输出路径")
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w" if args.force else "x", encoding="utf-8") as handle:
        handle.write(result)
    print(f"已生成 {output}（{len(config['photos'])} 张内嵌照片）")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="输出 HTML 文件")
    parser.add_argument("--template", type=Path, default=TEMPLATE, help="自定模板目录")
    parser.add_argument("--photos", type=Path, help="要内嵌的图片目录，按文件名自然排序")
    parser.add_argument("--title", help="树上方的标题")
    parser.add_argument("--caption", help="标题下方的寄语")
    parser.add_argument("--palette", choices=("gold", "ice", "rose"), help="预设配色")
    parser.add_argument("--per-page", type=int, dest="perPage", help="每组照片上限")
    parser.add_argument("--frame", choices=("glass", "paper"), help="相框材质")
    parser.add_argument("--grouping", choices=("balanced", "fixed"), help="均衡分组或按固定张数分页")
    for key, (flag, low, high, label) in VISUAL.items():
        parser.add_argument(flag, type=float, dest=key, metavar="N",
                            help=f"{label}（{low:g}～{high:g}）")
    parser.add_argument("--immersive", action="store_true", help="打开时进入沉浸模式，轻点空白处退出")
    parser.add_argument("--no-hands", action="store_true", help="生成不含摄像头模块的页面")
    parser.add_argument("--force", action="store_true", help="覆盖已有的输出 HTML")
    args = parser.parse_args()
    try:
        build(args)
    except FileExistsError:
        parser.error("输出文件已存在，请换一个路径或使用 --force 覆盖")
    except (ValueError, OSError, KeyError, TypeError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
