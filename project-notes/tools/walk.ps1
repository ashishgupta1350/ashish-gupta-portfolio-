# Builds a looping "walkthrough GIF" (muted MP4 + WebP poster) from app screens.
# Each screen holds, then slides left to the next; the first screen is repeated at the
# end so the loop is seamless. Screens are scaled to -Width, then cropped from the top
# (or padded) to -Height so every frame has the same size.
#
#   powershell -ExecutionPolicy Bypass -File walk.ps1 -Out ..\..\assets\ui\pd-leads -Width 960 -Height 600 -Images a.png,b.png,c.png
#
# Kept in project-notes (stripped from the Netlify build) so the loops can be rebuilt.
param(
  [Parameter(Mandatory = $true)][string[]]$Images,
  [Parameter(Mandatory = $true)][string]$Out,        # path without extension
  [int]$Width = 480,
  [int]$Height = 0,                                  # 0 = use the first image's ratio
  [double]$Hold = 1.6,
  [double]$Trans = 0.45,
  [string]$Pad = "white",
  [int]$Crf = 28
)
$ErrorActionPreference = "Stop"
foreach ($img in $Images) { if (-not (Test-Path -LiteralPath $img)) { throw "Missing image: $img" } }

if ($Height -le 0) {
  $dim = (& ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 $Images[0]).Split(",")
  $Height = [int]([math]::Round($Width * [double]$dim[1] / [double]$dim[0] / 2) * 2)
}

$list = @($Images) + @($Images[0])                 # repeat the first screen for a seamless loop
$clip = $Hold + $Trans
$inv = [System.Globalization.CultureInfo]::InvariantCulture
$args2 = @("-v", "error", "-y")
foreach ($img in $list) { $args2 += @("-loop", "1", "-t", $clip.ToString($inv), "-i", $img) }

$f = @()
for ($i = 0; $i -lt $list.Count; $i++) {
  $f += "[${i}:v]scale=${Width}:-2:flags=lanczos,pad=${Width}:'max(ih,$Height)':0:0:$Pad,crop=${Width}:${Height}:0:0,setsar=1,fps=30,format=yuv420p[v$i]"
}
$prev = "v0"
for ($i = 1; $i -lt $list.Count; $i++) {
  $offset = (($clip - $Trans) * $i).ToString("0.###", $inv)
  $label = if ($i -eq $list.Count - 1) { "vout" } else { "x$i" }
  $f += "[$prev][v$i]xfade=transition=slideleft:duration=$($Trans.ToString($inv)):offset=$offset[$label]"
  $prev = $label
}
$total = (($clip - $Trans) * ($list.Count - 1)).ToString("0.###", $inv)   # cut right as the repeated first screen lands

$args2 += @("-filter_complex", ($f -join ";"), "-map", "[vout]", "-t", $total, "-an",
  "-c:v", "libx264", "-preset", "slow", "-crf", "$Crf", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "$Out.mp4")
& ffmpeg @args2
if ($LASTEXITCODE -ne 0) { throw "ffmpeg failed for $Out" }

# Poster: the first screen at the same size
& ffmpeg -v error -y -i $Images[0] -vf "scale=${Width}:-2:flags=lanczos,pad=${Width}:'max(ih,$Height)':0:0:$Pad,crop=${Width}:${Height}:0:0" -frames:v 1 -c:v libwebp -quality 78 "$Out.webp"
if ($LASTEXITCODE -ne 0) { throw "poster failed for $Out" }

$mb = (Get-Item "$Out.mp4").Length / 1MB
Write-Host ("{0}.mp4  {1}x{2}  {3} screens  {4}s  {5:N2} MB" -f $Out, $Width, $Height, $Images.Count, $total, $mb)
