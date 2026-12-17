# folio. / 个人网站

纯 HTML、CSS 和 JavaScript，部署为 Cloudflare Workers Static Assets。站点文件位于 `my-site/public/`，不需要构建步骤或运行时框架。

## 本地预览与部署

```powershell
cd my-site
npm install
npx wrangler dev
```

本地预览通常位于 http://127.0.0.1:8787。首次部署前运行 `npx wrangler login` 完成 Cloudflare 授权，然后运行 `npx wrangler deploy`。

## 作品展示页

网页有序言、十一个项目与联系页。可用滚轮、方向键、翻页按钮和触摸滑动换页。右上角目录支持直达任一作品，网址保留项目锚点。开启系统减少动态效果后会直接切换。

默认跟随系统外观。右上角的外观按钮可选择跟随系统、浅色或深色。浏览器在本地用 `folio.theme` 保存选择，同一站点的标签页会同步。切换外观时，纸带按新配色重新绘制，当前作品和折页位置保持不变。画廊保留原图颜色。

- `app.js` 处理页码、历史记录、键盘和触摸。「查看作品」打开左侧文字和右侧叠放图片，小屏采用上下布局。悬停或用键盘聚焦可将图片置顶。点击打开原图，再点一次放大细节。支持方向键、滑动换图和 Escape 逐层返回。
- `gallery.js` 在项目停留后低优先级预载当前组的其余缩略图，跳过快速掠过的项目和浏览器标记为节省流量的连接。小屏画廊按正文下方的剩余空间缩放，长内容仍可滚动。
- `ribbon.js` 用三维折线与纸宽方向生成纸面，沿折痕加密采样，正交投影到 Canvas。纸带、标题与页码共用连续的翻页位置。连点只更新目的页，途中可以反向。快速经过的页面使用小尺寸印样，停下后恢复高清。鼠标经过会微调视角。
- `proof.js` 将整条印样从折叠状态推近，绕在同一个圆柱面上。文字、图案和打孔随纸面转动，两侧逐渐淡出。`roll.js` 用 WebGL 2 绘制曲面，无法使用时由 Canvas 2D 绘制。拖动纸面、点相邻印样、横滑触控板或按左右键换折。松开后按速度和距离吸附，关闭时回到原项目。
- `print.js` 绘制印刷版面，`press.js` 在支持模块 Worker 和 OffscreenCanvas 的浏览器中预制相邻印样和高清折页。玫粉、深粉及等宽字体由 `style.css` 中的变量控制。
- `catalogue.js` 按本机已有素材记录画廊顺序、文件名、替代文字和图表来源。每组首图也是印刷封面。更换素材时同步修改清单，生成同名缩略图。原图和缩略图均放在 `my-site/public/assets/`。
- 英文显示字体 Inter Tight 与 Lucide 图标均由本地 `vendor/` 提供，授权文件位于同一目录。旧版 ASCII 动画和滚动模块已退出页面加载路径。

### 多语言

默认中文。右上角可切换 English、日本語、한국어，选择会存入本机的 `folio.lang`。分享链接可用 `?lang=en#moviedb`，网址中的 `zh`、`en`、`ja`、`ko` 优先于本机选择。

中文原文在 `index.html` 和 `catalogue.js`。各章节译文在 `projects.js`，按章节 ID 对应。界面、图注、无障碍文案在 `messages.js`，用中文原文作键，依次对应英、日、韩。修改中文时同步更新键。作品名、角色名和截图保留原貌。

### 素材维护

新增作品时，保持 `index.html` 的章节、`print.js` 的印样与背面标题、`ribbon.js` 的折角顺序一致。竖屏游戏截图沿用 `catalogue.js` 中别烂尾的 `layout: "phones"`，原始画幅为 432 × 850。

汽车研究的第一张图更新后，在能加载 Playwright 和 Chromium 的环境里运行 `node scripts/build_chart_cover.cjs`，生成纸带专用的 `assets/thumbs/autoResearch/figure-01.webp`。缺少缩略图时纸带会回退到 SVG，详情页始终使用 SVG 原图。

