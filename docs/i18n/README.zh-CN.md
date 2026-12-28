# Morphly

[English](../../README.md) · 简体中文

粘贴任意文本（Markdown，或 ChatGPT、Claude、Gemini 的回答），即可转换为真正的 Word、Excel 或 PowerPoint 文件，也可以导出手写风格笔记的 PDF。无需账号。

网站：[morphlyy.vercel.app](https://morphlyy.vercel.app)

这是简要译本，完整说明请看[英文 README](../../README.md)。

## 功能

- 导出 `.docx`、`.xlsx`、`.pptx` 文件，标题、列表和表格保留原生格式。
- 手写笔记（仅限英文文本）：十八种字迹、五种墨水颜色、多种纸张和字号，还可以做成手机拍照的效果。可以把选中的单词加粗、倾斜、换色、加下划线、高亮或放大，也支持 Ctrl+B、Ctrl+I 和 Ctrl+U。
- 你自己的笔迹：打印一张字表，手写填好后拍照，Morphly 就用你的字来写笔记。也可以上传字体文件。两者都只保存在浏览器里。
- 笔记在浏览器内绘制。PDF 的每一页都是图片，因此无法选择或搜索其中的文字。
- 每种格式都有独立的设置项。

## 运行方法

```bash
git clone https://github.com/Abudora-0/Morphly.git
cd Morphly
npm install
npm run dev
```

然后打开 [localhost:3000](http://localhost:3000)。

Smart Format 是可选功能，使用你本机运行的 Ollama 模型整理杂乱的文本。

## 许可证

© 2026 Muhammad Abdullah。保留所有权利。你可以阅读代码并供个人使用运行。发布或出售需要书面许可。见 [LICENSE](../../LICENSE)。
