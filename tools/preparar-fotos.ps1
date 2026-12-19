# ===========================================================================
# preparar-fotos.ps1
# Genera las fotos optimizadas que usa la invitacion (carpeta assets\fotos)
# a partir de los originales de assets\images. Aplica la orientacion EXIF,
# recorta al formato de la web y reduce el peso.
#
# USO (desde la carpeta del proyecto, en PowerShell):
#     powershell -ExecutionPolicy Bypass -File tools\preparar-fotos.ps1
#
# 1) Cambia las listas $principal y $galeria (mas abajo) con los nombres de
#    los archivos originales que quieras usar.
# 2) Ejecuta el script. Se crean / actualizan:
#       assets\fotos\principal.jpg      (1000 x 1250, foto del inicio)
#       assets\fotos\galeria-1.jpg ...  (760 x 920, galeria)
# 3) Sube los cambios a GitHub (git add assets/fotos, commit, push).
# ===========================================================================

$ErrorActionPreference = 'Stop'

# ===========================================================================
# EDITA AQUI: fotos que quieres usar (archivos dentro de assets\images)
#   archivo = nombre del archivo original
#   posX    = 0 = borde izquierdo, 0.5 = centro, 1 = borde derecho
#   posY    = 0 = arriba, 0.5 = centro, 1 = abajo   (solo foto principal)
# ===========================================================================
$principal = @{ archivo = '20261010_200140.jpg'; posX = 0.50; posY = 0.35 }

$galeria = @(
  @{ archivo = '20261004_152743.jpg'; posX = 0.55 },
  @{ archivo = '20261003_112811.jpg'; posX = 0.20 },
  @{ archivo = '20261010_183822.jpg'; posX = 0.57 },
  @{ archivo = '20261010_183807.jpg'; posX = 0.55 },
  @{ archivo = '20261003_121915.jpg'; posX = 0.18 }
)
# ===========================================================================

$raiz  = Split-Path -Parent $PSScriptRoot
$origenDir = Join-Path $raiz 'assets\images'
$destinoDir = Join-Path $raiz 'assets\fotos'
[System.IO.Directory]::CreateDirectory($destinoDir) | Out-Null

Add-Type -AssemblyName System.Drawing

function Get-Orientacion($img) {
  if ($img.PropertyIdList -contains 0x0112) {
    $bytes = $img.GetPropertyItem(0x0112).Value
    return [int]$bytes[0]
  }
  return 1
}

function Save-Jpeg($bitmap, $ruta, $calidad) {
  $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
    Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
  $params = New-Object System.Drawing.Imaging.EncoderParameters(1)
  $params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
    [System.Drawing.Imaging.Encoder]::Quality, [long]$calidad)
  $bitmap.Save($ruta, $codec, $params)
  $params.Dispose()
}

# Recorta la imagen al formato anchoFinal x altoFinal, respetando la
# orientacion EXIF y la posicion posX / posY (0 a 1).
function Guardar-Recorte($rutaOrigen, $rutaDestino, $anchoFinal, $altoFinal, $posX, $posY) {
  $img = [System.Drawing.Image]::FromFile($rutaOrigen)
  try {
    $o = Get-Orientacion $img
    $rotar = ($o -eq 6 -or $o -eq 8)
    $W = $img.Width; $H = $img.Height

    # Tamano que se ve en pantalla (despues de aplicar la orientacion)
    if ($rotar) { $dw = $H; $dh = $W } else { $dw = $W; $dh = $H }

    # Tamano del recorte con el formato pedido
    $ratio = $anchoFinal / $altoFinal
    if (($dw / $dh) -gt $ratio) { $cropH = $dh; $cropW = $dh * $ratio }
    else { $cropW = $dw; $cropH = $dw / $ratio }

    # (se usa [double] para que Math.Min/Max no elija la version de enteros,
    #  que redondearia 0.5 a 0)
    $factorX = [Math]::Min([double]1, [Math]::Max([double]0, [double]$posX))
    $factorY = [Math]::Min([double]1, [Math]::Max([double]0, [double]$posY))
    $cropX = ($dw - $cropW) * $factorX
    $cropY = ($dh - $cropH) * $factorY

    # Escala para que el recorte mida exactamente el tamano final
    $s = $anchoFinal / $cropW
    $rw = [int][Math]::Round($dw * $s)
    $rh = [int][Math]::Round($dh * $s)

    # Paso 1: imagen completa girada y escalada
    $paso1 = New-Object System.Drawing.Bitmap($rw, $rh)
    $g1 = [System.Drawing.Graphics]::FromImage($paso1)
    $g1.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g1.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $drawW = $W * $s; $drawH = $H * $s
    switch ($o) {
      6 { $g1.TranslateTransform($rw, 0);   $g1.RotateTransform(90) }
      8 { $g1.TranslateTransform(0, $rh);   $g1.RotateTransform(-90) }
      3 { $g1.TranslateTransform($rw, $rh); $g1.RotateTransform(180) }
    }
    $g1.DrawImage($img, 0, 0, [single]$drawW, [single]$drawH)
    $g1.Dispose()

    # Paso 2: recorte 1:1 al tamano final
    $salida = New-Object System.Drawing.Bitmap($anchoFinal, $altoFinal)
    $g2 = [System.Drawing.Graphics]::FromImage($salida)
    $g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $srcRect = New-Object System.Drawing.RectangleF(
      [single]($cropX * $s), [single]($cropY * $s), [single]$anchoFinal, [single]$altoFinal)
    $dstRect = New-Object System.Drawing.RectangleF(0, 0, [single]$anchoFinal, [single]$altoFinal)
    $g2.DrawImage($paso1, $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
    $g2.Dispose()
    $paso1.Dispose()

    Save-Jpeg $salida $rutaDestino 84
    $salida.Dispose()
  } finally {
    $img.Dispose()
  }
}

function Convertir-Foto($datos, $nombreSalida, $ancho, $alto) {
  $origen = Join-Path $origenDir $datos.archivo
  if (-not (Test-Path -LiteralPath $origen)) {
    Write-Host ("  [FALTA] No existe assets\images\" + $datos.archivo + " -> se omite " + $nombreSalida)
    return
  }
  $destino = Join-Path $destinoDir $nombreSalida
  $px = 0.5; $py = 0.5
  if ($null -ne $datos.posX) { $px = $datos.posX }
  if ($null -ne $datos.posY) { $py = $datos.posY }
  Guardar-Recorte $origen $destino $ancho $alto $px $py
  $kb = [Math]::Round((Get-Item -LiteralPath $destino).Length / 1KB)
  Write-Host ("  OK  " + $nombreSalida + "  <-  " + $datos.archivo + "  (" + $ancho + "x" + $alto + ", " + $kb + " KB)")
}

Write-Host "Generando fotos optimizadas en assets\fotos ..."
Convertir-Foto $principal 'principal.jpg' 1000 1250

$n = 0
foreach ($foto in $galeria) {
  $n = $n + 1
  Convertir-Foto $foto ("galeria-" + $n + ".jpg") 760 920
}
Write-Host ("Listo. " + $n + " fotos de galeria.")
