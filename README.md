# 译光 · LyricLume

[中文](README.md) · [English](README.en.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Русский](README.ru.md) · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md)

<img src="docs/demo.gif" width="620" alt="LyricLume 演示">

**给 Spotify 加上逐字染色歌词，并把歌词翻译成你的语言。**

原文直接取 Spotify 自带歌词（不爬取、不会匹配错歌），翻译支持 **中文 / English / 日本語 / 한국어 / Русский / Español / Français / العربية** 八种语言。译文会自动换成你界面语言对应的版本，也可以随时手动切换。

> Word-level karaoke lyrics for Spotify, translated into **中文 · English · 日本語 · 한국어 · Русский · Español · Français · العربية**. Originals come from Spotify itself; translations are machine-generated (no API key, no account).

---

## 按钮在哪

| 位置 | 按钮 | 用途 |
|---|---|---|
| ![播放栏](docs/btn-playerbar.png) | `LL` | 打开全屏歌词面板（也可 `Ctrl+Shift+L`） |
| ![播放列表](docs/btn-playlist.png) | `↑` / `◉` | 回到列表顶部 / 定位到正在播放的那首 |
| ![歌词面板](docs/btn-overlay.png) | `译` / `中` | 显示·隐藏译文 / 切换翻译语言 |

---

## 特性

- **逐字染色**：按 QQ 音乐的逐字时间轴，从左到右连续扫过，不是整句突变
- **翻译同步**：译文按原文词时长切分，原文唱到哪，译文跟到哪
- **一屏一句不挤**：当前句放大，其余保持白色，深色/浅色背景下都看得清
- **8 种语言翻译**：中文 / English / 日本語 / 한국어 / Русский / Español / Français / العربية，默认跟随界面语言，可在色板下方切换
- **翻译开关**：右上角「译 / TR / 訳 / 번역 / ПЕР / TRAD」按钮，一键显示/隐藏；目标语言与原文相同时自动变灰
- **播放栏入口**：歌词面板入口是播放栏里的 LL 按钮（也可 Ctrl+Shift+L）
- **播放列表浮动按钮**：右上角「回到顶部」和「回到正在播放」，随时定位当前歌曲
- **悬停跳转**：鼠标移到某句，右侧浮出 `▶ 0'47''`，点播放键从那里开始
- **滚轮 / 拖拽**：歌词可以手动上下滑，松手 4 秒后自动回到当前句
- **封面展开**：点封面放大，歌词右移缩小，歌名渐隐
- **9 组配色**：3×3 色板，随便挑
- **本地缓存**：同一首歌只请求一次，切歌秒出
- **零账号**：不需要登录 QQ 音乐，不需要任何 API Key

---

## 已知问题

| 现象 | 原因 / 说明 |
|---|---|
| 某些歌没有翻译，或翻译是空的 | 免费翻译接口（Google / Bing / Yandex）按 IP 限流，短时间内请求过多会被暂时拒绝。已做缓存与三个通道兜底，通常过几十分钟自动恢复 |
| 翻译质量不如人工 | 目前是机器翻译。歌词的意象、韵脚、双关会有损失；能看懂，但不一定优美 |
| 重启后第一首歌，「回到正在播放」按钮可能定位不到 | Spotify 在没有实际开始播放时不会记录「当前是列表第几首」，只能定位已经渲染出来的行。**点一下播放（哪怕立刻暂停）** 即可恢复正常 |
| 中文翻译不再来自 QQ / 网易云 | 原文改用 Spotify 自带歌词后，翻译走机器翻译；仅在 Spotify 没有歌词时才回退到 QQ / 网易云（那时才有人工翻译） |

---

## 安装

### 前置条件

