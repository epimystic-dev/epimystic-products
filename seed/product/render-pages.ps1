# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
# Turns each page of a PDF into a PNG picture, using Windows' own PDF reader, so the pages can be looked at.
#   powershell -File seed/product/render-pages.ps1 "seed/Seed - Epimystic.pdf" some-folder [width in pixels]
param([Parameter(Mandatory = $true)][string]$Pdf, [Parameter(Mandatory = $true)][string]$OutDir, [int]$Width = 1240)

Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Foundation.IAsyncInfo, Windows.Foundation, ContentType = WindowsRuntime] | Out-Null
# Windows answers later. Ask how the work stands until it has ended, then fetch what it gives: a thing of the kind $gives, or nothing.
function Get-Answer($work, $gives) {
  $state = [Windows.Foundation.IAsyncInfo].GetProperty('Status')
  while ([int]$state.GetValue($work) -eq 0) { Start-Sleep -Milliseconds 5 }
  $kind = if ($gives) { [Windows.Foundation.IAsyncOperation`1].MakeGenericType($gives) } else { [Windows.Foundation.IAsyncAction] }
  $kind.GetMethod('GetResults').Invoke($work, $null)
}

[Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime] | Out-Null
[Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime] | Out-Null
[Windows.Data.Pdf.PdfPageRenderOptions, Windows.Data.Pdf, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null

if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Force $OutDir | Out-Null }
$file = Get-Answer ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Resolve-Path $Pdf).Path)) ([Windows.Storage.StorageFile])
$doc = Get-Answer ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
"pages: $($doc.PageCount)"
for ($i = 0; $i -lt $doc.PageCount; $i++) {
  $page = $doc.GetPage($i)
  $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
  $opts = New-Object Windows.Data.Pdf.PdfPageRenderOptions
  $opts.DestinationWidth = $Width
  Get-Answer ($page.RenderToStreamAsync($stream, $opts))
  $in = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream.GetInputStreamAt(0))
  $path = Join-Path $OutDir ("page{0}.png" -f ($i + 1))
  $out = [System.IO.File]::Create($path)
  $in.CopyTo($out); $out.Close(); $in.Dispose(); $stream.Dispose(); $page.Dispose()
  "{0}  {1} x {2} pt" -f $path, [int]$page.Size.Width, [int]$page.Size.Height
}
