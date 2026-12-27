# 圣诞岛 · Winter in the middle of the sea

一个纯前端的 3D 雪夜圣诞岛体验：海上小岛、松林、亮灯木屋、灯塔、极光、星空与持续飘落的雪。使用 Three.js 和原生 HTML/CSS/JavaScript 构建，无需打包工具。

## 本地预览

ES 模块需要通过本地 HTTP 服务打开（不要直接双击 `index.html`）。在项目目录执行：

```bash
python3 -m http.server 8000
```

然后打开 <http://localhost:8000>。

也可以使用 VS Code 的 Live Server 插件。

## 交互

- 电脑：鼠标拖动环绕观察，滚轮缩放
- 手机 / 平板：单指拖动环绕观察，双指缩放；按钮支持直接点按
- 手机布局会自动放宽视野并降低部分渲染负载
- 「飘雪」：开关雪花
- 「环绕」：开关自动旋转
- 「归位」：恢复初始视角

- 点「登岛漫游」进入第一人称：手机用左下角摇杆移动，在场景上滑动转视角；电脑用 WASD 移动，按住鼠标拖动看四周。
- 点「返回全景」或按 Esc 退出漫游；「归位」回到登岛起点或全景默认视角。

## 在线部署

在支持 GitHub Pages 的仓库打开 **Settings → Pages**，选择 **Deploy from a branch**，分支选 `main`、目录选 `/ (root)`。若私有仓库的套餐不支持 Pages，可部署到其他静态托管服务。

## 技术说明

- Three.js 通过 unpkg 加载；需要联网和支持 WebGL 2 的浏览器。Google Fonts 不可用时会回退到系统字体。
- 页面没有构建步骤，GitHub Pages 可直接托管。
- 小岛和场景道具均由程序化几何体生成，不依赖外部图片素材。
