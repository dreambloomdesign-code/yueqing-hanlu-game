@echo off
chcp 65001 >nul
echo 正在启动《触摸时间：寒露·纸纹秋信》本地交互剧场服务 (http://127.0.0.1:8765)...
start "" "http://127.0.0.1:8765/index.html"
py -m http.server 8765
pause
