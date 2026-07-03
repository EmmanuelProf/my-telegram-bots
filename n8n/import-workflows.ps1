param(
  [string]$BaseUrl = $env:N8N_BASE_URL,
  [string]$ApiKey = $env:N8N_API_KEY
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($BaseUrl)) {
  throw 'Missing N8N_BASE_URL. Example: $env:N8N_BASE_URL="https://your-ngrok-url"'
}

if ([string]::IsNullOrWhiteSpace($ApiKey)) {
  throw 'Missing N8N_API_KEY. Create a fresh n8n API key and set $env:N8N_API_KEY before running.'
}

$BaseUrl = $BaseUrl.TrimEnd('/')
$Headers = @{
  'X-N8N-API-KEY' = $ApiKey
  'Accept' = 'application/json'
  'Content-Type' = 'application/json'
  'ngrok-skip-browser-warning' = 'true'
}

function Convert-ToCreateWorkflowPayload {
  param([Parameter(Mandatory)] [object] $Workflow)

  # n8n's create endpoint accepts the workflow definition, but not export-only metadata.
  $payload = [ordered]@{
    name = $Workflow.name
    nodes = $Workflow.nodes
    connections = $Workflow.connections
    settings = $Workflow.settings
  }

  if ($null -ne $Workflow.staticData) {
    $payload.staticData = $Workflow.staticData
  }

  return $payload
}

$workflowFiles = @(
  'mentorable-growth-agent.workflow.json',
  'mentorable-approved-publishing-router.workflow.json'
)

foreach ($file in $workflowFiles) {
  $path = Join-Path $PSScriptRoot $file
  if (-not (Test-Path -LiteralPath $path)) {
    throw "Workflow file not found: $path"
  }

  $workflow = Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
  $payload = Convert-ToCreateWorkflowPayload -Workflow $workflow
  $body = $payload | ConvertTo-Json -Depth 100

  Write-Host "Importing $($workflow.name)..."
  $created = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/v1/workflows" -Headers $Headers -Body $body
  Write-Host "Imported: $($created.name) [$($created.id)]"
}

Write-Host 'Import complete. Open n8n, review env vars/disabled nodes, then activate when ready.'
