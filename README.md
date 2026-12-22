# 星河玫瑰 · Stellar Rose

[打开星河玫瑰](https://luck123.github.io/stellar-rose/) · [下载单文件网页](https://raw.githubusercontent.com/Luck123/stellar-rose/main/index.html)

一朵从星光中生长的水晶玫瑰。花瓣会沿螺旋逐层展开，花色、折射光、金色轮廓和银河亮度都可以调整。

## 体验

- 拖动或单指滑动旋转视角，滚轮或双指捏合缩放。双击画面或点「重置视角」回到正面。
- 右上角可以调色、播放音乐和切换全屏。点「保存配色」会把设置保存在当前浏览器。
- 点「重新生长」重播开花。系统开启减少动态效果时，页面初次打开会直接显示盛放状态。
- 选中画布后，方向键可旋转，加减键可缩放，Home 键可复位。

需要支持 WebGL 2 的浏览器。如果内置浏览器没有显示花朵，可以在系统浏览器中打开链接。离线使用时，将 `index.html` 保存到本地，用浏览器打开。

## 开发

使用 Node.js 22 或更高版本。

```sh
npm ci
npm run dev
```

`src/flower.js` 控制花瓣曲面、玻璃着色与茎叶生长，`src/cosmos.js` 控制星带、水波与晶簇，`src/renderer.js` 控制相机、发光和交互。配色在 `src/palette.js` 中定义，`src/music.js` 使用 Web Audio 合成音乐。

## 发布

GitHub Pages 从 `main` 分支的根目录发布。修改源码后执行以下命令，检查效果后将更新的 `index.html` 和源码一起提交至 `main`。

```sh
npm run build:pages
npm test
```

## 致谢

视觉灵感来自 [高橋涼粉的玫瑰视频](https://www.douyin.com/video/7720944794541239723)。项目使用 Three.js、React 和 Tabler Icons，标题使用 Noto Serif SC 字体子集。详见[第三方许可](third-party-notices.txt)。

