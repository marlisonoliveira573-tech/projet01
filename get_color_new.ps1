Add-Type -AssemblyName System.Drawing
$bmp = [System.Drawing.Bitmap]::FromFile('C:\Users\User\.gemini\antigravity\brain\21182e1e-a0bf-4115-875b-32f2a104075c\media__1785382067790.png')
$colors = @{}
for($x=0; $x -lt $bmp.Width; $x+=10){
  for($y=0; $y -lt $bmp.Height; $y+=10){
    $c = $bmp.GetPixel($x,$y)
    if ($c.A -lt 50) { continue }
    if ($c.R -lt 50 -and $c.G -lt 50 -and $c.B -lt 50) { continue }
    $hex = '#{0:X2}{1:X2}{2:X2}' -f $c.R, $c.G, $c.B
    $colors[$hex]++
  }
}
$colors.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 5
