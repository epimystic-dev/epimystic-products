# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
# What is alive on this computer, as Windows itself tells it. It is only read. Nothing here starts, stops, writes or removes anything;
# tests\real.mjs lets PowerShell's own parser list every command and every method used here and compares them with a short list of reading ones.
#
# Each source is one line of JSON on the output: { "s": name, "ms": time taken, "no": why it could not be read, "rows": [[...], ...] }.
# One source that fails takes no other with it, and what is missing can be said. lib\look.js keeps the paths out of each command line
# and throws the rest of it away, because a password may stand there.
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Web.Extensions, System.ServiceProcess
$json = New-Object Web.Script.Serialization.JavaScriptSerializer; $json.MaxJsonLength = [int]::MaxValue
$out = [Console]::OpenStandardOutput(); $utf8 = New-Object Text.UTF8Encoding $false; $epoch = [datetime]'1970-01-01'
$HKLM = [Microsoft.Win32.Registry]::LocalMachine; $HKCU = [Microsoft.Win32.Registry]::CurrentUser; $HKCR = [Microsoft.Win32.Registry]::ClassesRoot
# Windows writes 30 November 1999 for a planned task that has never run
function When($d) { if ($d -is [datetime] -and $d.Year -gt 2000) { [long]($d.ToUniversalTime() - $epoch).TotalMilliseconds } else { [long]0 } }
function Place($n) { [string][Environment]::GetFolderPath($n) }
function Source($theSource, [scriptblock]$read) {
  $watch = [Diagnostics.Stopwatch]::StartNew(); $rows = [Collections.ArrayList]::new(); $no = ''
  try { . $read } catch { $no = [string]$_.Exception.Message }
  $line = $utf8.GetBytes($json.Serialize(@{ s = [string]$theSource; ms = [long]$watch.ElapsedMilliseconds; no = $no; rows = $rows }) + "`n"); $out.Write($line, 0, $line.Length); $out.Flush()
}

# What runs, and what listens. It is looked at twice, first and last: what is there only once comes and goes.
$running = {
  foreach ($p in Get-CimInstance -Query 'SELECT ProcessId, ParentProcessId, Name, ExecutablePath, CommandLine, CreationDate FROM Win32_Process') { [void]$rows.Add(@([long]$p.ProcessId, [long]$p.ParentProcessId, [string]$p.Name, [string]$p.ExecutablePath, [string]$p.CommandLine, (When $p.CreationDate))) }
}
$ports = {
  foreach ($c in Get-CimInstance -Namespace root/StandardCimv2 -Query 'SELECT LocalAddress, LocalPort, OwningProcess FROM MSFT_NetTCPConnection WHERE State = 2') { [void]$rows.Add(@('tcp', [string]$c.LocalAddress, [long]$c.LocalPort, [long]$c.OwningProcess)) }
  foreach ($c in Get-CimInstance -Namespace root/StandardCimv2 -Query 'SELECT LocalAddress, LocalPort, OwningProcess FROM MSFT_NetUDPEndpoint') { [void]$rows.Add(@('udp', [string]$c.LocalAddress, [long]$c.LocalPort, [long]$c.OwningProcess)) }
}

