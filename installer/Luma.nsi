Unicode true
RequestExecutionLevel user
ManifestDPIAware true
ManifestSupportedOS all
CRCCheck force
SetCompressor lzma
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!define VERSION "2.1.2"
!define EDGEKEY "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
!ifdef QA
!define KEY "Software\LumaSetupSmoke_18_Test"
!define ROOT "$EXEDIR\Installed2"
!define MENU "${TOOLS}\TestStart.lnk"
!define DESK "${TOOLS}\TestDesktop.lnk"
!else
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\LumaPlayer"
!define ROOT "$LOCALAPPDATA\Programs\Luma"
!define MENU "$SMPROGRAMS\Luneko.lnk"
!define DESK "$DESKTOP\Luneko.lnk"
!endif
!ifdef OFFLINE
!define RUNTIME "MicrosoftEdgeWebView2RuntimeInstallerX64.exe"
!define INFO "Все компоненты уже в комплекте. Интернет для установки не нужен."
!else
!define RUNTIME "MicrosoftEdgeWebview2Setup.exe"
!define INFO "Если WebView2 отсутствует, для его загрузки потребуется интернет."
!endif
Name "Luneko"
Caption "Luneko 2.1 · Установка"
OutFile "${TARGET}"
InstallDir "${ROOT}"
VIProductVersion "2.1.2.0"
VIAddVersionKey "ProductName" "Luneko"
VIAddVersionKey "FileDescription" "Установка Luneko для Windows x64"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Luneko"
!define MUI_ICON "..\luma.ico"
!define MUI_UNICON "..\luma.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "lumi.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "lumi.bmp"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Установка Luneko 2.1"
!define MUI_WELCOMEPAGE_TEXT "Музыкальный плеер для Windows x64.$\r$\n$\r$\nУстановка для текущего пользователя. Если Luneko открыта, выберите «Выйти» в меню значка в трее.$\r$\n$\r$\nМастер проверит Microsoft Edge WebView2 Runtime и установит его при необходимости. ${INFO}$\r$\n$\r$\nНастройки, лайки и плейлисты сохранятся."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Luma.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Запустить Luneko"
!define MUI_FINISHPAGE_TITLE "Luneko установлена"
!define MUI_FINISHPAGE_TEXT "Открыть плеер можно из меню «Пуск». Крестик прячет окно в трей. Для полного выхода нажмите правой кнопкой на значок Luneko и выберите «Выйти»."
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Russian"
Function .onInit
  StrCpy $INSTDIR "${ROOT}"
  ${IfNot} ${IsNativeAMD64}
    MessageBox MB_ICONSTOP "Нужна Windows 10 или 11 для процессоров x64." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
  ${IfNot} ${AtLeastBuild} 10240
    MessageBox MB_ICONSTOP "Нужна Windows 10 или более новая версия." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
FunctionEnd
Function DetectRuntime
  SetRegView 32
  ReadRegStr $0 HKLM "${EDGEKEY}" "pv"
  StrCmp $0 "" user
  StrCmp $0 "0.0.0.0" user done
user:
  ReadRegStr $0 HKCU "${EDGEKEY}" "pv"
  StrCmp $0 "0.0.0.0" 0 done
  StrCpy $0 ""
done:
  SetRegView 64
  ClearErrors
FunctionEnd
Section "Microsoft Edge WebView2 · проверка" secRuntime
  SectionIn RO
  Call DetectRuntime
  StrCmp $0 "" 0 ready
  DetailPrint "Установка Microsoft Edge WebView2 Runtime…"
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  SetCompress off
  File "/oname=WebView2Setup.exe" "${TOOLS}\${RUNTIME}"
  SetCompress auto
  ExecWait '"$PLUGINSDIR\WebView2Setup.exe" /silent /install' $1
  Call DetectRuntime
  StrCmp $0 "" 0 ready
  MessageBox MB_ICONSTOP "WebView2 не установлен. Код Microsoft $1. Перезагрузите компьютер или запустите автономный установщик Luneko. Установка прервана." /SD IDOK
  SetErrorLevel 2
  Abort
ready:
  DetailPrint "WebView2 $0"
SectionEnd
Section "Luneko 2.1 · плеер и библиотеки" player
  SectionIn RO
  SetShellVarContext current
  SetRegView 64
  SetOutPath "$INSTDIR"
  SetOverwrite on
  AllowSkipFiles off
  File "${APP}\Luma.exe"
  File "${APP}\WebView2Loader.dll"
  File "${APP}\README.md"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
!ifndef QA
  ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
  ${If} $0 == "$INSTDIR"
    IfFileExists "$SMPROGRAMS\Luma.lnk" 0 +2
    Rename "$SMPROGRAMS\Luma.lnk" "${MENU}"
    IfFileExists "$DESKTOP\Luma.lnk" 0 +2
    Rename "$DESKTOP\Luma.lnk" "${DESK}"
  ${EndIf}
!endif
  CreateShortcut "${MENU}" "$INSTDIR\Luma.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Luneko"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Luma.exe"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" 6700
SectionEnd
Section "Ярлык на рабочем столе" link
  CreateShortcut "${DESK}" "$INSTDIR\Luma.exe"
SectionEnd
!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
!insertmacro MUI_DESCRIPTION_TEXT ${secRuntime} "Среда Microsoft для интерфейса Luneko. Уже установленная версия сохраняется."
!insertmacro MUI_DESCRIPTION_TEXT ${player} "Файлы плеера, WebView2Loader.dll и ярлык в меню «Пуск»."
!insertmacro MUI_DESCRIPTION_TEXT ${link} "Быстрый запуск Luneko с рабочего стола."
!insertmacro MUI_FUNCTION_DESCRIPTION_END
Section "Uninstall"
  SetRegView 64
  SetShellVarContext current
  ClearErrors
  Delete "$INSTDIR\Luma.exe"
  IfErrors 0 +4
  MessageBox MB_ICONSTOP "Закройте Luneko через трей и повторите удаление." /SD IDOK
  SetErrorLevel 3
  Abort
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\README.md"
  Delete "${MENU}"
  Delete "${DESK}"
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Luma"
  StrCmp $0 '"$INSTDIR\Luma.exe" --island' 0 +2
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Luma"
  DeleteRegKey HKCU "${KEY}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
