# 草稿 — 精选影视灯具规格（未验证，未接入应用）

**来源警告 — 在使用这里的任何数字前先读。**

此表是 2026-08-22 根据 AI 助手对已发布制造商规格的回忆撰写的。它**不是**从获取到的数据表转录的，这里的任何数字都未对照一手来源检查。有些值可能正确；有些肯定错误，或指同一型号名称的不同硬件修订版。

保留它仅作为起点，以备我们日后想填补 Open Fixture Library 在影视/电视器材（Aputure、Nanlite、Creamsource、钨丝菲涅尔、HMI）中留下的空白。**应用中没有任何东西导入此文件。**

在其中任何内容发布之前：

1. 用从制造商当前数据表转录的值替换每一行，并逐行记录数据表 URL + 修订版。
2. 遵守规则 13/28：字段仅在数据表述及时存在；永不从型号名称推断瓦数。
3. 先对照实时的 OFL 快照重新检查每个条目 — 如果 OFL 有该型号，使用 OFL 并删除该行（`catalogMerge.ts` 已优先 OFL）。
4. 将来源提供方标记为 `curated`，以便合并优先顺序（OFL > curated > manual）适用。

| 制造商 | 型号 | 类别 | 功率 (W) | 重量 (kg) | 尺寸 高×宽×深 (mm) | CCT (K) | 光束 (°) | 模式（名称 = 通道） |
|---|---|---|---|---|---|---|---|---|
| Aputure | LS 600c Pro | LED，RGBWW | 720 | 6.2 | — | 2300–10000 | — | CCT 8-bit=4, HSI=5, RGBWW=7, Effects=8 |
| Aputure | LS 300d II | LED，日光 | 350 | 3.7 | — | 5500 | — | 8-bit=1, 16-bit=2 |
| Aputure | Nova P600c | LED 面板，RGBWW | 720 | 11.3 | — | 2000–10000 | — | CCT=4, HSI=5, RGBWW=7, Effects=8 |
| Aputure | Electro Storm CS15 | LED，RGBWW | 1800 | 17.8 | — | 2500–10000 | — | — |
| Aputure | Electro Storm XT26 | LED，双色温 | 2600 | 19.4 | — | 2500–10000 | — | — |
| Aputure | Amaran 200d | LED，日光 | 200 | 2.1 | — | 5600 | — | — |
| Aputure | Amaran 200x | LED，双色温 | 200 | 2.1 | — | 2700–6500 | — | — |
| Nanlite | Forza 720B | LED，双色温 | 800 | 6.0 | — | 2700–6500 | — | CCT 8-bit=2, CCT 16-bit=4 |
| Nanlite | Forza 500 | LED，日光 | 520 | 3.9 | — | 5600 | — | 8-bit=1, 16-bit=2 |
| Nanlite | Forza 300B | LED，双色温 | 350 | 3.3 | — | 2700–6500 | — | CCT 8-bit=2, CCT 16-bit=4 |
| Nanlite | Forza 60 | LED，日光 | 72 | 0.9 | — | 5600 | — | — |
| Nanlite | PavoTube II 30X | LED 灯管，RGBWW | 58 | 1.2 | 1196×50×50 | 2700–12000 | — | CCT=3, HSI=5, RGBWW=7 |
| Nanlite | PavoTube II 15X | LED 灯管，RGBWW | 32 | 0.7 | 616×50×50 | 2700–12000 | — | CCT=3, HSI=5, RGBWW=7 |
| Nanlite | Compac 200 | LED 面板，日光 | 200 | 5.5 | — | 5600 | — | — |
| Creamsource | Vortex8 | LED 面板，RGBW | 650 | 11.8 | 300×600×120 | 2200–15000 | — | CCT=5, HSI=6, RGBW=8, Effects=12 |
| Creamsource | Vortex4 | LED 面板，RGBW | 325 | 6.4 | 300×300×120 | 2200–15000 | — | CCT=5, HSI=6, RGBW=8, Effects=12 |
| Creamsource | Micro Colour | LED 面板，RGBW | 120 | 2.2 | — | 2200–15000 | — | — |
| Litepanels | Gemini 2x1 Soft RGBWW | LED 面板，RGBWW | 325 | 9.0 | 376×703×107 | 2700–10000 | — | CCT=5, HSI=6, RGBW=8 |
| Litepanels | Gemini 1x1 Soft RGBWW | LED 面板，RGBWW | 200 | 5.2 | — | 2700–10000 | — | CCT=5, HSI=6, RGBW=8 |
| Kino Flo | Diva-Lite 400 | 荧光 | 220 | 5.4 | — | 3200–5500 | — | — |
| Kino Flo | Celeb 850 LED DMX | LED 面板 | 880 | 19.0 | — | 2500–9900 | — | — |
| Kino Flo | Freestyle 31 LED | LED 面板 | 150 | 6.0 | — | 2500–9900 | — | — |
| ARRI | Orbiter | LED，RGBACL | 500 | 10.5 | — | 2000–20000 | — | CCT=6, HSI=7, RGBW=8 |
| ARRI | M18 | HMI，日光 | 1800 | 8.8 | — | 6000 | 20–60 | — |
| ARRI | M40 | HMI，日光 | 4000 | 18.3 | — | 6000 | 18–52 | — |
| ARRI | M8 | HMI，日光 | 800 | 6.9 | — | 6000 | 18–55 | — |
| ARRI | 300 Plus | 钨丝菲涅尔 | 300 | 2.7 | — | 3200 | 11–54 | — |
| ARRI | 650 Plus | 钨丝菲涅尔 | 650 | 3.7 | — | 3200 | 11–53 | — |
| ARRI | 1000 Plus | 钨丝菲涅尔 | 1000 | 6.4 | — | 3200 | 11–51 | — |
| ARRI | T2 | 钨丝菲涅尔 | 2000 | 8.5 | — | 3200 | 12–52 | — |
| ARRI | T5 | 钨丝菲涅尔 | 5000 | 17.5 | — | 3200 | 11–52 | — |
| Mole-Richardson | 1K Baby Solarspot | 钨丝菲涅尔 | 1000 | 6.8 | — | 3200 | — | — |
| Mole-Richardson | 2K Junior Solarspot | 钨丝菲涅尔 | 2000 | 11.3 | — | 3200 | — | — |
| Mole-Richardson | 5K Senior Solarspot | 钨丝菲涅尔 | 5000 | 20.4 | — | 3200 | — | — |
| Mole-Richardson | 10K Tener Solarspot | 钨丝菲涅尔 | 10000 | 43.1 | — | 3200 | — | — |
| Mole-Richardson | 650W Tweenie Solarspot | 钨丝菲涅尔 | 650 | 3.6 | — | 3200 | — | — |
| ETC | Source Four 750 W | 成像灯，钨丝 | 750 | 7.3 | — | 3250 | — | — |
| Godox | VL300 | LED，日光 | 300 | 3.4 | — | 5600 | — | — |
| Godox | SL-60W | LED，日光 | 60 | 1.7 | — | 5600 | — | — |
| Godox | M600D | LED，日光 | 740 | 6.6 | — | 5600 | — | — |
| Dedolight | DLH4 | 钨丝 | 150 | 0.9 | — | 3200 | — | — |
| Quasar Science | Rainbow 2 4ft | LED 灯管，RGBX | 100 | 1.4 | 1219×43×43 | 1000–10000 | — | CCT=4, HSI=6, RGBX=8, Pixel 8-bit=24 |
| Quasar Science | Double Rainbow 4ft | LED 灯管，RGBX | 200 | 2.7 | 1219×76×43 | 1000–10000 | — | CCT=4, HSI=6, RGBX=8, Pixel 8-bit=48 |

因 OFL 已收录而从本草稿删除的型号：ARRI SkyPanel
S30-C/S60-C/S120-C/S360-C、ARRI L5-C/L7-C/L10-C、Aputure LS 600d/LS 600d Pro/
LS 600x Pro/LS 1200d Pro/LS 300x/Nova P300c、Astera Titan/Helios/Hyperion/NYX/
AX3、Kino Flo Celeb 250/450/201、Dedolight DLED4-BI/DLED7-BI、ETC Source Four
LED 系列。
