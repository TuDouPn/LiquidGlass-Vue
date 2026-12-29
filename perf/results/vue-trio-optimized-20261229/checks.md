# 功能检查

## 玻璃与交互

```text
Surface defaults, dynamic inheritance, overrides, dark cards and colored groups OK
Form submissions, interrupted switch, grouped search and dialog button isolation OK
Wrapped inline backgrounds and borders OK
Painted button stretches and settles OK
First pull reuses only a static texture, including same-task invalidation
4096×6144 JPEG painted twice from a 3996768 pixel bitmap
white center wave, rejected work and buffer cleanup OK
black left wave, rejected work and buffer cleanup OK
8 options, scroll unlocked after 482 ms
40 options, scroll unlocked after 477 ms
80 options, scroll unlocked after 467 ms
Short mouse and touch swipes, release jitter and direction changes OK
Swipe action shadow fades past the track edge OK
Keyboard focus reveals the last action in a narrow swipe list OK
Five swipe exits, focus, gap closure, reinsertion and reduced motion OK
Keyboard focus stays visible on ready glass controls and Checkbox OK
Search divider fades on clearing and returns on retyping OK
Popup triggers stay centred through dialog entry, parent scaling and zero-scale reveal OK
Sheet reopens during exit on the first click OK
Tab Bar outside release, focus, drag and disabled destinations OK
Date Reel wheel input and interrupted confirmation gestures OK
Slider pointer, keyboard, readout and form values OK
Late selection preserves the new search query OK
Reset ignores late action success and failure, next action runs once OK
Sheet default close button, hidden button, keyboard resize, Escape and focus return with reduced motion OK
Tab Bar touch tracking, outside release and gesture cancellation OK
Sheet footer button samples the frosted surface OK
Sheet refraction tracks the backdrop during a drag and after snapping OK
Sheet reopens during exit on the first tap OK
Sheet handle, independent scrolling at each stop, pinned footer, dismissal and speed OK
```

## 控件渲染

```text
Drag reversal, cancellation, touch, keyboard and disabled controls OK
Theme, accent, shape, size, DPR, reduced motion and remount pixels OK
Context loss fallback and restoration OK
Desktop resize, fractional DPR and full repaint OK
```

## 故障隔离

```text
Lens, grouped button and step failures isolated. Recovery and log counts OK.
```

## 分批准备与最后一项选择

```text
touch 80 1 batches, last choice OK
keyboard 80 1 batches, last choice OK
touch 80 5 batches, last choice OK
keyboard 120 0 batches, last choice OK
touch 40 -1 batches, last choice OK
```

## 导航纹理专项，关闭 2D Canvas 硬件加速

```text
Keyboard navigation, fast reversal, cancellation and disabled release OK
Active lens label and icon texture changes and restoration OK
Static refresh and live canvas changes without DOM mutations OK
Dark hybrid, vertical layout, resize, remount, context loss and new engine OK
Desktop mouse and reduced motion OK with WebGL2
Desktop mouse and reduced motion OK without WebGL2
```

## 默认加速路径的未通过项

Chrome 开启 2D Canvas 硬件加速时，check-tabs.mjs 在深色模式调整尺寸后与全新挂载的背景纹理逐字节比较失败。原版和优化版在对应状态下的哈希完全相同。诊断读取 205 × 108 纹理的 RGBA 数据，发现 x=4、y=0–34 的蓝色通道差 1 级，其他字节一致。[哈希与坐标](texture-check.json)记录了两版结果。原断言保留。单独加 --disable-accelerated-2d-canvas 后原脚本通过，正式性能样本均使用默认硬件加速。
