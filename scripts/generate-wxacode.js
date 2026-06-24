/**
 * 小程序码生成脚本
 *
 * 用途：调用微信小程序码生成接口（wxacode.getUnlimited），生成小程序码图片。
 *
 * 使用前需设置环境变量：
 *   export WX_APPID=你的小程序AppID
 *   export WX_APPSECRET=你的小程序AppSecret
 *
 * 运行方式：
 *   node scripts/generate-wxacode.js
 *
 * 命令行参数（均可选）：
 *   --scene   自定义 scene 参数，默认 "source=qrcode"
 *   --page    自定义页面路径，默认 "pages/index/index"
 *   --width   自定义图片宽度，默认 430
 *   --output  自定义输出路径，默认 "dist/wxacode.png"
 *
 * 示例：
 *   node scripts/generate-wxacode.js --scene "source=poster" --width 800 --output dist/poster-code.png
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

// ─── 解析命令行参数 ───────────────────────────────────────────────
function parseArgs() {
  const args = process.argv.slice(2);
  const params = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i];
    const value = args[i + 1];
    if (key && key.startsWith('--') && value !== undefined) {
      params[key.slice(2)] = value;
    }
  }
  return params;
}

// ─── 封装 HTTPS 请求 ─────────────────────────────────────────────
function request(url, options = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const buffer = Buffer.concat(chunks);
        resolve({ statusCode: res.statusCode, body: buffer });
      });
    });
    req.on('error', (err) => reject(err));
    req.end();
  });
}

// ─── 获取 access_token ───────────────────────────────────────────
async function getAccessToken(appId, appSecret) {
  const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${appId}&secret=${appSecret}`;

  let res;
  try {
    res = await request(url);
  } catch (err) {
    console.error(`❌ 网络错误：无法连接微信服务器获取 access_token\n   ${err.message}`);
    process.exit(1);
  }

  let data;
  try {
    data = JSON.parse(res.body.toString('utf-8'));
  } catch {
    console.error(`❌ 解析 access_token 响应失败，原始响应：\n   ${res.body.toString('utf-8')}`);
    process.exit(1);
  }

  if (data.errcode) {
    console.error(`❌ 获取 access_token 失败`);
    console.error(`   错误码：${data.errcode}`);
    console.error(`   错误信息：${data.errmsg}`);
    if (data.errcode === 40013) {
      console.error('   💡 提示：AppID 无效，请检查 WX_APPID 环境变量');
    } else if (data.errcode === 40125) {
      console.error('   💡 提示：AppSecret 无效，请检查 WX_APPSECRET 环境变量');
    }
    process.exit(1);
  }

  if (!data.access_token) {
    console.error('❌ 获取 access_token 失败：响应中未包含 access_token 字段');
    process.exit(1);
  }

  console.log(`✅ 获取 access_token 成功（有效期 ${data.expires_in} 秒）`);
  return data.access_token;
}

// ─── 生成小程序码 ─────────────────────────────────────────────────
async function getWxacode(accessToken, scene, page, width) {
  const url = `https://api.weixin.qq.com/wxa/getwxacodeunlimit?access_token=${accessToken}`;

  const postData = JSON.stringify({ scene, page, width });

  let res;
  try {
    res = await request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
    });
  } catch (err) {
    console.error(`❌ 网络错误：无法连接微信服务器生成小程序码\n   ${err.message}`);
    process.exit(1);
  }

  // 先检查是否为 JSON 错误响应
  const bodyStr = res.body.toString('utf-8');
  try {
    const jsonData = JSON.parse(bodyStr);
    if (jsonData.errcode) {
      console.error('❌ 生成小程序码失败');
      console.error(`   错误码：${jsonData.errcode}`);
      console.error(`   错误信息：${jsonData.errmsg}`);
      if (jsonData.errcode === 41030) {
        console.error('   💡 提示：page 参数无效，请确保页面已在小程序中注册');
      }
      process.exit(1);
    }
  } catch {
    // 不是 JSON，说明是二进制图片数据，正常继续
  }

  // 检查 Content-Type 确认返回的是图片
  const contentType = res.statusCode;
  if (res.statusCode !== 200) {
    console.error(`❌ HTTP 请求失败，状态码：${res.statusCode}`);
    console.error(`   响应内容：${bodyStr}`);
    process.exit(1);
  }

  return res.body;
}

// ─── 主流程 ──────────────────────────────────────────────────────
async function main() {
  const args = parseArgs();

  // 读取环境变量
  const appId = process.env.WX_APPID;
  const appSecret = process.env.WX_APPSECRET;

  if (!appId) {
    console.error('❌ 缺少环境变量 WX_APPID');
    console.error('   请先设置：export WX_APPID=你的小程序AppID');
    process.exit(1);
  }

  if (!appSecret) {
    console.error('❌ 缺少环境变量 WX_APPSECRET');
    console.error('   请先设置：export WX_APPSECRET=你的小程序AppSecret');
    process.exit(1);
  }

  // 参数（带默认值）
  const scene = args.scene || 'source=qrcode';
  const page = args.page || 'pages/index/index';
  const width = parseInt(args.width, 10) || 430;
  const outputPath = args.output || path.join(__dirname, '..', 'dist', 'wxacode.png');

  console.log('📋 生成参数：');
  console.log(`   scene:  ${scene}`);
  console.log(`   page:   ${page}`);
  console.log(`   width:  ${width}`);
  console.log(`   output: ${outputPath}`);
  console.log('');

  // 1. 获取 access_token
  console.log('⏳ 正在获取 access_token...');
  const accessToken = await getAccessToken(appId, appSecret);

  // 2. 生成小程序码
  console.log('⏳ 正在生成小程序码...');
  const imageBuffer = await getWxacode(accessToken, scene, page, width);

  // 3. 保存图片
  const absoluteOutput = path.resolve(outputPath);
  const outputDir = path.dirname(absoluteOutput);

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
    console.log(`📁 已创建目录：${outputDir}`);
  }

  fs.writeFileSync(absoluteOutput, imageBuffer);
  console.log('');
  console.log(`✅ 小程序码已保存至：${absoluteOutput}`);
  console.log(`   文件大小：${(imageBuffer.length / 1024).toFixed(1)} KB`);
}

main().catch((err) => {
  console.error(`❌ 未知错误：${err.message}`);
  process.exit(1);
});
