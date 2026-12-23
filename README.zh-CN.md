# OpenSAO

**Open Studio for Agent Ops**：用 AI 编程 Agent 开发游戏的通用 harness，不绑定任何一家 Agent。

[English](README.md)

> **当前状态：0.0.1，早期预览。** 下面三条命令现在就能用；「路线图」里的内容还没有实现。

编程 Agent 会写游戏代码，但常常编译通过就停下，没有运行场景、没有在引擎里检查资产、也没有看画面。OpenSAO 给任何 Agent 提供同一套项目结构和可复用技能，并规定：跑过才算完成。

## 安装

```bash
npm install -g opensao    # Node.js 18 及以上
pip install opensao       # 或 Python 3.9 及以上
```

两个包提供同一个 `opensao` 命令，没有运行时依赖，装一个即可。

如果要用的包还没发布，可以用 Node.js 和 Git 直接运行最新源码：

```bash
npx github:opensao/opensao doctor
```

## 使用

```bash
opensao doctor                       # 检查本机有哪些引擎、资产工具和 Agent
opensao init my-game --engine unity  # 添加项目结构，不会覆盖已有文件
opensao check my-game                # 校验 opensao.json 和所有 SKILL.md
```

工具装在自定义目录、`doctor` 没找到时，可以指定路径，例如 `OPENSAO_BLENDER=/opt/blender/blender`。

命令只在本机运行，不联网，也不收集数据。

## 路线图

- **游戏资产与场景技能：** 2D/3D 资产生成、绑定、材质、关卡搭建
- **验证运行：** 用无界面的 Blender 和引擎做检查，保存日志和截图作为证据
- **引擎适配：** 先做 Unity，再做 Godot、Unreal 和 Web
- **技能状态：** 每个技能写明在哪个引擎版本上测过、是否通过

## 许可证

[Apache-2.0](LICENSE)

OpenSAO 是独立的开源项目，与任何游戏、动画或影视 IP、引擎厂商和 AI 公司均无隶属或授权关系。文中产品名称归各自所有者所有。
