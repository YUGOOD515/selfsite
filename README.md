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

主页是一整版可拖动的邮票，每张对应一件作品。点一张，它沿齿孔掀起成为背板，剪纸从里面立起来。「查看作品」把场景里的那条纸带展开成长卷，收起时按原路返回。滚轮、方向键、拖动、触摸、浏览器前进后退都可用。

网址：`#moviedb` 打开作品，`#moviedb/more` 打开长卷，`#about` 打开关于我（旧的 `#contact` 仍可用）。没有 WebGL 2 或脚本时，页面直接显示文字版。

外观默认跟随系统，点右上角按钮切换；选择与系统一致时恢复跟随，否则存入 `folio.theme`。开启系统的减少动态效果后，切换立即完成，造型静止。

- `main.js` 决定当前状态、镜头、票版和书页的动作，并处理输入与网址。快速连按只更新目的地。
- `engine.js` 是 WebGL 2 渲染：一个镜头、一束光、一张阴影贴图。持续掉帧时降低分辨率，主页静止时停止绘制。
- `scenes.js` 定义每件作品的剪纸和纸带造型。`strip.js` 印制长卷并计算它在造型与平展之间的形状，截图印在同一条纸带上。
- `sheet.js` 决定邮票的位置、大小、画面和作品顺序，也印制背板与地面。`paper.js`、`motif.js` 提供网点、齿孔、邮戳和图案。
- `words.js` 读取文案、切换语言并逐字过渡。`menu.js`、`cities.js` 是右上角的语言与深浅色面板。`zoom.js` 是原图查看。
- `catalogue.js` 记录图片顺序、文件名、宽高比 `ratio`、替代文字和来源。
- 逐字过渡改编自 UI Library 的 Language menu（MIT），许可文件见 `vendor/uilibrary-LICENSE.txt`。

### 多语言

默认中文。右上角可切换 English、日本語、한국어，选择会存入本机的 `folio.lang`。分享链接可用 `?lang=en#moviedb`，网址中的 `zh`、`en`、`ja`、`ko` 优先于本机选择。

中文原文在 `index.html` 和 `catalogue.js`。各章节译文在 `projects.js`，按章节 ID 对应。界面、图注、无障碍文案在 `messages.js`，用中文原文作键，依次对应英、日、韩。修改中文时同步更新键。作品名、角色名和截图保留原貌。

### 素材维护

新增作品时，在 `index.html` 的 `#source` 加一节文案，在 `sheet.js` 的 `PLAN` 与 `ORDER`、`scenes.js` 的 `stages`、`strip.js` 的 `KEY` 与 `FACTS` 各加一项，并补上译文。`catalogue.js` 里每张图都要填 `ratio`（宽除以高）。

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

**GitHub：** my-site 中 HTML / CSS / JavaScript、Wrangler 配置、依赖锁文件、scripts 和 docs，保留 Inter Tight 与 uilibrary 许可证。

**夸克网盘：** 审核后的 my-site/public/assets/ 可作必需配套素材包；assets-source/ 原图、证书、照片另作私人备份，检查展示与再分发权限后再选入分享包。

### 当前限制

现有 Git 忽略 public/assets，克隆后需资源还原；网页运行需要的图片不能只留下空目录。根目录未见独立项目许可证，发布前由作者决定。

本次仅完成本地结构、关键入口与依赖检查，以及 README 准备，未验证全部运行功能。本轮未创建 GitHub 仓库或夸克分享链接，也未上传本次归档；后续归档须经目录所有者批准。

作者自有内容尚未统一选择开源许可证；第三方源码和资源沿用原许可，目录内出现的第三方许可证不自动覆盖其他文件。
<!-- archive-preparation:2026-10-14:end -->
