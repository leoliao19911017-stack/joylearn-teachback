[![JoyLearn Teachback · 今天，换你来教。点图访问六爸趣学官网](docs/cover.svg)](https://joylearn.liuba-ai.com/)

# 六爸趣学 · JoyLearn Teachback

**[打开六爸趣学官网 ↗](https://joylearn.liuba-ai.com/)**　·　**[下载离线小课](https://github.com/leoliao19911017-stack/joylearn-teachback/releases/latest/download/joylearn.html)**<br>
[家长陪练单](docs/at-the-table.md)　·　[自己做一课](docs/authoring.md)　·　[定制开发](#custom)

我给儿子做互动课时，给自己加了一个限制。孩子按下「藏起画面」，就算答对了，我也看不到图。他得想办法让我听懂，才能带我把四块积木摆对。

这是从[六爸趣学](https://joylearn.liuba-ai.com/)里整理出来的开源教学框架。官网可以体验小学语数英同步互动课。这里放了可独立运行的教学引擎和三节原创小课，欢迎拿去改、接到自己的项目里。

**原生 JavaScript**　/　**零运行时依赖**　/　**3 节课 · 9 轮互动**　/　**[MIT](LICENSE)**

## 先试试当学生

> 「前面摆三块，剩下一块放后面。」

如果我只听见这句话，手里的第四块能往哪儿放？

![前排相同，第四块分别放在左后、中后和右后，三种摆法都符合这句口令。](docs/three-places.svg)

<details>
<summary><strong>点开看我会怎么追问</strong></summary>

我把它放到右边那块后面，再问孩子「这儿也算后面呀，你想让我放在哪一块后面？」

孩子可以把图翻回来看看，补上一句「最左边那块的后面」，也可以抓着我的手，把积木移到那个位置。

等他教会我，再把第四块悄悄挪到中间那块后面。现在只从正面看，能发现我动过哪一块吗？

</details>

## 用一份文件上三节小课

[下载 joylearn.html](https://github.com/leoliao19911017-stack/joylearn-teachback/releases/latest/download/joylearn.html)，用浏览器打开。无需注册，断网也能玩。手机上若只显示文件预览，请选择用浏览器打开。

| 选一课 | 请孩子教你 | 换个条件 |
| --- | --- | --- |
| [数学 · 积木盲搭](lessons/blocks.json) | 看图后藏起来，指挥你摆四块积木 | 挪动后排的一块，换个角度看 |
| [语文 · 幕布后面是谁](lessons/clues.json) | 说出哪条线索能认出演员 | 两顶帽子都一样了，改看谁手里的灯 |
| [英语 · 会换位的卡片](lessons/directions.json) | 说一句英语，让你移动圆形卡 | 让圆形原路返回，口令只改哪一个词？ |

两个人玩，可以打开「家长可以这样问」。一个人玩，点「我想自己练」，请玩偶当学生。第二天打开同一个文件，选择「直接试隔天题」。[打印或照着读的三张陪练单 →](docs/at-the-table.md)

## 我把费曼学习法放在了哪几步

| 学习过程 | 课堂里发生的事 | 写课时需要想清楚的事 |
| --- | --- | --- |
| 看懂一个问题 | 观察、尝试，答错了可以只看一步提示 | 哪个细节能帮孩子自己发现问题？ |
| 用自己的话教别人 | 答对后保持藏图，家长跟着做 | 听的人能做出什么动作？ |
| 找出讲漏的地方 | 家长展示另一种合理的摆法，孩子决定何时揭晓 | 省掉哪个词，别人就可能听岔？ |
| 换种说法再试 | 孩子补充、指给人看，换个起点再教一次 | 新题能不能用刚悟到的方法解决？ |

受[费曼学习法的四个步骤](https://www.k-state.edu/aac/success-tools/collection/Feynman_Technique.pdf)启发，我另外加了一轮可以留到隔天的变题。**「我讲好了」由孩子自己确认。** 离线示例不录音、不评判口语，也不计算掌握率。尝试次数、提示和自述只留在内存里，换课或关掉页面就清空。

## 第一次改课

需要 Node.js 22 或更新版本。无需安装依赖。

```sh
git clone https://github.com/leoliao19911017-stack/joylearn-teachback.git
cd joylearn-teachback
node --test
node scripts/build.mjs
node scripts/check-public.mjs
```

用浏览器打开 `dist/joylearn.html`。在 [lessons/clues.json](lessons/clues.json) 中，把第一轮的 `ask` 改成「我没听清帽子的形状，还能猜到是谁吗？」重新运行构建命令并刷新，答对后展开家长追问即可看见改动。

- **写新课**　[用两条丝带做一节新课](docs/authoring.md)，跟着例子填入问题、提示、讲解和追问。
- **换界面**　[教学引擎](src/engine.mjs)只负责状态与校验，[演示界面](demo/view.mjs)负责藏图和输入，[构建器](scripts/build.mjs)把它们装进单个文件。
- **换算法**　[命令行积木实验](examples/blocks-cli/README.md)从立体坐标计算三视图。网页中的教学题卡由作者逐轮编写，两者可以分别试验。

<details>
<summary><strong>把引擎接入已有项目，试一次从答题到讲解的状态切换</strong></summary>

在仓库根目录，以 Node.js ES 模块运行下面的片段。真实界面中的 `index` 来自孩子点选的选项。

```js
import { createSession } from './src/engine.mjs'
import { readFile } from 'node:fs/promises'

const lesson = JSON.parse(await readFile('lessons/blocks.json', 'utf8'))
const session = createSession(lesson)
session.dispatch({ type: 'start' })
const state = session.dispatch({ type: 'answer', index: 1 })
console.log(state.phase) // teach
console.log(lesson.rounds[state.index].ask)
```

</details>

<a id="custom"></a>

## 有哪句话，你总得讲上两三遍？

如果你在做课程、绘本或培训产品，可以挑出最难讲清的一页。我想和你一起试着把这一步做成能玩的样课。

| 起点 | 可以一起做 | 用什么验收 |
| --- | --- | --- |
| 一页原创教案 | 找出最容易听岔的地方，写分镜，做可玩的样课 | 让另一个人只听讲解，试着完成任务 |
| 一套已有内容 | 设计题型、提示、变式和编辑流程 | 加一课，重建，再走一轮错答和重试 |
| 一款已有产品 | 定制触屏交互、品牌界面、接入和离线交付 | 在目标设备上验证正常操作、断网重开和更新 |

**[用一个自编例子发起公开讨论](https://github.com/leoliao19911017-stack/joylearn-teachback/issues/new?template=custom.md)**　·　[去六爸趣学看产品](https://joylearn.liuba-ai.com/)

Issue 全网可见，请勿提交儿童信息、联系方式、真实学员记录、未公开教案和商业细节。定制范围、工期、权属和费用另行约定。

## 一起改好下一课

欢迎贡献一句更好的追问、一道原创变题或一个能重现问题的测试。请先读[贡献约定](CONTRIBUTING.md)和[安全说明](SECURITY.md)。

仓库内的代码、原创示例和图形采用 [MIT 许可证](LICENSE)。官网链接用于展示应用场景。六爸趣学的品牌、家庭角色、同步课程、教材、配音、账号数据和后台服务均不在本仓库的开源范围内。
