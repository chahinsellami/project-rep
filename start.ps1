# Starts every part of StartupConnect, each in its own window, in the right order.
# Usage (from the project folder):  powershell -ExecutionPolicy Bypass -File start.ps1
$root = $PSScriptRoot
Set-Location $root   # the Maven wrapper looks for pom.xml in the current folder

Write-Host "Building the Java modules..."
& "$root\mvnw.cmd" -q install -DskipTests
if ($LASTEXITCODE -ne 0) { Write-Host "Build failed"; exit 1 }

if (-not (Test-Path "$root\web\node_modules")) {
    Write-Host "Installing website dependencies..."
    npm --prefix "$root\web" install
}

function Start-Part($title, $command) {
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$Host.UI.RawUI.WindowTitle='$title'; Set-Location '$root'; $command"
}

Start-Part "1 - RMI server + ActiveMQ" ".\mvnw.cmd -q -pl rmi-server exec:java"
Start-Sleep 12   # the broker and the RMI registry must be up before the others connect
Start-Part "2 - TCP chat server" ".\mvnw.cmd -q -pl chat-server exec:java"
Start-Part "3 - Gateway" "java -jar gateway\target\gateway-1.0.0.jar"
Start-Part "4 - Website" "npm --prefix web run dev"

Write-Host "Open http://localhost:3000 once the gateway window says 'Started GatewayApplication'."