汽车研究图表由 `scripts/build_auto_figures.py` 从本机项目工作簿及新闻归档汇总生成，网页只包含汇总图，不包含原始业务数据或新闻正文。全国新能源汽车产量来自国家统计局 2024、2025 年统计公报。样本和公式见 `docs/auto-figures.md`。使用安装了 `openpyxl` 的 Python 运行该脚本；若项目不在默认位置，先设置 `AUTO_RESEARCH_PROJECT` 为项目目录。

所有项目与游戏的 WebP 缩略图统一由 `python scripts/build_thumbnails.py` 从原图生成，需要 Pillow。缩略图与原图同名，仅扩展名改为 `.webp`；人物立绘上限为 480×720，其余图片为 960×600。可用 `--directory loreal` 只生成指定素材目录的缩略图，可搭配 `--files slide-02.png slide-03.png` 仅生成指定原图的缩略图，用 `--output <目录>` 指定生成目录，原图保留用于放大查看。


## Git 与本地素材

Git 只管理源码、配置和说明，不管理图片文件（包括 SVG 图表）。`my-site/public/assets/` 为本地发布素材；`assets-source/unused/` 保存当前页面不用的旧素材和 PNG 缩略图，位于发布目录之外。忽略规则统一位于根目录 `.gitignore`，文本文件统一使用 LF。

克隆仓库后须从本地素材备份恢复 `my-site/public/assets/`，再进行预览或部署。图表可由研究脚本重建，缩略图可由统一脚本重建；截图、立绘和建筑照片原图仍须单独保存。图片忽略规则影响 Git，不影响 Wrangler 发布本地 `public/` 目录。

页面视觉效果由网站所有者检查。`output/playwright/` 中的旧记录属于先前页面版本，不能作为本轮视觉验收依据。

素材命名统一为 `项目名_内容分类_说明.扩展名`；文件名变化必须同步图片清单、静态备用图与同名 WebP 缩略图。2026-10-09 的旧名、新名和 SHA-256 对照见 [素材重命名对照表](docs/asset-renames-2026-10-09.csv)。原图与已有缩略图仅重命名，内容保持不变；自动生成的汽车研究图表保留脚本的序号命名；QuantChain 演示稿保留 slide-XX 页码命名，以便核对选图。


<!-- archive-preparation:2026-10-14:start -->
## 使用与归档说明（2026-10-14）

my-site/public 是作品展示网站，包含项目介绍、图表与图片放大交互，使用 Wrangler 配置本地预览与发布。源图与网页展示资源分开放置。

### 结构与入口

- `README.md`：页面、素材恢复与预览说明。
- [my-site/package.json](my-site/package.json)：本地预览脚本。
- [my-site/wrangler.jsonc](my-site/wrangler.jsonc)：网站配置。
- [scripts/build_thumbnails.py](scripts/build_thumbnails.py)：缩略图生成。
- [scripts/build_auto_figures.py](scripts/build_auto_figures.py)：研究汇总图生成。
- [docs/auto-figures.md](docs/auto-figures.md)：图表口径。

### 使用前提

先按原 README 恢复 my-site/public/assets/；在 my-site 执行 npm ci、npm run dev 进行本地预览。缩略图脚本需 Pillow，研究图脚本需 openpyxl 和外部 AUTO_RESEARCH_PROJECT 数据；外部研究原件不在本目录。本轮未执行部署。

### 归档分工

**GitHub：** my-site 中 HTML / CSS / JavaScript、Wrangler 配置、依赖锁文件、scripts 和 docs，保留 Lucide 许可证。

**夸克网盘：** 审核后的 my-site/public/assets/ 可作必需配套素材包；assets-source/ 原图、证书、照片另作私人备份，检查展示与再分发权限后再选入分享包。

### 当前限制

现有 Git 忽略 public/assets，克隆后需资源还原；网页运行需要的图片不能只留下空目录。根目录未见独立项目许可证，发布前由作者决定。

本次仅完成本地结构、关键入口与依赖检查，以及 README 准备，未验证全部运行功能。本轮未创建 GitHub 仓库或夸克分享链接，也未上传本次归档；后续归档须经目录所有者批准。

作者自有内容尚未统一选择开源许可证；第三方源码和资源沿用原许可，目录内出现的第三方许可证不自动覆盖其他文件。
<!-- archive-preparation:2026-10-14:end -->
