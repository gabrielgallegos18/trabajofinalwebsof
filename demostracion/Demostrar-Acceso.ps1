[CmdletBinding()]
param([uri]$BaseUrl = 'http://127.0.0.1:8080')

$ErrorActionPreference = 'Stop'
if ($BaseUrl.Scheme -ne 'http' -or $BaseUrl.Host -notin @('127.0.0.1', 'localhost', '[::1]', '::1')) {
    throw 'Esta demostracion crea una cuenta ficticia y solo admite una API local por HTTP.'
}
$base = $BaseUrl.AbsoluteUri.TrimEnd('/')

function Solicitar {
    param([string]$Metodo, [string]$Ruta, [object]$Cuerpo, [hashtable]$Cabeceras = @{})
    $argumentos = @{
        Method = $Metodo
        Uri = $base + $Ruta
        Headers = $Cabeceras
        UseBasicParsing = $true
        TimeoutSec = 30
        ErrorAction = 'Stop'
    }
    if ($null -ne $Cuerpo) {
        $argumentos.ContentType = 'application/json; charset=utf-8'
        $argumentos.Body = [Text.Encoding]::UTF8.GetBytes(($Cuerpo | ConvertTo-Json -Compress))
    }
    try {
        $respuesta = Invoke-WebRequest @argumentos
        return [pscustomobject]@{ Codigo = [int]$respuesta.StatusCode; Texto = [string]$respuesta.Content }
    } catch {
        $respuesta = $_.Exception.Response
        if ($null -eq $respuesta) { throw 'No se pudo conectar a la API local. Inicia primero Ejecutar.ps1 -Accion Backend.' }
        $texto = ''
        if ($respuesta.PSObject.Methods['GetResponseStream']) {
            $lector = [IO.StreamReader]::new($respuesta.GetResponseStream())
            try { $texto = $lector.ReadToEnd() } finally { $lector.Dispose() }
        } elseif ($respuesta.Content) {
            $texto = $respuesta.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        }
        return [pscustomobject]@{ Codigo = [int]$respuesta.StatusCode; Texto = $texto }
    }
}

function Comprobar {
    param([object]$Respuesta, [int]$Esperado, [string]$Caso)
    if ($Respuesta.Codigo -ne $Esperado) {
        throw "$Caso fallo: se esperaba HTTP $Esperado y se recibio HTTP $($Respuesta.Codigo)."
    }
    Write-Host "PASS $Caso -> HTTP $Esperado"
}

$salud = Solicitar 'GET' '/actuator/health' $null
Comprobar $salud 200 'API disponible'

# Datos nuevos y ficticios en cada ejecucion. Claves y tokens solo viven en memoria.
$correo = 'demo-' + [guid]::NewGuid().ToString('N') + '@ejemplo.test'
$clave = [guid]::NewGuid().ToString('N') + '!Aa9'
$registro = @{ correo = $correo; contrasena = $clave; nombres = 'Persona'; apellidos = 'Ficticia'; rol = 'SUJETO' }
$token = $null
$cabeceras = @{}
$sesionCerrada = $false
try {
    $alta = Solicitar 'POST' '/api/v1/auth/registro' $registro
    Comprobar $alta 201 'E13 registro SUJETO'
    if ($alta.Texto -match 'contrasena|resumenContrasena' -or $alta.Texto.Contains($clave)) {
        throw 'El registro expuso informacion que debe permanecer privada.'
    }
    Comprobar (Solicitar 'POST' '/api/v1/auth/registro' $registro) 409 'E13 duplicado rechazado'
    $privilegiado = $registro.Clone()
    $privilegiado.correo = 'admin-' + [guid]::NewGuid().ToString('N') + '@ejemplo.test'
    $privilegiado.rol = 'COORDINADOR'
    Comprobar (Solicitar 'POST' '/api/v1/auth/registro' $privilegiado) 403 'E13 no concede rol privilegiado'
    Comprobar (Solicitar 'POST' '/api/v1/auth/sesion' @{ correo = $correo; contrasena = 'clave-incorrecta-ficticia' }) 401 'E14 clave incorrecta rechazada'

    $inicio = Solicitar 'POST' '/api/v1/auth/sesion' @{ correo = $correo; contrasena = $clave }
    Comprobar $inicio 200 'E14 inicio de sesion'
    $sesion = $inicio.Texto | ConvertFrom-Json
    if ([string]::IsNullOrWhiteSpace($sesion.token) -or -not $sesion.expiraEn -or [DateTimeOffset]::Parse($sesion.expiraEn) -le [DateTimeOffset]::UtcNow) {
        throw 'E14 no devolvio token y vencimiento futuro validos.'
    }
    $token = $sesion.token
    $cabeceras.Authorization = 'Bearer ' + $token
    Comprobar (Solicitar 'DELETE' '/api/v1/auth/sesion' $null $cabeceras) 204 'E15 cierre de sesion'
    $sesionCerrada = $true
    Comprobar (Solicitar 'DELETE' '/api/v1/auth/sesion' $null $cabeceras) 401 'E15 token revocado rechazado'

    $recuperacion = Solicitar 'POST' '/api/v1/auth/recuperacion' @{ correo = $correo }
    $desconocida = Solicitar 'POST' '/api/v1/auth/recuperacion' @{ correo = ('ausente-' + [guid]::NewGuid().ToString('N') + '@ejemplo.test') }
    if ($recuperacion.Codigo -notin @(202, 503) -or $desconocida.Codigo -ne $recuperacion.Codigo) {
        throw "E16 no mantuvo respuesta uniforme: HTTP $($recuperacion.Codigo)/$($desconocida.Codigo)."
    }
    Comprobar $recuperacion $recuperacion.Codigo 'E16 misma respuesta para cuenta existente y ausente'
    if ($recuperacion.Codigo -eq 503) {
        Write-Host 'Sin SMTP configurado, 503 es el resultado esperado; no se envio correo ni se simulo el envio.'
    }
    Comprobar (Solicitar 'POST' '/api/v1/auth/recuperacion/confirmar' @{ token = 'token-invalido-ficticio'; nuevaContrasena = ([guid]::NewGuid().ToString('N') + '!Aa9') }) 400 'E17 token invalido rechazado'
    Write-Host 'Demostracion HTTP finalizada. El cambio de clave, uso unico y expiracion se comprueban con Ejecutar.ps1 -Accion GEN32.'
} finally {
    if ($token -and -not $sesionCerrada) {
        try { $null = Solicitar 'DELETE' '/api/v1/auth/sesion' $null $cabeceras } catch { Write-Warning 'No se pudo cerrar la sesion de demostracion.' }
    }
    $cabeceras.Clear()
    $token = $null
    $sesion = $null
    $inicio = $null
    $registro.Clear()
    $clave = $null
}
