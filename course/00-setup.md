# 第 0 块：准备环境

这一块没有帖子原文，学的是后面都要用到的底子。

**学完的标志：** GitHub 上有你的 `focus-garden` 仓库，并且你亲手合并了一个 PR。

## 先认识六个词

把写代码想成写论文：

| 词 | 含义 |
|---|---|
| Git | 装在你电脑上的"版本记录员" |
| GitHub | 存放仓库的网站，也是大家讨论和审查改动的地方 |
| 仓库（repo） | 一个项目文件夹，加上它的全部修改历史 |
| 提交（commit） | 存一个版本，并写一句话说明改了什么 |
| 分支（branch） | 复制一份草稿来改，不影响正稿。正稿叫 `main` |
| PR（pull request） | 申请"把我的草稿并入正稿"，检查和审查都在这一步进行 |

三篇帖子里的 CI、代码审查、自动修复，全都围绕 PR 展开，所以这个词最重要。

## 第 1 步：藏好你的邮箱

1. 登录 GitHub，打开 https://github.com/settings/emails ，勾选 **Keep my email addresses private**。
2. 同一页面会显示一个以 `@users.noreply.github.com` 结尾的地址，复制下来，第 3 步要用。

为什么：每次提交都会带上邮箱，公开仓库里谁都能看到。用这个替身地址，就不会暴露你的真实邮箱。

## 第 2 步：安装并登录 gh

`gh` 是 GitHub 的命令行工具，有了它，你和 Claude 都能直接操作 PR。

```powershell
winget install --id GitHub.cli -e
```

让当前终端找到刚装好的程序（以后新开的终端不需要这一步，但 Claude 桌面应用要完全退出再打开一次）：

```powershell
$env:Path += ";C:\Program Files\GitHub CLI"
```

登录：

```powershell
gh auth login --hostname github.com --git-protocol https --web
```

问是否用 GitHub 凭据登录 Git 时选 `Y`。它会显示一个 8 位验证码，按回车后在浏览器里输入。密码和验证码只在 GitHub 页面里填，不要发给 Claude。

检查：

```powershell
gh auth status
```

看到 `Logged in to github.com` 就成功了。

## 第 3 步：建立本地仓库

以下命令都在 `D:\focus-garden` 里运行。

```powershell
git init -b main
```

把下面的地址换成第 1 步复制的替身地址：

```powershell
git config user.email "你的替身地址@users.noreply.github.com"
```

```powershell
git add .
```

出现几行 `LF will be replaced by CRLF` 是正常的，说的是 Windows 和 Linux 换行符不同，不用管。

```powershell
git commit -m "Start the Focus Garden course"
```

## 第 4 步：放到 GitHub 上

```powershell
gh repo create focus-garden --public --source=. --remote=origin --push
```

```powershell
gh repo view --web
```

浏览器里能看到 README，就成功了。

## 第 5 步：第一个 PR

1. 开一个草稿分支：

```powershell
git switch -c my-first-pr
```

2. 打开 `README.md`，把"我的目标"下面那行改成你自己的话，保存。
3. 看看改了什么：

```powershell
git diff
```

4. 提交、推送、开 PR：

```powershell
git commit -am "Add my learning goal"
```

```powershell
git push -u origin my-first-pr
```

```powershell
gh pr create --fill
```

```powershell
gh pr view --web
```

5. 在网页上点 **Files changed** 看改动，再回到 **Conversation** 点 **Merge pull request**。
6. 回到正稿，把合并后的内容拿回来：

```powershell
git switch main
```

```powershell
git pull
```

## 自测

- 提交和推送有什么区别？
- 为什么不直接改 `main`，而要多走一步 PR？
- 仓库是公开的，哪两样东西绝不能提交？

## 后面才需要的工具

| 工具 | 用在 | 什么时候装 |
|---|---|---|
| Java | TLA+ 模型检查 | 第 5 块 |
| WSL2 | 沙箱 | 第 4 块，可选 |
