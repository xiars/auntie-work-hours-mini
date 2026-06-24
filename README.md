# 阿姨工时计算器

![小程序头像](assets/icon_144.png)

一款简洁的个人工时记录工具，支持多段时间录入、自动计算有效工作天数、识别法定节假日并调整倍率，还能预估未来发薪计划，方便个人随时掌握自己的工时情况。

## 功能特点

- 多段到岗离岗时间录入，累计计算有效工作时间
- 26 天结算周期自动计算，清晰展示已完成周期与当前周期天数
- 国家法定节假日智能识别（到岗按 2 倍、离岗按 1 倍计算）
- 工资发放状态预估与未来 12 个月发薪日规划
- 暂未离岗模式，方便在岗中实时查看工时

## 技术栈

- **框架**: [Taro](https://taro.jd.com) 3.6.40
- **UI**: React 18 + TypeScript
- **样式**: Sass (SCSS)
- **构建**: Webpack 5

## 项目结构

```
├── assets/                  # 静态资源（头像等）
│   ├── icon.png             # 小程序头像 1024x1024
│   └── icon_144.png         # 小程序头像 144x144
├── src/
│   ├── app.config.ts        # 小程序全局配置
│   ├── app.scss             # 全局样式（渐变背景）
│   ├── app.ts               # 应用入口
│   ├── pages/
│   │   └── index/
│   │       ├── index.tsx    # 主页面（UI + 交互逻辑）
│   │       └── index.scss  # 页面样式
│   ├── types/
│   │   └── index.ts         # TypeScript 类型定义
│   └── utils/
│       ├── calculator.ts    # 核心工时计算引擎
│       ├── formatter.ts     # 格式化工具函数与常量
│       └── holidays.ts      # 法定节假日数据（2025—2026）
├── tests/
│   └── verify.js            # 核心计算逻辑自动化验证脚本
├── dist/                    # 编译输出（微信小程序）
├── project.config.json      # 微信开发者工具项目配置
├── tsconfig.json            # TypeScript 配置
└── package.json             # 依赖管理
```

## 开发与构建

```bash
# 安装依赖
npm install

# 开发模式（热更新）
npm run dev:weapp

# 生产构建
npm run build:weapp

# 运行核心计算验证测试
node tests/verify.js
```

构建完成后，使用微信开发者工具打开项目根目录，即可在模拟器中预览和调试。

## 小程序信息

| 项目 | 值 |
|------|-----|
| 名称 | 阿姨工时计算器 |
| AppID | `wxe9869cc5e01c06ee` |
| 基础库版本 | 3.4.10 |
| 头像 | `assets/icon.png` (1024x1024) / `assets/icon_144.png` (144x144) |

## 业务规则

- 每 **26 天**为一个结算周期
- **到岗日**（首日 + 中间日）：普通日计 1 倍，法定节假日计 2 倍
- **离岗日**（最后一天）：普通日不计入，法定节假日计 1 倍
- **同日到岗又离岗**：按到岗日处理（计全天）
- 累计有效工作时间不满 26 天，工资发放状态为 Pending

## 小程序码生成

有两种方式可以获取小程序码：

### 方案一：手动下载

登录 [mp.weixin.qq.com](https://mp.weixin.qq.com) 后台，进入「设置 → 基本设置」，在「小程序码」一栏可直接下载官方生成的小程序码图片。

### 方案二：使用脚本自动生成

项目提供了 `scripts/generate-wxacode.js` 脚本，通过微信官方接口自动生成小程序码。

**1. 设置环境变量**

```bash
export WX_APPID=wxe9869cc5e01c06ee
export WX_APPSECRET=你的AppSecret
```

> 也可以参考 `.env.example` 文件。

**2. 运行脚本**

```bash
node scripts/generate-wxacode.js
```

默认会将小程序码保存至 `dist/wxacode.png`。

**3. 命令行参数**

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--scene` | scene 参数 | `source=qrcode` |
| `--page` | 页面路径 | `pages/index/index` |
| `--width` | 图片宽度（px） | `430` |
| `--output` | 输出文件路径 | `dist/wxacode.png` |

**示例：**

```bash
node scripts/generate-wxacode.js --scene "source=poster" --width 800 --output dist/poster-code.png
```

> ⚠️ 注意：脚本只使用 Node.js 内置模块，无需安装任何额外依赖。
