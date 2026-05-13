# 英语训练聊天助手 PWA

React + Vite + Tailwind CSS + PWA 项目骨架，包含手机端聊天界面、底部输入框、快捷训练按钮和 localStorage 聊天记录持久化。

## 功能

- 手机端优先的聊天界面
- 底部输入框和发送按钮
- 快捷按钮：单词测试、翻译训练、写作训练、听力复盘、阅读分析、长难句、我的薄弱项
- 单词测试：英译中、中译英、选择题，答错自动记录到 `localStorage.wrongWords`
- 翻译训练：随机中文句子、关键词覆盖反馈、输入“不会”显示拆解和参考译文
- 写作训练：句子仿写、段落补全、作文模板
- 听力复盘：记录错题数、错因、建议，并支持粘贴听力原文做简单拆解
- 阅读分析：记录错题数、错因，并根据错因给建议
- 长难句：随机出句子，用户找主干，系统讲解结构
- 我的薄弱项：统计 `wrongWords`、`mistakeStats` 和漏掉关键词，给出明天复习建议
- 使用 localStorage 保存聊天记录
- 刷新页面后聊天记录仍保留
- 支持 PWA 安装和离线缓存基础资源

## 运行步骤

```bash
npm install
npm run dev
```

浏览器打开终端输出的地址，通常是：

```bash
http://localhost:5173
```

## 构建与预览

```bash
npm run build
npm run preview
```

PWA 安装能力通常在 `npm run preview` 或部署到 HTTPS 后体验最稳定。
