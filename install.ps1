#Requires -Version 5.1
<#
  LyricLume 安装脚本
  用法：右键「使用 PowerShell 运行」，或在 PowerShell 里执行 install.ps1
#>
param(
  [switch]$NoProxyStart,
  [switch]$AllowSpotifyUpdates
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$RepoDir    = Split-Path -Parent $MyInvocation.MyCommand.Path
$InstallDir = Join-Path $env:LOCALAPPDATA 'LyricLume'
$SpData     = Join-Path $env:APPDATA 'spicetify'
$ExtDir     = Join-Path $SpData 'Extensions'
$Ini        = Join-Path $SpData 'config-xpui.ini'
$ExtName    = 'lyriclume.js'

function Step($n, $m) { Write-Host "`n[$n] $m" -ForegroundColor White }
function Ok($m)       { Write-Host "    OK  $m" -ForegroundColor Green }
function Warn($m)     { Write-Host "    !   $m" -ForegroundColor Yellow }

Write-Host "`n  LyricLume 安装程序  " -ForegroundColor Black -BackgroundColor DarkGreen
Write-Host "  Spotify 逐字染色歌词 + 8 国语言实时翻译`n" -ForegroundColor DarkGray

# ---------- 1. Node.js ----------
Step 1 '检查 Node.js'
$node = $null
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCmd) {
  $node = $nodeCmd.Source
} else {
  $nodeCandidates = @(
    $(if ($env:ProgramFiles) { Join-Path $env:ProgramFiles 'nodejs\node.exe' }),
    $(if (${env:ProgramFiles(x86)}) { Join-Path ${env:ProgramFiles(x86)} 'nodejs\node.exe' }),
    $(if ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe' }),
    $(if ($env:USERPROFILE) { Join-Path $env:USERPROFILE 'scoop\apps\nodejs-lts\current\node.exe' }),
    $(if ($env:USERPROFILE) { Join-Path $env:USERPROFILE 'scoop\apps\nodejs\current\node.exe' })
  )
  foreach ($cand in $nodeCandidates) {
    if ($cand -and (Test-Path $cand)) { $node = $cand; break }
  }
}
if (-not $node) {
  throw "没有找到 Node.js。请先安装 LTS 版：https://nodejs.org/（或在终端运行 winget install OpenJS.NodeJS.LTS），装完重开 PowerShell 再运行本脚本。"
}
Ok "Node.js $(& $node -v)  ($node)"

# ---------- 2. Spotify ----------
Step 2 '检查 Spotify'
$spotify = Join-Path $env:APPDATA 'Spotify\Spotify.exe'
if (-not (Test-Path $spotify)) {
  $store = Get-ChildItem "$env:ProgramFiles\WindowsApps" -Filter 'SpotifyAB*' -ErrorAction SilentlyContinue
  if ($store) {
    throw "检测到你装的是微软商店版 Spotify。Spicetify 不支持商店版，请卸载后从 https://www.spotify.com/download/windows/ 安装官网版。"
  }
  throw "没有找到 Spotify（预期位置：$spotify）"
}
Ok "Spotify：$spotify"

# ---------- 3. Spicetify ----------
Step 3 '检查 Spicetify'
$sp = (Get-Command spicetify -ErrorAction SilentlyContinue).Source
if (-not $sp) {
  $cand = Join-Path $env:LOCALAPPDATA 'Spicetify\spicetify.exe'
  if (Test-Path $cand) { $sp = $cand }
}
if (-not $sp) {
  Warn '没装 Spicetify，正在自动安装（需要联网，可能要几分钟）…'
  & powershell -NoProfile -ExecutionPolicy Bypass -Command "iwr -useb https://raw.githubusercontent.com/spicetify/cli/main/install.ps1 | iex"
  $cand = Join-Path $env:LOCALAPPDATA 'Spicetify\spicetify.exe'
  if (Test-Path $cand) { $sp = $cand }
  if (-not $sp) { throw "Spicetify 自动安装失败，请手动安装：https://spicetify.app/docs/getting-started" }
}
Ok "Spicetify：$sp"

# ---------- 4. 复制文件 ----------
Step 4 '安装程序文件'
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $InstallDir 'server') | Out-Null
Copy-Item (Join-Path $RepoDir 'server\*.mjs') (Join-Path $InstallDir 'server') -Force
Ok "程序文件 → $InstallDir"

# ---------- 5. 安装扩展 ----------
Step 5 '安装 Spotify 扩展'
New-Item -ItemType Directory -Force -Path $ExtDir | Out-Null
Copy-Item (Join-Path $RepoDir 'extension\lyriclume.js') (Join-Path $ExtDir $ExtName) -Force
Ok "扩展 → $Env:APPDATA\spicetify\Extensions\$ExtName"

