const ci = require('miniprogram-ci');
const path = require('path');

const projectPath = path.resolve(__dirname, '../dist');
const privateKeyPath = '/Users/william/Downloads/private.wxe9869cc5e01c06ee.key';

(async () => {
  const project = new ci.Project({
    appid: 'wxe9869cc5e01c06ee',
    type: 'miniProgram',
    projectPath,
    privateKeyPath,
    ignores: ['node_modules/**/*'],
  });

  const uploadResult = await ci.upload({
    project,
    version: '1.0.3',
    desc: '修复分享功能，优化体验',
    setting: {
      es6: false,
      minify: true,
      minifyWXSS: true,
      minifyWXML: true,
    },
    onProgressUpdate: console.log,
  });

  console.log('上传成功:', uploadResult);
})();
