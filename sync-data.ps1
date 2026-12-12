# Refresh the embedded copy used when index.html is opened without a server.
$ErrorActionPreference = 'Stop'
$json = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'data/places.json') -Raw -Encoding utf8
$null = $json | ConvertFrom-Json
$safeJson = $json.Replace('<', '\u003c')
$indexPath = Join-Path $PSScriptRoot 'index.html'
$html = Get-Content -LiteralPath $indexPath -Raw -Encoding utf8
$pattern = '(?s)(<script id="places-data" type="application/json">).*?(</script>)'
$updated = [regex]::Replace($html, $pattern, [System.Text.RegularExpressions.MatchEvaluator]{ param($match) $match.Groups[1].Value + $safeJson.Trim() + $match.Groups[2].Value })
Set-Content -LiteralPath $indexPath -Value $updated -Encoding utf8
Write-Output 'Updated embedded places data.'
