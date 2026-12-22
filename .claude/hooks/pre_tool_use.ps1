param(
  [string]$TargetPath = "",
  [string]$Content = ""
)

$blockedPaths = @(
  '(^|[\\/])\.env($|\.)',
  'id_rsa',
  'credentials',
  'secrets'
)
foreach ($pattern in $blockedPaths) {
  if ($TargetPath -match $pattern) {
    [Console]::Error.WriteLine("BLOCKED [PreToolUse]: Sensitive file access denied -> $TargetPath")
    exit 2
  }
}

$secretPatterns = @(
  'sk-[A-Za-z0-9]{20,}',
  'AIza[0-9A-Za-z\-_]{35}',
  'SUPABASE_SERVICE_ROLE_KEY\s*=\s*["'']?\S+'
)
foreach ($pattern in $secretPatterns) {
  if ($Content -match $pattern) {
    [Console]::Error.WriteLine("BLOCKED [PreToolUse]: Potential secret detected in payload.")
    exit 2
  }
}

exit 0