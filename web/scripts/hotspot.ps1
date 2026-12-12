# Run with Windows PowerShell 5.1 on the device hosting the mobile hotspot.
param([switch]$Once)
$ErrorActionPreference = 'Stop'
$folder = Join-Path $PSScriptRoot '..\..\.local'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$file = Join-Path (Resolve-Path -LiteralPath $folder).Path 'hotspot.json'
Write-Host "Select $file in Crowd Lab. Press Ctrl+C to stop."
do {
    $state = 'Unavailable'
    $clients = $null
    try {
        $network = [Windows.Networking.Connectivity.NetworkInformation,Windows.Networking.Connectivity,ContentType=WindowsRuntime]
        $manager = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager,Windows.Networking.NetworkOperators,ContentType=WindowsRuntime]
        $profile = $network::GetInternetConnectionProfile()
        if ($profile) {
            $hotspot = $manager::CreateFromConnectionProfile($profile)
            $state = $hotspot.TetheringOperationalState.ToString()
            if ($state -eq 'On') { $clients = $hotspot.ClientCount }
        }
    } catch {
        $state = 'Unavailable'
    }
    $sample = @{state=$state; clients=$clients; at=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()}
    try {
        [System.IO.File]::WriteAllText($file, ($sample | ConvertTo-Json -Compress))
    } catch [System.IO.IOException] {
        if ($Once) { throw }
    }
    if (-not $Once) { Start-Sleep -Seconds 3 }
} until ($Once)
