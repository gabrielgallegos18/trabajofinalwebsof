<#
.SYNOPSIS
Ejecuta la aplicacion o demuestra una entrega mediante sus pruebas.
.DESCRIPTION
Requiere Java 17 y Maven en PATH; Node >=22.12 para frontend; Docker Desktop
con motor Linux para Todo, GEN32 y Backend. PostgreSQL 17 usa una base local
separada en el puerto 5434. No usa las bases del proyecto original.
En Windows, clona conservando LF:
git clone -c core.autocrlf=false -c core.eol=lf --branch entregas/gabriel https://github.com/gabrielgallegos18/trabajofinalwebsof.git
.EXAMPLE
.\demostracion\Ejecutar.ps1 -Accion GEN30
.EXAMPLE
.\demostracion\Ejecutar.ps1 -Accion GEN32
.EXAMPLE
.\demostracion\Ejecutar.ps1 -Accion Numerico
.EXAMPLE
.\demostracion\Ejecutar.ps1 -Accion Todo
.EXAMPLE
.\demostracion\Ejecutar.ps1 -Accion Backend
.EXAMPLE
.\demostracion\Ejecutar.ps1 -Accion Frontend
#>
[CmdletBinding()]
param(
    [ValidateSet('Todo', 'GEN30', 'GEN32', 'Numerico', 'Backend', 'Frontend')]
    [string]$Accion = 'Todo',
    [ValidateRange(1024, 65535)]
    [int]$PuertoPostgres = 5434
)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent

function Invocar-Herramienta {
    param([string]$Nombre, [string[]]$Argumentos)
    $herramienta = Get-Command $Nombre -ErrorAction SilentlyContinue
    if (-not $herramienta) {
        throw "No se encontro $Nombre en PATH. Instala Java 17/Maven, Node >=22.12 y Docker Desktop segun la accion."
    }
    $preferencia = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        & $herramienta.Source @Argumentos
        $codigo = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $preferencia
    }
    if ($codigo -ne 0) { throw "$Nombre termino con codigo $codigo. Revisa la salida anterior." }
}

# Solo variables del proceso actual. La demo no usa bases o credenciales de produccion.
$variables = @('POSTGRES_PORT', 'POSTGRES_DB', 'POSTGRES_USER', 'POSTGRES_PASSWORD', 'DB_HOST', 'SPRING_DATASOURCE_URL', 'SPRING_DATASOURCE_USERNAME', 'SPRING_DATASOURCE_PASSWORD', 'SERVER_ADDRESS', 'SERVER_PORT')
$anteriores = @{}
foreach ($nombre in $variables) { $anteriores[$nombre] = [Environment]::GetEnvironmentVariable($nombre, 'Process') }

Push-Location $raiz
try {
    if ($Accion -in @('Todo', 'GEN32', 'Backend')) {
        $env:POSTGRES_PORT = [string]$PuertoPostgres
        $env:POSTGRES_DB = 'demostracion_gabriel'
        $env:POSTGRES_USER = 'evaluaciones'
        $env:POSTGRES_PASSWORD = 'solo_demo_local'
        $env:DB_HOST = '127.0.0.1'
        $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://127.0.0.1:$PuertoPostgres/demostracion_gabriel"
        $env:SPRING_DATASOURCE_USERNAME = $env:POSTGRES_USER
        $env:SPRING_DATASOURCE_PASSWORD = $env:POSTGRES_PASSWORD
        Invocar-Herramienta 'docker' @('compose', '-p', 'gabriel-demostracion', '-f', 'compose.yaml', 'up', '-d', '--wait', 'db')
    }

    switch ($Accion) {
        'Todo' {
            Invocar-Herramienta 'mvn' @('-B', '-f', 'backend/pom.xml', 'verify')
            Push-Location frontend
            try {
                Invocar-Herramienta 'npm' @('ci')
                foreach ($paso in @('lint', 'format:check', 'typecheck', 'test', 'build')) {
                    Invocar-Herramienta 'npm' @('run', $paso)
                }
            } finally { Pop-Location }
        }
        'GEN30' {
            Invocar-Herramienta 'mvn' @('-B', '-f', 'backend/pom.xml', '-Dtest=AccesoDtoTest,HashContrasenasPbkdf2Test,TokensSesionSegurosTest', 'test')
        }
        'GEN32' {
            Invocar-Herramienta 'mvn' @('-B', '-f', 'backend/pom.xml', '-Dtest=RegistrarCuentaServiceTest,RegistroAuthControllerTest,SesionAuthControllerTest,AccesoPersistenciaIntegrationTest,SesionE14IntegrationTest,RecuperacionDtoTest,RecuperacionApiIntegrationTest,VigenciaSesionTest', 'test')
        }
        'Numerico' {
            Invocar-Herramienta 'mvn' @('-B', '-f', 'backend/pom.xml', '-Dtest=CalificadorNumericoBfaTest,BloqueNumericoVersionadoTest', 'test')
        }
        'Backend' {
            $env:SERVER_ADDRESS = '127.0.0.1'
            $env:SERVER_PORT = '8080'
            Write-Host 'Backend: http://localhost:8080 | Swagger: http://localhost:8080/swagger-ui.html'
            Write-Host 'Detener con Ctrl+C. PostgreSQL queda disponible en el puerto de la demo.'
            Invocar-Herramienta 'mvn' @('-f', 'backend/pom.xml', 'spring-boot:run')
        }
        'Frontend' {
            Push-Location frontend
            try {
                Invocar-Herramienta 'npm' @('ci')
                Write-Host 'Acceso: http://localhost:5173/acceso | Registro: http://localhost:5173/acceso/registro'
                Invocar-Herramienta 'npm' @('run', 'dev', '--', '--host', '127.0.0.1')
            } finally { Pop-Location }
        }
    }
} finally {
    Pop-Location
    foreach ($nombre in $variables) { [Environment]::SetEnvironmentVariable($nombre, $anteriores[$nombre], 'Process') }
}
