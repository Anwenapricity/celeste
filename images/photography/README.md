# 摄影相册

「精选影像」放在 `selected/`，「与你同行」放在 `together/`。原始素材为原神游戏内取景，保留原图、画幅和画面标识。

把新照片放进任一相册文件夹，或直接新建一个相册文件夹。支持 PNG、JPG、JPEG 和 WebP。然后在项目目录运行：

```powershell
& 'E:\miniconda3\envs\anwen\python.exe' scripts/build_previews.py
```

构建会扫描相册、更新首页封面和张数、更新影像集的缩略图网格，并在 `images/previews/` 生成最大边为 480 和 1440 像素的 WebP。构建只更新 `code.html` 和 `gallery.html` 内生成标记之间的相册内容，原图供大图模式使用。禁用 JavaScript 时仍可按相册链接浏览静态网格并打开原图。

相册名默认使用文件夹名，照片按文件名排序，首张作为封面。可在 `albums.json` 选填 `title` 和 `cover` 指定相册名和封面，封面会排到相册首张。也可在 `photos` 下按文件名选填 `title`、`caption` 和供辅助技术使用的 `alt`。标题和说明只在大图模式中出现。

首页相册沿用影像集的照片顺序。多张照片的相册支持左右拖动，也可以聚焦相册后按左右方向键切换。