| 需要 | 说明 |
|---|---|
| Windows | 只支持 Windows 桌面版 |
| [Spotify 官网版](https://www.spotify.com/download/windows/) | **微软商店版不支持**，必须是官网 .exe 安装版 |
| [Node.js](https://nodejs.org/) | LTS 版即可 |
| [Spicetify](https://spicetify.app/) | 脚本会自动安装 |

### 一键安装

```powershell
# 下载本仓库后，在仓库目录里右键「使用 PowerShell 运行」
.\install.ps1
```

脚本会做这些事：

1. 检查 Node.js / Spotify / Spicetify
2. 把程序文件装到 `%LOCALAPPDATA%\LyricLume`
3. 把扩展装到 `%APPDATA%\spicetify\Extensions\lyriclume.js`
4. 注册到 Spicetify 配置并应用补丁
5. 创建开机自启（检测到 Spotify 启动时，才拉起本地代理）

装完**完全退出 Spotify**（托盘图标也要退），重新打开即可。

### 手动安装

<details>
<summary>展开</summary>

```powershell
# 1. 装 Spicetify
iwr -useb https://raw.githubusercontent.com/spicetify/cli/main/install.ps1 | iex
spicetify backup apply

# 2. 拷文件
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\LyricLume\server"
Copy-Item .\server\*.mjs "$env:LOCALAPPDATA\LyricLume\server"
Copy-Item .\extension\lyriclume.js "$env:APPDATA\spicetify\Extensions\"

# 3. 在 %APPDATA%\spicetify\config-xpui.ini 里把 extensions 改成
#    extensions = lyriclume.js

# 4. 重新打补丁
spicetify apply

# 5. 启动代理
node "$env:LOCALAPPDATA\LyricLume\server\proxy.mjs"
```

</details>

---

## 使用

1. 播放任意一首歌
2. 点播放器上的 **歌词** 按钮，打开 Spotify 原生歌词面板
3. 面板标题右侧会有绿色的 **译光** 按钮，点它
4. 全屏歌词从按钮处展开

| 操作 | 效果 |
|---|---|
| `Ctrl + Shift + L` | 打开 / 关闭全屏歌词 |
| `Esc` | 关闭 |
| 左上角 ⌄ | 关闭 |
| 翻译按钮「译」 | 显示 / 隐藏译文 |
| 点封面 | 放大封面，歌词右移缩小 |
| 滚轮 / 按住拖动 | 手动滚动歌词 |
| 悬停歌词 | 右侧显示 `▶ 时间`，点 ▶ 跳转 |

---

## 工作原理

```
Spotify 客户端
   │  Spicetify 注入扩展
   ├─ 读当前歌曲（标题 / 歌手 / 时长）
   │
   ├─→ http://127.0.0.1:8787  （本地代理，Node）
   │        ├─ 搜索 QQ 音乐，按时长+歌手+标题打分匹配
   │        ├─ 拉取 QRC 逐字歌词 + 翻译 LRC
   │        ├─ 3DES 解密 + zlib 解压
   │        └─ 返回统一 JSON
   │
   └─ 渲染：逐字染色 + 译文同步
```

**为什么需要本地代理**：Spotify 的渲染进程既没有 Node 权限，也受 CORS 限制，无法直接请求 QQ 音乐接口。代理只监听 `127.0.0.1:8787`，不对外暴露。

**为什么不直接读 Spotify 的歌词**：Spotify 的歌词来自 Musixmatch，日语歌大多没有中文翻译。QQ 音乐的翻译是用户贡献的，质量更好。

---

## 已知限制

- **只支持 Windows 桌面版**，手机和网页版不行
- 依赖 Spotify 客户端结构，Spotify 大版本更新后可能需要重新 `spicetify apply`
- QQ 音乐接口是非公开接口，未来可能变更；匹配失败时会显示提示
- 少部分歌曲 QQ 音乐没有歌词或没有翻译
- 翻唱 / Live 版 / 纯音乐可能匹配错歌曲

### Spotify 自动更新后按钮消失了？

Spotify 每次自动更新都会覆盖 Spicetify 打的补丁，插件随之失效（表现：歌词栏里看不到「译光」按钮，或界面直接报「出错了，请重新加载」）。

**恢复步骤：**

```powershell
spicetify backup apply   # Spotify 大版本更新后必须重建备份
spicetify apply          # 小版本更新一般只需要这条
```

然后完全退出 Spotify（包括托盘）重新打开。如果界面仍报错，在 Spotify 里按 `Ctrl + Shift + R` 强制刷新一次。

> 改过扩展代码后也要 `spicetify apply`：Spicetify 是把扩展**复制**进应用目录的，只改源文件不会生效，而且加载有缓存，必须强刷。

### 一键修复与防更新助手（推荐）

不想敲命令行的话，可以直接在 [Releases 页面](https://github.com/Violet-Evergarden1041/lyriclume/releases/latest) 下载 **`LyricLume-Helper.exe`**（独立小工具，仅 ~20 KB，源码开源在 `tools/helper/LyricLumeHelper.cs`）：

- **一键修复插件**：自动关闭 Spotify → 重打 `spicetify backup apply` 补丁 → 拉起本地代理 → 重启 Spotify
- **锁定 / 解锁 Spotify 自动更新**：通过锁定 `%LOCALAPPDATA%\Spotify\Update` 目录权限拦截静默更新（兼容新版 Spotify `1.3.13+`，不受 Spicetify 特征码失效影响）
- **环境诊断**：一键检测 Spotify 版本、补丁状态、8787 代理与更新锁状态

> 注：工具未购买付费数字签名，首次打开若弹出 Windows SmartScreen 提示，点击「更多信息 → 仍要运行」即可。

### 手动命令行：关掉 Spotify 自动更新

Spicetify 自带这个开关，关掉之后补丁不会再被覆盖，插件可以长期稳定使用。

```powershell
spicetify spotify-updates block     # 关闭 Spotify 自动更新
spicetify spotify-updates unblock   # 需要更新 Spotify 时恢复
```

代价是 Spotify 不再自动升级。想升级时的正确顺序是：

```powershell
spicetify spotify-updates unblock
# 打开 Spotify，等它更新完，再完全退出
spicetify backup apply
spicetify spotify-updates block     # 更新完再关掉
```

### 常见问题

| 现象 | 原因 | 解决 |
|---|---|---|
| 歌词栏里没有「译光」按钮 | Spotify 更新把补丁冲掉了 | `spicetify backup apply` |
| 按钮是灰的，提示「没有这首歌的歌词」 | Spotify 自己对这首歌没歌词，歌词栏不渲染 | 按 `Ctrl + Shift + L` 直接打开全屏歌词 |
| 界面报「出错了，请重新加载」 | 补丁与新版 Spotify 不匹配 | 先 `spicetify apply`，再 `Ctrl + Shift + R` |
| 按钮能点但歌词不出来 | 本地代理没起来 | 重开 Spotify，或手动 `node server\proxy.mjs` |

---

## 开发

```
lyriclume/
├─ src/
│  ├─ lyriclume.src.js     扩展源码（CSS 处留 __QQL_CSS__ 占位）
│  └─ style.css            样式
├─ tools/build.mjs         构建：把 CSS 内联进源码
├─ extension/lyriclume.js  构建产物（Spicetify 实际加载的文件）
├─ server/
│  ├─ proxy.mjs            本地 HTTP 代理
│  ├─ qq.mjs               QQ 音乐搜索 / 歌词 / 匹配
│  └─ qrc-des.mjs          QRC 解密（3DES + zlib）
├─ install.ps1
├─ uninstall.ps1
└─ docs/
```

**构建 + 安装一条龙：**

```powershell
node tools/build.mjs
Copy-Item .\extension\lyriclume.js "$env:APPDATA\spicetify\Extensions\"
spicetify apply
```

改样式只需要动 `src/style.css`，改逻辑动 `src/lyriclume.src.js`，**不要直接改 `extension/lyriclume.js`**（它每次构建都会被覆盖）。

改了 `server/` 里的东西，重启代理即可。

---

## 开发记录

踩坑记录、技术细节、设计取舍都在 [docs/DEVLOG.md](docs/DEVLOG.md)。

## 致谢

- [Spicetify](https://github.com/spicetify/cli) —— 让这一切成为可能
- [LDDC](https://github.com/chenmozhijin/LDDC) —— QRC 解密的参考实现
- [applemusic-like-lyrics](https://github.com/amll-dev/applemusic-like-lyrics) —— 歌词格式解析的参考

---

## 许可

[GPL-3.0](LICENSE)。QRC 解密部分移植自 GPL-3.0 的 LDDC，因此本项目同样使用 GPL-3.0。

本项目和 Spotify、腾讯音乐均无关联。歌词版权归各自权利人所有，本工具仅做实时抓取与展示，不存储、不分发歌词内容。
