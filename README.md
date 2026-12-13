# Core Items · 核心物资栏

在 Mindustry 安卓版顶部显示本队的核心库存。沿用桌面版的物资图标、数量缩写、排列顺序和半透明黑底。整块物资栏允许触摸穿透，可以直接在上面拖动画面。

[下载 ZIP](https://github.com/Lunareith/mindustry-core-items/archive/refs/heads/main.zip) · [反馈问题](https://github.com/Lunareith/mindustry-core-items/issues)

## 安装

在游戏的「模组」页面选择「从 GitHub 导入」，输入下方仓库名，按提示重启游戏。

```text
Lunareith/mindustry-core-items
```

也可以直接下载 ZIP，在「模组」页面选择从文件导入，无需解压。两种方式任选一种。

## 显示与调整

进入有己方核心的地图，物资首次进入核心后就会显示。本局已出现的物资耗尽后保留数字 0。切换地图后，列表随原版界面重置。

打开「设置 → 图形」即可调整下列选项。默认每行 4 种，7 种物资会排成两行，第一行 4 种，第二行 3 种。

| 选项 | 默认值 | 可调范围 |
| --- | --- | --- |
| 显示核心物资栏 | 开启 | 开启或关闭 |
| 物资栏缩放 | 100% | 50%–150% |
| 每行物资数量 | 4 | 2–8 |
| 物资栏顶部间距 | 0 | 0–100 个界面单位 |
| 物资栏背景不透明度 | 60% | 0%–100% |

横屏时，「暂停」和「核心正在遭受攻击」共用物资栏下方的一行。两条提示切换时，旧文字用 60 毫秒淡出，新文字再用 60 毫秒淡入。背景与物资栏等宽，切换时保持原位。暂停期间警报计时停止，恢复游戏后继续显示剩余时间。没有提示时不占空间。竖屏、关闭物资栏或列表为空时，沿用游戏原本的暂停和受袭提示布局。

物资栏显示时，Boss 预告、区块消息、科技解锁等顶部弹窗会从物资栏下方滑出。若有暂停或受袭提示、Boss 血条或任务文字，弹窗会移到它们下方。保存蓝图等渐隐提示也会自动避让。多条通知同时出现时向下排列，保留原版动画和显示时长。屏幕中央的公告及服务器自行指定位置的弹窗保持原位。

隐藏帧率面板后，物资栏会利用空出的空间。两侧空间不足时，物资栏会居中缩小，屏幕过窄时则移到两侧控件下方。如果摄像头开孔挡住数字，可以增大顶部间距。

## 兼容性

- 面向安卓，最低游戏版本为 build 146。纯客户端脚本，服务器和其他玩家无需安装。桌面端保留游戏自带的物资栏。
- 复用原版 [CoreItemsDisplay](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/ui/CoreItemsDisplay.java)，库存读取和数量更新由游戏负责。模组物资遵循相同的显示规则。
- 在 v146 和 v160.8 的脚本引擎及界面组件上做了模拟测试，覆盖连续暂停和恢复、提示淡入淡出、受袭计时、顶部通知叠放、连续解锁、横竖屏切换、库存变化、触摸命中、设置和换图重置。尚未在安卓真机测试。
- 其他修改顶部界面的模组可能影响布局。如出现重叠，先停用其他库存栏模组。若无法识别原版组件，本模组会跳过挂载。

## English

Show the native desktop core inventory on Mindustry mobile. Import `Lunareith/mindustry-core-items` in the Mods menu or import the ZIP directly, then restart. In landscape, the pause and core attack messages share one row below the inventory. Only the text fades during the 120 ms switch. The native warning timer stops while paused. Sliding notifications and fading messages stack below the inventory, status line, visible boss bar and mission text. Custom-positioned popups keep their original placement. Open Settings → Graphics to adjust visibility, scale, columns, top margin and background opacity.
