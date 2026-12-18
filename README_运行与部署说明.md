# 《触摸时间：寒露·纸纹秋信》HTML5 互动游戏运行与在线链接部署说明

## 一、本地一键运行（离线免联网，零外部依赖）

1. 双击本目录中的 `start_game.bat`（或在终端运行 `py -m http.server 8765`），浏览器自动打开 `http://127.0.0.1:8765/index.html`；
2. 也可直接双击 `index.html` 在 Chrome / Edge 中离线体验（使用本地 HTTP 启动可同时支持“一键导出高清刻纸书签 PNG”）。

## 二、公开可访问的在线 HTML 链接（已部署就绪）

- **在线永久 HTTPS 游玩链接（GitHub Pages）**：`https://dreambloomdesign-code.github.io/yueqing-hanlu-game/`
- **源码仓库**：`https://github.com/dreambloomdesign-code/yueqing-hanlu-game`
- 综合展示海报右下角二维码已同步更新为直连上述在线链接，手机、平板及电脑扫码或点击链接即可直接游玩四幕互动剧场并观览完整影片。

## 三、核心目录结构（含全部源文件）

- `index.html`：主剧场入口（含四幕互动关卡、完整影片剧场、刻纸图鉴、四层景深拆解开关与作品说明）
- `css/style.css`：乐清首饰龙背光剪纸剧场视觉样式系统
- `js/data.js`：二十四节气寒露科普数据、物候辨真题库、四位原创角色与乐清细纹工艺考据
- `js/audio.js`：四乐章江南室内乐 BGM 调度、12 镜普通话旁白与 Web Audio 拟音引擎
- `js/game.js`：黄道日晷物理拖拽、露霜双窗调温实验、三候交互、秋叶色素混色实验室、雁荡采茶与手账书签生成器
- `assets/`：12 镜乐清细纹刻纸 2K 原画、角色设定图、四层前景与云纹遮罩图层、高清黄道日晷与四枚秋信印章、原创配乐与 12 镜旁白、片头循环视频与完整科普影片
