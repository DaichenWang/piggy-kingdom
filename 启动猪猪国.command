#!/bin/zsh
cd "${0:A:h}" || exit 1
if command -v node >/dev/null; then
  exec node local.cjs --open
elif [[ -x /Applications/ChatGPT.app/Contents/Resources/node ]]; then
  exec /Applications/ChatGPT.app/Contents/Resources/node local.cjs --open
else
  echo "需要安装 Node.js 才能运行本地服务器。"
  exit 1
fi
