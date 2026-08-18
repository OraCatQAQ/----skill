# Immersive Fiction Skills

一个兼容开放 Agent Skills 生态、可通过 npx 分发的 Codex Skill 仓库，包含三个职责分离的 Skill：

- **write-immersive-fiction**：沉浸式中文小说创作与续写。
- **audit-fiction-continuity**：人设、时间线、空间、视角、关系和伏笔审计。
- **revise-fiction-prose**：在不改变剧情事实的前提下精修中文小说语言。

## 环境要求

- Node.js 18.17 或更高版本
- Codex Skill 目录默认位于 CODEX_HOME/skills；未设置 CODEX_HOME 时使用用户目录下的 .codex/skills

安装器没有第三方运行时依赖。

## 推荐：使用标准 skills CLI

标准 [skills CLI](https://github.com/vercel-labs/skills) 能直接发现本仓库的三个 Skill。

从本地仓库安装到当前项目的 Codex：

~~~bash
npx --yes skills add . --skill '*' --agent codex --copy --yes
~~~

安装到全局 Codex Skill 目录：

~~~bash
npx --yes skills add . --skill '*' --agent codex --global --copy --yes
~~~

仓库推送到 GitHub 后，将 OWNER/REPO 替换为真实仓库：

~~~bash
npx --yes skills add OWNER/REPO --skill '*' --agent codex --global --yes
~~~

更新从该远程仓库安装的三个 Skill：

~~~bash
npx --yes skills update audit-fiction-continuity revise-fiction-prose write-immersive-fiction --global --yes
~~~

标准 CLI 的 update 面向 GitHub 等已记录的远程来源。本地路径安装需要重新执行 add，或使用下面仓库自带的更新器。

## 仓库自带的无依赖更新器

在本仓库根目录安装全部 Skill：

~~~bash
npx --yes . install
~~~

从当前仓库内容覆盖更新已安装的 Skill：

~~~bash
npx --yes . update
~~~

查看状态：

~~~bash
npx --yes . list
~~~

安装或更新单个 Skill：

~~~bash
npx --yes . install write-immersive-fiction
npx --yes . update write-immersive-fiction
~~~

卸载本仓库管理的 Skill：

~~~bash
npx --yes . uninstall
~~~

使用自定义目标目录进行测试或隔离安装：

~~~bash
npx --yes . install --dest /absolute/path/to/skills
~~~

## 直接把 GitHub 仓库作为 npx 包

仓库推送到 GitHub 后，也可以不经过标准 skills CLI，直接运行本仓库的安装器：

~~~bash
npx --yes github:OWNER/REPO#main install
npx --yes github:OWNER/REPO#main update
~~~

发布版本标签后也可以固定版本：

~~~bash
npx --yes github:OWNER/REPO#v0.1.0 install
~~~

## 从 npm Registry 运行安装器

当包名可用并完成 npm 发布后：

~~~bash
npx --yes immersive-fiction-skills@latest install
npx --yes immersive-fiction-skills@latest update
~~~

发布新版本前先递增 package.json 版本：

~~~bash
npm version patch --no-git-tag-version
npm run check
npm publish
~~~

当前仓库尚未配置 Git remote，也尚未发布到 npm Registry；本地 npx 方式可直接使用。

## 仓库结构

~~~text
.
├── bin/                         # npx 安装与更新 CLI
├── scripts/                     # 仓库级结构校验
├── skills/                      # 可独立安装的 Skill
│   ├── write-immersive-fiction/
│   ├── audit-fiction-continuity/
│   └── revise-fiction-prose/
├── test/                        # 安装、更新、卸载测试
├── package.json
└── README.md
~~~

## 开发校验

~~~bash
npm run check
npm run pack:dry
~~~

更新命令只覆盖此包清单中已登记的 Skill。替换过程先暂存新版本并备份旧目录；全部成功后才清理备份。
