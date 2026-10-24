# Portable runtime and weights stay in ignored artifacts. No machine-wide services or startup changes.
param([ValidateSet("start", "pull", "status", "warm")][string]$Action = "start")
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $root "artifacts/ollama-runtime"
$exe = Join-Path $runtime "bin/ollama.exe"
if (!(Test-Path -LiteralPath $exe)) { throw "Install the verified portable runtime first; see docs/LOCAL_AI_MODELS.md" }
$env:OLLAMA_HOST = "127.0.0.1:11434"
$env:OLLAMA_MODELS = Join-Path $runtime "models"
$env:OLLAMA_NO_CLOUD = "1"
$env:OLLAMA_NUM_PARALLEL = "1"
$env:OLLAMA_MAX_LOADED_MODELS = "2"
$env:OLLAMA_MAX_QUEUE = "2"
$env:OLLAMA_CONTEXT_LENGTH = "8192"
# The portable CUDA backend fails during flash-attention warm-up on this laptop.
$env:OLLAMA_FLASH_ATTENTION = "false"
if ($Action -eq "start") {
  try { $null = Invoke-RestMethod http://127.0.0.1:11434/api/version -TimeoutSec 2; Write-Output "Ollama already listening on loopback"; exit 0 } catch {}
  Start-Process -FilePath $exe -ArgumentList "serve" -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $runtime "serve.log") -RedirectStandardError (Join-Path $runtime "serve-error.log")
  Write-Output "Started local-only Ollama; no cloud fallback"
} elseif ($Action -eq "pull") {
  & $exe pull qwen3.5:4b
  if ($LASTEXITCODE -ne 0) { throw "Chat model download failed" }
  & $exe pull embeddinggemma:300m
  if ($LASTEXITCODE -ne 0) { throw "Embedding model download failed" }
} elseif ($Action -eq "warm") {
  $body = @{model="qwen3.5:4b"; messages=@(@{role="user";content="Reply OK"});stream=$false;think=$false;keep_alive="5m";options=@{num_ctx=8192;num_predict=8}} | ConvertTo-Json -Depth 5
  $null = Invoke-RestMethod http://127.0.0.1:11434/api/chat -Method Post -ContentType application/json -Body $body -TimeoutSec 180
  Write-Output "Local chat model warmed up"
} else { & $exe list; & $exe ps }
