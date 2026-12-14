# Sinh icon PWA (192, 512) bằng System.Drawing trên Windows.
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\app\public\icons'
New-Item -ItemType Directory -Force $out | Out-Null
foreach ($size in 192, 512) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.TextRenderingHint = 'AntiAliasGridFit'
  $g.Clear([System.Drawing.Color]::FromArgb(194, 65, 12))
  $font = New-Object System.Drawing.Font('Yu Gothic UI', [single]($size * 0.5), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $fmt = New-Object System.Drawing.StringFormat
  $fmt.Alignment = 'Center'; $fmt.LineAlignment = 'Center'
  $rect = New-Object System.Drawing.RectangleF 0, ([single]($size * -0.1)), $size, $size
  $g.DrawString([string][char]0x65E5, $font, [System.Drawing.Brushes]::White, $rect, $fmt)
  $small = New-Object System.Drawing.Font('Segoe UI', [single]($size * 0.17), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $rect2 = New-Object System.Drawing.RectangleF 0, ([single]($size * 0.31)), $size, $size
  $g.DrawString('N2', $small, (New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 237, 213))), $rect2, $fmt)
  $bmp.Save((Join-Path $out "icon-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
Write-Output "Icons written to $out"