# ---------- 6. 注册到 Spicetify 配置 ----------
Step 6 '注册扩展'
if (-not (Test-Path $Ini)) {
  Warn '没有找到 config-xpui.ini，先执行一次 spicetify backup apply'
  & $sp backup apply | Out-Null
}
$lines = [System.IO.File]::ReadAllLines($Ini)
$idx = -1
for ($i = 0; $i -lt $lines.Count; $i++) {
  if ($lines[$i] -match '^\s*extensions\s*=') { $idx = $i; break }
}
if ($idx -lt 0) { throw "配置文件里没有 extensions 这一行，Spicetify 可能没初始化好。先运行 spicetify backup apply 再试。" }

$cur = ($lines[$idx] -split '=', 2)[1].Trim()
$list = @()
if ($cur) { $list = @($cur -split '\|' | Where-Object { $_ -and $_ -ne $ExtName }) }
$list += $ExtName
$lines[$idx] = 'extensions            = ' + ($list -join '|')
[System.IO.File]::WriteAllLines($Ini, $lines, (New-Object System.Text.UTF8Encoding($false)))
Ok "已注册：$($list -join ', ')"

# ---------- 7. 生成开机自启 + 自动自愈守护脚本 ----------
Step 7 '配置自动自愈守护与开机自启'
# 停掉旧版守护脚本与旧代理进程，确保重新写入与重启生效
$oldWatchers = Get-CimInstance Win32_Process -Filter "Name='wscript.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like '*LyricLume*start-hidden.vbs*' }
foreach ($w in $oldWatchers) { Stop-Process -Id $w.ProcessId -Force -ErrorAction SilentlyContinue }
$oldProxies = Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like '*LyricLume*proxy.mjs*' }
foreach ($pr in $oldProxies) { Stop-Process -Id $pr.ProcessId -Force -ErrorAction SilentlyContinue }

$vbs = Join-Path $InstallDir 'start-hidden.vbs'
$tpl = @'
' LyricLume self-healing watcher & proxy daemon
' 1. Watches for Spotify silent updates (xpui.spa reappearing) and auto-runs spicetify backup apply.
' 2. Keeps local translation proxy (127.0.0.1:18787) alive whenever Spotify.exe is running.
Option Explicit
Dim sh, fso, svc, spCol, nodeCol, p, hasProxy, existing
Dim appData, xpuiSpa, spotifyExe, logFile, lastRepairAt, wasRunning, rc
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
Set svc = GetObject("winmgmts:\\.\root\cimv2")

existing = 0
For Each p In svc.ExecQuery("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name='wscript.exe'")
  If InStr(1, p.CommandLine & "", "start-hidden.vbs", 1) > 0 Then
    existing = existing + 1
  End If
Next
If existing > 1 Then WScript.Quit 0

appData = sh.ExpandEnvironmentStrings("%APPDATA%")
xpuiSpa = appData & "\Spotify\Apps\xpui.spa"
spotifyExe = appData & "\Spotify\Spotify.exe"
logFile = "__DIR__\auto-repair.log"
lastRepairAt = 0

Sub WriteLog(msg)
  On Error Resume Next
  Dim ts
  Set ts = fso.OpenTextFile(logFile, 8, True)
  ts.WriteLine Now & " " & msg
  ts.Close
  On Error GoTo 0
End Sub

Do
  On Error Resume Next
  Set spCol = svc.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE Name='Spotify.exe'")

  ' Auto-repair when Spotify silent update restores xpui.spa
  If fso.FileExists(xpuiSpa) And fso.FileExists("__SPICETIFY__") Then
    If lastRepairAt = 0 Or DateDiff("s", lastRepairAt, Now) > 600 Then
      lastRepairAt = Now
      wasRunning = (spCol.Count > 0)
      WriteLog "Detected Spotify update (xpui.spa exists). Starting auto-repair..."
      If wasRunning Then
        sh.Run "taskkill /IM Spotify.exe /F", 0, True
        WScript.Sleep 2000
      End If
      sh.Run """__SPICETIFY__"" config extensions lyriclume.js", 0, True
      rc = sh.Run("""__SPICETIFY__"" backup apply", 0, True)
      If fso.FileExists(xpuiSpa) Then
        WriteLog "backup apply exit=" & rc & ", upgrading spicetify and retrying..."
        sh.Run """__SPICETIFY__"" upgrade", 0, True
        rc = sh.Run("""__SPICETIFY__"" backup apply", 0, True)
      End If
      If Not fso.FileExists(xpuiSpa) Then
        WriteLog "Auto-repair succeeded."
      Else
        WriteLog "Auto-repair finished but xpui.spa still exists (exit=" & rc & ")."
      End If
      If wasRunning And fso.FileExists(spotifyExe) Then
        Set spCol = svc.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE Name='Spotify.exe'")
        If spCol.Count = 0 Then
          sh.Run """" & spotifyExe & """", 1, False
          WScript.Sleep 3000
        End If
      End If
    End If
  End If

  ' Keep local proxy alive while Spotify is running
  Set spCol = svc.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE Name='Spotify.exe'")
  If spCol.Count > 0 Then
    hasProxy = False
    Set nodeCol = svc.ExecQuery("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name='node.exe'")
    For Each p In nodeCol
      If InStr(1, p.CommandLine & "", "proxy.mjs", 1) > 0 Then
        hasProxy = True
        Exit For
      End If
    Next
    If Not hasProxy Then
      sh.CurrentDirectory = "__DIR__"
      sh.Run """__NODE__"" ""__DIR__\server\proxy.mjs""", 0, False
      WScript.Sleep 3000
    End If
  End If
  On Error GoTo 0
  WScript.Sleep 5000
