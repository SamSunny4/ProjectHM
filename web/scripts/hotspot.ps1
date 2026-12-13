# Run with Windows PowerShell 5.1 to count nearby Wi-Fi connections/networks.
param([switch]$Once)
$ErrorActionPreference = 'Stop'
$folder = Join-Path $PSScriptRoot '..\..\.local'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$file = Join-Path (Resolve-Path -LiteralPath $folder).Path 'hotspot.json'
Write-Host "Select $file in Crowd Lab. Press Ctrl+C to stop."
do {
    $state = 'Unavailable'
    $nearby = $null
    try {
        $output = (& netsh wlan show networks mode=bssid 2>&1 | Out-String)
        if ($output -match 'ms-settings:privacy-location|location permission') {
            $state = 'LocationRequired'
        } elseif ($LASTEXITCODE -eq 0) {
            $bssids = [regex]::Matches($output, '(?m)^\s*BSSID\s+\d+\s*:').Count
            $ssids = [regex]::Matches($output, '(?m)^\s*SSID\s+\d+\s*:').Count
            $nearby = if ($bssids -gt 0) { $bssids } else { $ssids }
            $state = 'On'
        }
    } catch {
        $state = 'Unavailable'
    }
    $sample = @{state=$state; nearby=$nearby; at=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()}
    try {
        [System.IO.File]::WriteAllText($file, ($sample | ConvertTo-Json -Compress))
    } catch [System.IO.IOException] {
        if ($Once) { throw }
    }
    if (-not $Once) { Start-Sleep -Seconds 3 }
} until ($Once)
