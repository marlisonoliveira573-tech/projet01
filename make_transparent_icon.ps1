Add-Type -AssemblyName System.Drawing
$path = 'C:\Users\User\Downloads\HUP SIT\GestorJet\frontend\src\app\icon.png'
$tempPath = 'C:\Users\User\Downloads\HUP SIT\GestorJet\frontend\src\app\icon_temp.png'
$bmp = [System.Drawing.Bitmap]::FromFile($path)
$bmp.MakeTransparent([System.Drawing.Color]::Black)
$bmp.Save($tempPath, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Move-Item -Path $tempPath -Destination $path -Force
