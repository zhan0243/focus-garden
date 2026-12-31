# 专注花园：给 Claude 的须知

- 接着干活前，先读 `NOTES.md`，里面有做过的决定和原因。
- 改存档格式时，要让旧存档还能打开，因为记录只存在用户的浏览器里，丢了找不回来。
- 没有 Simon 的指令的时候，不要改 `js/rules.js` 里的次数，因为这样可能会导致用户数据丢失，或者用户放弃很多次以后依然没有清空。
- 改完规则后，运行 `node --test tests/rules.test.js`。

涉及下面这些事时，先读对应的文件：

- 给谁用、该不该加某个功能：`docs/PRODUCT.md`
- 画面、声音、她说的话：`docs/DESIGN.md`
- 存档、密钥、审查 PR：`docs/SECURITY.md`