Source 'about' {
  $os = Get-CimInstance -Query 'SELECT LastBootUpTime, Caption, BuildNumber FROM Win32_OperatingSystem'; $me = New-Object Security.Principal.WindowsPrincipal ([Security.Principal.WindowsIdentity]::GetCurrent())
  $f = @{}; foreach ($n in 'ProgramFiles', 'ProgramFilesX86', 'CommonProgramFiles', 'CommonProgramFilesX86', 'CommonApplicationData', 'LocalApplicationData', 'ApplicationData', 'UserProfile', 'MyDocuments', 'Windows', 'Startup', 'CommonStartup') { $f[$n] = Place $n }
  $id = ''; try { $k = $HKLM.OpenSubKey('SOFTWARE\Microsoft\Cryptography'); $id = [string]$k.GetValue('MachineGuid'); $k.Close() } catch { }
  [void]$rows.Add(@((When $os.LastBootUpTime), [string]$os.Caption, [string]$os.BuildNumber, $me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator), [long]$PID, $f, $id))
}
Source 'running' $running
Source 'ports' $ports
# name, name for people, type, start, path, process, state, needs, delayed, waits for something, is to be deleted, its library, set up by a maker's file,
# what it carries (a service made with nssm or srvany names only that tool, and the program itself stands in a value of its own), belongs to a device.
# A device is known by its bus (PCI, USB, ...; what stands at ROOT or SWD is made by a program), or because Windows keeps the file in its store of drivers
Source 'services' {
  $now = @{}; foreach ($s in Get-CimInstance -Query 'SELECT Name, DisplayName, ProcessId, State FROM Win32_Service') { $now[[string]$s.Name] = @([string]$s.DisplayName, [long]$s.ProcessId, [string]$s.State) }
  foreach ($d in [ServiceProcess.ServiceController]::GetDevices()) { $now[[string]$d.ServiceName] = @([string]$d.DisplayName, [long]0, [string]$d.Status) }
  $all = $HKLM.OpenSubKey('SYSTEM\CurrentControlSet\Services')
  foreach ($n in $all.GetSubKeyNames()) {
    $s = $now[$n]; if (-not $s) { $s = @('', [long]0, '') }; $k = $null; try { $k = $all.OpenSubKey($n) } catch { }
    if (-not $k) { if ($s[2]) { [void]$rows.Add(@($n, $s[0], [long]0, [long]-1, '', $s[1], $s[2], '', $false, $false, $false, '', $false)) }; continue }
    $type = $k.GetValue('Type'); if ($null -eq $type) { $k.Close(); continue }; $image = [string]$k.GetValue('ImagePath'); $dll = ''; $work = ''; $t = $k.OpenSubKey('TriggerInfo')
    try { $p = $k.OpenSubKey('Parameters'); if ($p) { if ($image -like '*svchost*') { $dll = [string]$p.GetValue('ServiceDll') } elseif ($p.GetValue('Application')) { $work = '"' + $p.GetValue('Application') + '" ' + $p.GetValue('AppParameters') + ' "' + $p.GetValue('AppDirectory') + '\."' }; $p.Close() } } catch { }
    $bus = ''; try { $e = $k.OpenSubKey('Enum'); if ($e) { $bus = [string]$e.GetValue('0'); $e.Close() } } catch { }; $inf = [string]@($k.GetValue('Owners'))[0]
    $shown = [string]$k.GetValue('DisplayName'); [void]$rows.Add(@($n, $(if ($s[0]) { $s[0] } else { $shown }), [long]$type, [long]$k.GetValue('Start', 3), $image, $s[1], $s[2], [string](@($k.GetValue('DependOnService')) -join '|'), [bool]$k.GetValue('DelayedAutostart', 0), [bool]$t, [bool]$k.GetValue('DeleteFlag', 0), $dll, [bool]($shown -like '@oem*' -or $inf -like 'oem*'), $work,
      [bool]($image -like '*\DriverStore\*' -or ($bus -and $bus -notmatch '^(ROOT|SWD|HTREE)\\') -or ($inf -like 'oem*' -and -not ([int]$type -band 0x0b)))))
    if ($t) { $t.Close() }; $k.Close()
  }
}
Source 'tasks' {
  $s = New-Object -ComObject Schedule.Service; $s.Connect(); $q = New-Object Collections.Queue; $q.Enqueue($s.GetFolder('\'))
  while ($q.Count) { $f = $q.Dequeue(); foreach ($x in $f.GetFolders(0)) { $q.Enqueue($x) }
    foreach ($t in $f.GetTasks(1)) { $xml = ''; $com = ''; try { $xml = [string]$t.Xml } catch { }
      if ($xml -match '<ClassId>([^<]+)</ClassId>' -and [string]$t.Path -notlike '\Microsoft\*') { foreach ($h in 'InprocServer32', 'LocalServer32') { try { $k = $HKCR.OpenSubKey("CLSID\$($Matches[1])\$h"); if ($k) { $com = [string]$k.GetValue(''); $k.Close() } } catch { } } }
      [void]$rows.Add(@([string]$t.Path, [long]$t.State, [bool]$t.Enabled, (When $t.NextRunTime), (When $t.LastRunTime), $xml, $com)) } }
}
# where, name, command, switched on
Source 'starts' {
  $off = @{}; foreach ($h in @(@('machine', $HKLM), @('person', $HKCU))) { foreach ($n in 'Run', 'Run32', 'StartupFolder') { $k = $h[1].OpenSubKey("SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\$n"); if ($k) { foreach ($v in $k.GetValueNames()) { $b = $k.GetValue($v); if ($b -is [byte[]] -and $b.Length -and ($b[0] -band 1)) { $off["$($h[0])|$n|$v"] = $true } } } } }
  foreach ($r in @(@('machine', $HKLM, 'SOFTWARE', 'Run'), @('machine', $HKLM, 'SOFTWARE\WOW6432Node', 'Run32'), @('person', $HKCU, 'SOFTWARE', 'Run'))) {
    foreach ($once in '', 'Once') { $k = $r[1].OpenSubKey("$($r[2])\Microsoft\Windows\CurrentVersion\Run$once"); if ($k) { foreach ($v in $k.GetValueNames()) { [void]$rows.Add(@("$($r[0])|$($r[3])$once", [string]$v, [string]$k.GetValue($v), (-not $off["$($r[0])|$($r[3])|$v"]))) } } }
    if ($r[3] -eq 'Run') { $k = $r[1].OpenSubKey("$($r[2])\Microsoft\Windows\CurrentVersion\Policies\Explorer\Run"); if ($k) { foreach ($v in $k.GetValueNames()) { [void]$rows.Add(@("$($r[0])|Policy", [string]$v, [string]$k.GetValue($v), $true)) } } }
  }
  $shell = New-Object -ComObject WScript.Shell
  foreach ($d in @(@('machine', (Place 'CommonStartup')), @('person', (Place 'Startup')))) { if ($d[1] -and [IO.Directory]::Exists($d[1])) { foreach ($f in [IO.Directory]::GetFiles($d[1])) { $n = [IO.Path]::GetFileName($f); if ($n -eq 'desktop.ini') { continue }; $c = '"' + $f + '"'; if ($n -like '*.lnk') { $l = $shell.CreateShortcut($f); $c = '"' + $l.TargetPath + '" ' + $l.Arguments + ' "' + $l.WorkingDirectory + '\."' }; [void]$rows.Add(@("$($d[0])|Folder", [string]$n, [string]$c, (-not $off["$($d[0])|StartupFolder|$n"]))) } } }
  $apps = $HKCU.OpenSubKey('Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\SystemAppData')
  if ($apps) { foreach ($a in $apps.GetSubKeyNames()) { $k = $apps.OpenSubKey($a); if ($k) { foreach ($t in $k.GetSubKeyNames()) { $c = $k.OpenSubKey($t); if ($c -and $null -ne $c.GetValue('UserEnabledStartupOnce')) { $v = $c.GetValue('State'); [void]$rows.Add(@('person|App', "$a|$t", '', [bool]($v -eq 2 -or $v -eq 4))) } } } } }
}
# where, key, name, maker, version, folder, picture, remover, date, a hidden part
Source 'programs' {
  foreach ($r in @(@('machine', $HKLM, 'SOFTWARE'), @('machine32', $HKLM, 'SOFTWARE\WOW6432Node'), @('person', $HKCU, 'SOFTWARE'))) { $k = $r[1].OpenSubKey("$($r[2])\Microsoft\Windows\CurrentVersion\Uninstall"); if (-not $k) { continue }
    foreach ($n in $k.GetSubKeyNames()) { $u = $k.OpenSubKey($n); if (-not $u) { continue }; $shown = [string]$u.GetValue('DisplayName'); if ($shown) { [void]$rows.Add(@($r[0], [string]$n, $shown, [string]$u.GetValue('Publisher'), [string]$u.GetValue('DisplayVersion'), [string]$u.GetValue('InstallLocation'), [string]$u.GetValue('DisplayIcon'), [string]$u.GetValue('UninstallString'), [string]$u.GetValue('InstallDate'), [bool]($u.GetValue('SystemComponent', 0) -eq 1 -or $u.GetValue('ParentKeyName')))) } } }
}
# full name, name for people, folder, a hidden part
Source 'apps' {
  $k = $HKCU.OpenSubKey('Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages')
  if ($k) { foreach ($n in $k.GetSubKeyNames()) { $p = $k.OpenSubKey($n); if ($p) { [void]$rows.Add(@([string]$n, [string]$p.GetValue('DisplayName'), [string]$p.GetValue('PackageRootFolder'), [bool]$p.GetValue('Framework', 0))) } } }
}
Source 'path' {
  foreach ($r in @(@('machine', $HKLM.OpenSubKey('SYSTEM\CurrentControlSet\Control\Session Manager\Environment')), @('person', $HKCU.OpenSubKey('Environment')))) { if ($r[1]) { foreach ($p in ([string]$r[1].GetValue('Path', '')).Split(';')) { if ($p.Trim()) { [void]$rows.Add(@($r[0], $p.Trim())) } } } }
}
# what for, folder, made, changed. Names and dates only; what lies in the folders is not opened
Source 'folders' {
  $local = Place 'LocalApplicationData'; $own = Place 'UserProfile'
  foreach ($p in @(@('program', (Place 'ProgramFiles'), 2), @('program', (Place 'ProgramFilesX86'), 2), @('common', (Place 'CommonProgramFiles'), 2), @('common', (Place 'CommonProgramFilesX86'), 2), @('data', (Place 'CommonApplicationData'), 2), @('program', "$local\Programs", 2), @('local', $local, 2), @('local', "$own\AppData\LocalLow", 2), @('settings', (Place 'ApplicationData'), 2), @('own', $own, 1), @('documents', (Place 'MyDocuments'), 1), @('drive', ([IO.Path]::GetPathRoot((Place 'Windows'))), 1))) {
    if (-not $p[1] -or -not [IO.Directory]::Exists($p[1])) { continue }
    foreach ($d in (New-Object IO.DirectoryInfo $p[1]).GetDirectories()) { if ($d.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }; [void]$rows.Add(@($p[0], $d.FullName, (When $d.CreationTime), (When $d.LastWriteTime)))
      if ($p[2] -eq 2 -and $d.Name -ne 'Temp') { try { foreach ($e in $d.GetDirectories()) { if (-not ($e.Attributes -band [IO.FileAttributes]::ReparsePoint)) { [void]$rows.Add(@($p[0], $e.FullName, (When $e.CreationTime), (When $e.LastWriteTime))) } } } catch { } } }
  }
}
# what a taking apart has left for the next restart of the computer: a file, and where it goes (nowhere: it is deleted)
Source 'pending' {
  $k = $HKLM.OpenSubKey('SYSTEM\CurrentControlSet\Control\Session Manager'); $v = @($k.GetValue('PendingFileRenameOperations')); for ($i = 0; $i + 1 -lt $v.Count; $i += 2) { [void]$rows.Add(@([string]$v[$i], [string]$v[$i + 1])) }
}
# lib\look.js answers with the program files whose maker it does not know yet, as JSON on one line
Source 'stamps' {
  $ask = [Console]::In.ReadLine(); if ($ask) { foreach ($p in $json.DeserializeObject($ask)) { try { $v = [Diagnostics.FileVersionInfo]::GetVersionInfo($p); [void]$rows.Add(@([string]$p, [string]$v.CompanyName, [string]$v.ProductName, [string]$v.FileDescription)) } catch { [void]$rows.Add(@([string]$p, '', '', '')) } } }
}
Source 'running' $running
Source 'ports' $ports
