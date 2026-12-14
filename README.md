# 手势圣诞树相册

**简体中文** · [English](README.en.md)

`gesture-christmas-tree` 是一个把照片做成 **3D 粒子圣诞树相册** 的 Agent Skill。用 Codex 或 Python 生成一个 HTML 文件，就能把整本相册发给朋友。

<p align="center">
  <img src="assets/preview/tree.jpg" width="49%" alt="深蓝星空下，金色灯带缠绕着粒子圣诞树">
  <img src="assets/preview/album.jpg" width="49%" alt="圣诞树展开后，五幅冬日插画环绕星核旋转">
</p>

张开手掌，圣诞树散成星尘，照片围着树顶的星星旋转。用食指指向一张照片，捏合拇指和食指就能看大图。松开手指，照片回到轨道。握拳，星尘重新聚成树。

隔空手势需要联网和摄像头权限。用鼠标、触屏或键盘可以在浏览器里离线看完整本相册。

**先试玩**　[下载源码 ZIP](https://github.com/Walk-With-Wind/gesture-christmas-tree/archive/refs/heads/main.zip)，解压后双击 `assets/template/index.html`。点一下树身，就能看到上图中的五幅冬日插画。想试自己的照片，点「照片」→「添加照片」→「查看相册」。

## 安装并在 Codex 中使用

准备好 Git、Node.js（含 `npx`）和 Python 3.9 或更高版本。在要制作相册的项目目录运行 [Skills CLI](https://skills.sh/docs/cli) 安装命令。

```sh
npx skills add Walk-With-Wind/gesture-christmas-tree -a codex
```

默认安装到当前项目的 `.agents/skills/gesture-christmas-tree/`。想在所有项目中使用，安装时加上 `-g` 即可。安装后在 Codex CLI 或 IDE 扩展中输入 `$`，选择 `gesture-christmas-tree`。如果列表没有更新，重启 Codex 再试。详见 [Codex 技能文档](https://developers.openai.com/codex/skills/)。

把想分享的照片放进项目里的 `photos/` 文件夹，试试这段提示词。

> 用 `$gesture-christmas-tree` 把 `./photos` 里的照片做成 `gift.html`。标题写「我们的十二月」，寄语写「明年也一起看雪吧」。用冰蓝配色和纸质相框，每组最多 4 张，保留隔空手势和手机触控。

还没选好照片时，可以先让 Codex 用内置插画制作预览。

## 直接用 Python 制作

只需要 Git 和 Python 3.9+，脚本只用标准库。在空目录运行下面两条命令，再双击生成的 `demo.html`。

```sh
git clone https://github.com/Walk-With-Wind/gesture-christmas-tree.git
python3 gesture-christmas-tree/scripts/create.py demo.html
```

在 `demo.html` 旁边新建 `photos/` 文件夹，把照片放进去。在同一目录运行下面的命令，就能生成可以直接发送的 `gift.html`。

```sh
python3 gesture-christmas-tree/scripts/create.py gift.html \
  --photos ./photos \
  --title "我们的十二月" --caption "明年也一起看雪吧" \
  --palette ice --frame paper --per-page 4
```

**分享前请检查照片。** `--photos` 只读取文件夹顶层的 JPG、JPEG、PNG 和 WebP，按文件名自然排序（`2.jpg` 在 `10.jpg` 之前）。原图和其中的拍摄地点等元数据都会写入 HTML。可以先准备压缩过、已移除定位信息的副本。通过网页「照片」按钮或拖放添加的图片仅在本次浏览中有效，刷新后就会消失。

## 浏览相册

控件会在静置几秒后淡出。移动鼠标或轻点空白处即可唤回。

| 想做什么 | 操作 |
| --- | --- |
| 展开或收拢 | 点树身展开，点中央的星星收拢。也可以按空格键 |
| 转动和缩放 | 拖动旋转，滚轮或双指缩放，按 `0` 重置缩放 |
| 看大图 | 点相框查看原比例照片，左右滑动翻看，点照片外侧放回 |
| 切换照片组 | 点「下一组」或按 `←` / `→`。看大图时，方向键切换单张照片 |
| 沉浸浏览 | 按 `H` 隐藏标题、寄语和控件。再按一次或轻点空白处恢复 |

### 开启隔空手势

点「开启手势」并允许摄像头访问。页面会从 jsDelivr 和 Google 下载 MediaPipe 运行库及手部模型，在浏览器内识别手势。预览窗只显示手部骨架。点「关闭手势」即可停止摄像头。

如果双击打开的页面无法使用摄像头，在 `gift.html` 所在目录运行以下命令，然后打开 [本机相册](http://127.0.0.1:8000/gift.html)。部署到网站时请使用 HTTPS。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

## 定制样式

| 参数 | 效果 |
| --- | --- |
| `--palette` | `gold` 暖白金（默认）、`ice` 冰蓝、`rose` 粉紫 |
| `--frame` | `glass` 玻璃相框（默认）或 `paper` 纸质相框 |
| `--per-page`、`--grouping` | 默认每组最多 6 张。7 张照片用 `balanced` 均分为 4 + 3，用 `fixed` 分为 6 + 1 |
| `--dust-density`、`--dust-glow`、`--dust-speed` | 分别调整星尘的密度、亮度和公转速度 |
| `--frame-scale` | 调整环绕相框的大小，保留大图的原始比例 |
| `--immersive` | 打开时直接进入沉浸模式，适合录屏 |
| `--no-hands` | 移除摄像头模块，保留鼠标、触屏和键盘操作 |
| `--template ./my-tree` | 使用自己修改过的模板目录。可以先复制整份 [assets/template](assets/template/) 并将副本命名为 `my-tree` |
| `--force` | 覆盖已有的输出文件，默认遇到同名文件会停止 |

运行 `python3 gesture-christmas-tree/scripts/create.py --help` 查看参数范围。想修改动画节奏或接入已有网站，可参考[定制指南](references/customize.md)。

[Skill 说明](SKILL.md) · [MIT 许可证](LICENSE)
