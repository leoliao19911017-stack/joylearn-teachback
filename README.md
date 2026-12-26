![JoyLearn Teachback · 今天，换你来教。三块积木排在前面，第四块藏在左后方。](docs/cover.svg)

# JoyLearn Teachback

**给孩子一个当老师的机会，给创作者一套能拆开改的互动教学框架。**

四块积木，孩子看图，家长只听口令。孩子说“放在后面”，家长把第四块放在了右后方。

> “你说放后面，我放这儿也对呀。到底是哪一块的后面？”

一句追问，让孩子有机会重新观察、补上漏掉的条件，再把这一步教给别人。这个开源项目从这样的课堂瞬间出发。

**[下载离线试玩版](https://github.com/leoliao19911017-stack/joylearn-teachback/releases/latest/download/joylearn.html)**　·　[设计你的一课](docs/authoring.md)　·　[定制合作](#custom)　·　[MIT](LICENSE)

原生 JavaScript　 /　 零运行时依赖　 /　 3 节原创课 · 9 轮互动　 /　 中文界面

## 先玩一轮，约三分钟

1. 下载上面的 `joylearn.html`，用电脑或平板浏览器打开。无需注册，断网也能用。手机若只显示文件预览，请选择用浏览器打开。
2. 打开「积木盲搭」，准备四块相同的积木或瓶盖。两人坐在桌子同一侧。孩子看图后按「藏起画面」，家长照孩子的口令摆。
3. 答对后，试试「家长可以这样问」。让孩子指一指、重新摆，或者换个说法。展开「回看思路」再对照。
4. 明天重新打开，选同一课的「直接试隔天题」。没有搭档也可以选「我想自己练」，让玩偶当学生。

| 原创示例 | 你会遇到的误会 | 讲清楚之后，再换什么？ |
| --- | --- | --- |
| [数学 · 积木盲搭](lessons/blocks.json) | “放后面”有三个合法位置 | 换到另一列，从哪个方向才能看出变化？ |
| [语文 · 幕布后面是谁](lessons/clues.json) | 听见木鞋声就认定了演员 | 两位演员都戴圆帽时，哪条新线索有用？ |
| [英语 · 会换位的卡片](lessons/directions.json) | 明明拿对了卡片，却走反了方向 | 想让卡片回到原位，哪一个英文词需要变？ |

## 费曼学习法，在这里怎么落地？

我们把[费曼学习法的四个步骤](https://www.k-state.edu/aac/success-tools/collection/Feynman_Technique.pdf)做成了一场有听众的小游戏。每个教案只抓一个问题，孩子在尝试和讲解之间来回走。

| 教学动作 | 在产品里 | 留给作者的设计问题 |
| --- | --- | --- |
| 弄懂一件小事 | 看场景、选答案 | 哪个细节决定答案？ |
| 教给别人 | 藏图，指挥家长做一次 | 听众能据此做出什么动作？ |
| 找到缺口 | 答错可重试，主动查看一步提示，听众也能追问 | 说漏哪句话会产生另一种合理结果？ |
| 简化并重讲 | 指、摆、画，或换一句自己的话 | 换一个条件后，还能讲明白吗？ |

最后加一轮可以留到隔天的变题。应用只在内存里记录尝试次数、是否看提示和自述。**“我讲好了”只代表孩子的选择。** 应用不录音，不做口语评分，不判断学习效果。切换课程或关闭页面会清空本轮进度。

## 从源码运行

需要 Node.js 22 或更新版本。整个过程无需安装依赖。

```sh
git clone https://github.com/leoliao19911017-stack/joylearn-teachback.git
cd joylearn-teachback
node --test
node scripts/build.mjs
node scripts/check-public.mjs
```

用浏览器打开生成的 `dist/joylearn.html`。单文件内包含课程、样式和引擎，换电脑只拷贝这一个文件即可。下载仓库源码 ZIP 后，也可直接从测试命令开始。

### 第一次改课

打开 [lessons/clues.json](lessons/clues.json)，把第一轮 `ask` 改成“如果我没听清帽子的形状，还能猜到是谁吗？”。重新构建，刷新本地文件，答题后展开追问就能看到变化。

想试试**改一个位置，图和核对结果一起变**？另有一个[命令行积木实验](examples/blocks-cli/README.md)，按坐标计算三视图。在项目根目录运行 `node examples/blocks-cli/play.mjs`。它使用单独的几何题卡，网页示例则由作者编写每轮问题和答案。

### 把引擎接到自己的产品里

```js
import { createSession } from './src/engine.mjs'
import { readFile } from 'node:fs/promises'

const lesson = JSON.parse(await readFile('lessons/blocks.json', 'utf8'))
const session = createSession(lesson)
session.dispatch({ type: 'start' })

// 在真实界面中，index 来自学习者点选的选项。
const state = session.dispatch({ type: 'answer', index: 1 })
console.log(state.phase) // teach
console.log(lesson.rounds[state.index].ask)
```

[教学引擎](src/engine.mjs)只处理状态与校验。[界面](demo/view.mjs)负责显示、藏图和输入。[构建器](scripts/build.mjs)把课程和界面装进同一个文件。可以换掉整个界面，继续用同一份课和测试。

<a id="custom"></a>

## 有一页讲不清的内容，想做成互动产品？

给我一段你有权使用的原创例子，再告诉我谁在学、常在哪一步误会、最后希望对方能独立做什么。可以从一节可试玩的样课开始。

| 你已经有 | 可以一起做 | 怎么验收 |
| --- | --- | --- |
| 教案、培训材料、操作说明 | 梳理误解，画三幕分镜，设计家长或同伴任务 | 看试用者能否把一步操作教给另一个人 |
| 产品想法或已有原型 | 设计触屏交互、错误反馈、独立练习和新场景 | 在目标设备走完正确、错误、重试和换题路径 |
| 多课内容或现有网站 | 定制题型、编辑流程、数据适配与离线交付 | 新增一课、断网重开、重复构建并复测 |

**[发起一次公开的定制讨论](https://github.com/leoliao19911017-stack/joylearn-teachback/issues/new?template=custom.md)**　请先用自编的匿名示例。Issue 全网可见，请勿提交儿童信息、联系方式、未公开教案和商业细节。委托范围、工期、权属和费用另行约定。

## 参与与许可

欢迎提交一条更好的家长追问、一个原创变式，或一份能重现问题的测试。改动前请阅读[贡献约定](CONTRIBUTING.md)和[安全说明](SECURITY.md)。

代码、示例题卡和仓库内的原创图形采用 [MIT 许可证](LICENSE)。这里是独立整理的教学框架与示例。线上产品的品牌、角色形象、原书、配音、账号与后台服务均未随仓库提供。
