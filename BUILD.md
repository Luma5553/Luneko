# Сборка Luneko 2.1.4 для Windows x64

Для релиза использованы Rust 1.100.0 с хостом `x86_64-pc-windows-gnu` и MinGW-w64 из w64devkit. Установите Rust через rustup и добавьте каталог `bin` из w64devkit в PATH, чтобы были доступны gcc и windres. Для запуска нужен Microsoft Edge WebView2 Runtime.

Откройте PowerShell в корне исходников и выполните команды по очереди.

```powershell
rustup toolchain install 1.100.0-x86_64-pc-windows-gnu
cargo +1.100.0-x86_64-pc-windows-gnu test --locked --release
cargo +1.100.0-x86_64-pc-windows-gnu build --locked --release
.\target\release\luma.exe
```

При первой сборке Cargo загружает зависимости из Cargo.lock. Интерфейс из ui встраивается в exe. Оставьте WebView2Loader.dll рядом с luma.exe. Для запуска не нужны токены разработчика. Приложение использует те же локальные настройки, что установленный Luneko.

## Установщик

Установите NSIS 3 с командой makensis в PATH. Поместите загрузчик MicrosoftEdgeWebview2Setup.exe от Microsoft в каталог tools. Выполните в PowerShell из корня проекта после сборки.

```powershell
New-Item -ItemType Directory -Force dist\Luma
Copy-Item target\release\luma.exe,target\release\WebView2Loader.dll dist\Luma
Copy-Item USER.md dist\Luma\README.md
Compress-Archive -Path dist\Luma -DestinationPath dist\Luma-Windows-x64.zip -Force
makensis /INPUTCHARSET UTF8 "/DAPP=$PWD\dist\Luma" "/DTOOLS=$PWD\tools" "/DTARGET=$PWD\dist\Luneko-Setup-x64.exe" installer\Luma.nsi
```

Для автономной установки поместите MicrosoftEdgeWebView2RuntimeInstallerX64.exe в tools, добавьте /DOFFLINE перед именем скрипта и измените имя результата на Luneko-Setup-Offline-x64.exe. Компоненты Microsoft и сторонние библиотеки распространяются на условиях их собственных лицензий.

## Проверка загрузки

В папке с установщиком выполните `Get-FileHash .\Luneko-Setup-x64.exe -Algorithm SHA256` и сравните результат со строкой из [SHA256SUMS](SHA256SUMS) для этой версии. Регистр букв не важен. Эти суммы относятся к опубликованным файлам. Самостоятельная сборка может отличаться побайтно.

Логика проверки обновлений находится в [updates.rs](src/updates.rs) и [releases.ps1](src/releases.ps1). Встроенное обновление получает официальные сборки из Luma5553/Luneko.

## Проверки интерфейса

Для тестов нужны Node.js, Playwright и Microsoft Edge. В корне проекта выполните команды в PowerShell.

```powershell
npm install --no-save --package-lock=false playwright jsqr
node tests/player.cjs
node tests/library.cjs
node tests/tabs.cjs
node tests/rate.cjs
node tests/personal.cjs
node tests/wave-click.cjs
node tests/likes-batches.cjs
node tests/looks.cjs
node tests/stream.cjs
node tests/obs-design.cjs
node tests/likes-87.cjs
node tests/tools.cjs
node tests/home-layout.cjs
node tests/phone.cjs
node tests/continue.cjs
```

Тесты запускают Edge в фоновом режиме и проверяют интерфейс на локальных данных. Сетевые запросы к SoundCloud в тестах отключены.
