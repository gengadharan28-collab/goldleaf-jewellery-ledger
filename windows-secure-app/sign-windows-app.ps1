param(
  [Parameter(Mandatory = $true)][string]$CertPfxPath,
  [Parameter(Mandatory = $false)][string]$CertPassword = "",
  [string]$ExePath = "$PSScriptRoot\..\Goldleaf-ERP-Secure-Windows.exe"
)
$ErrorActionPreference = "Stop"
$signtool = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\*\x64\signtool.exe" -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1
if (!$signtool) {
  throw "Windows SDK signtool.exe not found. Install Windows 10/11 SDK Signing Tools."
}
$argsList = @("sign", "/fd", "SHA256", "/td", "SHA256", "/tr", "http://timestamp.digicert.com", "/f", $CertPfxPath)
if ($CertPassword) { $argsList += @("/p", $CertPassword) }
$argsList += $ExePath
& $signtool.FullName @argsList
if ($LASTEXITCODE -ne 0) { throw "Authenticode signing failed with exit code $LASTEXITCODE" }
Write-Host "Successfully signed $ExePath with Authenticode SHA256 + DigiCert Timestamp."