Loop
'@
$tpl = $tpl.Replace('__DIR__', $InstallDir).Replace('__NODE__', $node).Replace('__SPICETIFY__', $sp)
[System.IO.File]::WriteAllText($vbs, ($tpl -replace "`r?`n", "`r`n"), [System.Text.Encoding]::ASCII)
Ok "自动自愈守护 → $vbs"

$lnk = Join-Path ([Environment]::GetFolderPath('Startup')) 'LyricLume Proxy.lnk'
$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($lnk)
$sc.TargetPath = 'C:\Windows\System32\wscript.exe'
$sc.Arguments = '"' + $vbs + '"'
$sc.WorkingDirectory = $InstallDir
$sc.WindowStyle = 7
$sc.Description = 'LyricLume 代理（Spotify 运行时自动守护启动）'
$sc.Save()
Ok "开机自启 → $lnk"

# ---------- 8. 应用补丁 ----------
Step 8 '应用 Spicetify 补丁'
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
& $sp apply 2>&1 | Out-Null
$applyExit = $LASTEXITCODE
if ($applyExit -ne 0) {
  Warn "spicetify apply 返回退出码 $applyExit，尝试自动重建备份 (backup apply)…"
  & $sp backup apply 2>&1 | Out-Null
  $applyExit = $LASTEXITCODE
}
$ErrorActionPreference = $prevEAP
if ($applyExit -ne 0) { throw "spicetify apply 失败（退出码 $applyExit），请手动运行 spicetify backup apply 查看详细输出" }
Ok '补丁已应用'

if (-not $AllowSpotifyUpdates) {
  $updDir = Join-Path $env:LOCALAPPDATA 'Spotify\Update'
  try {
    if (Test-Path $updDir) {
      & icacls.exe $updDir /remove:d '*S-1-1-0' 2>&1 | Out-Null
      Remove-Item $updDir -Recurse -Force -ErrorAction SilentlyContinue
    }
    New-Item -ItemType Directory -Force -Path $updDir | Out-Null
    & icacls.exe $updDir /deny '*S-1-1-0:(OI)(CI)W' 2>&1 | Out-Null
    Ok '已锁定 Spotify 自动更新目录（防静默更新冲掉补丁；卸载或用助手可随时解锁）'
  } catch {
    Warn "锁定自动更新目录失败，但后台自愈守护仍会在更新后自动修复：$($_.Exception.Message)"
  }
}

# ---------- 9. 启动守护与代理 ----------
if (-not $NoProxyStart) {
  Step 9 '启动守护与代理'
  Start-Process wscript.exe -ArgumentList ('"' + $vbs + '"')
  $spRunning = Get-Process -Name 'Spotify' -ErrorAction SilentlyContinue
  if ($spRunning) {
    Start-Sleep -Seconds 3
    $running = Get-NetTCPConnection -LocalPort 18787 -State Listen -ErrorAction SilentlyContinue
    if ($running) { Ok '代理已启动（127.0.0.1:18787）' } else { Warn "代理暂未监听，请稍后运行 $vbs" }
  } else {
    Ok '自动自愈守护已就绪（启动 Spotify 时将自动守护补丁与本地代理）'
  }
}

Write-Host "`n  安装完成  " -ForegroundColor Black -BackgroundColor DarkGreen
Write-Host @"

  下一步：
    1. 完全退出 Spotify（托盘图标也要退），再重新打开
    2. 播放任意歌曲，点击左下角播放栏里的「LL」按钮（或按 Ctrl + Shift + L）
    3. 右上角「译 / TR」开关译文，色板下方按钮切换 8 种语言

  实用命令：
    - 防止 Spotify 自动更新把插件冲掉：
      spicetify spotify-updates block
    - 如果某天 Spotify 更新后按钮消失：
      spicetify backup apply
    - 歌词一直显示加载失败 → 手动运行一次：
      $vbs

"@ -ForegroundColor Gray
